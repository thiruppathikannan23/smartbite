import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';
import { useAuth } from './AuthContext';

export interface LiveOutletEvent {
  id: string;
  predictedWaitMin: number;
  waitRange: [number, number];
  crowdLevel: 'Quiet' | 'Moderate' | 'Busy';
  queueLength: number;
  rushMode: boolean;
}

interface StreamContextValue {
  lastOrderEvent: { type: 'created' | 'status'; orders: any[]; ts: number } | null;
  outletUpdates: Record<string, LiveOutletEvent>;
  readyToast: { token: string; outletName: string; orderId: string } | null;
  dismissReadyToast: () => void;
}

const StreamContext = createContext<StreamContextValue>({
  lastOrderEvent: null,
  outletUpdates: {},
  readyToast: null,
  dismissReadyToast: () => {},
});

export const StreamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [lastOrderEvent, setLastOrderEvent] = useState<StreamContextValue['lastOrderEvent']>(null);
  const [outletUpdates, setOutletUpdates] = useState<Record<string, LiveOutletEvent>>({});
  const [readyToast, setReadyToast] = useState<StreamContextValue['readyToast']>(null);

  // Ask the server for changes every few seconds. Works on serverless hosting, where an
  // open connection to one server would miss orders handled by another.
  useEffect(() => {
    setLastOrderEvent(null);
    setReadyToast(null);
    if (!user) return;

    const interval = user.role === 'student' ? 10_000 : 5_000;
    const seen = new Map<string, string>();
    let since = '';
    let timer = 0;
    let stopped = false;
    let running = false;

    const poll = async () => {
      if (running || stopped) return;
      running = true;
      window.clearTimeout(timer);
      try {
        const res = await apiFetch<{ now: string; outlets: LiveOutletEvent[]; orders: any[] }>(
          `/api/orders/updates${since ? `?since=${encodeURIComponent(since)}` : ''}`
        );
        if (stopped) return;
        since = res.now;
        setOutletUpdates(Object.fromEntries(res.outlets.map((o) => [o.id, o])));

        // Checks overlap slightly so nothing is missed; skip what was already reported
        const fresh = res.orders.filter((o) => seen.get(o.id) !== o.status);
        const isNew = fresh.some((o) => !seen.has(o.id) && o.status === 'received');
        for (const order of fresh) seen.set(order.id, order.status);
        if (fresh.length > 0) {
          setLastOrderEvent({ type: isNew ? 'created' : 'status', orders: fresh, ts: Date.now() });
        }
        const ready = fresh.find((o) => o.userId === user.id && o.status === 'ready');
        if (ready) {
          setReadyToast({ token: ready.token, outletName: ready.outletName, orderId: ready.id });
          navigator.vibrate?.([140, 60, 140]);
        }
      } catch {
        // Offline or a brief server problem: the next check catches up
      } finally {
        running = false;
        if (!stopped) timer = window.setTimeout(poll, document.hidden ? 30_000 : interval);
      }
    };

    const onVisible = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    poll();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]);

  return (
    <StreamContext.Provider
      value={{
        lastOrderEvent,
        outletUpdates,
        readyToast,
        dismissReadyToast: () => setReadyToast(null),
      }}
    >
      {children}
    </StreamContext.Provider>
  );
};

export function useStream(): StreamContextValue {
  return useContext(StreamContext);
}
