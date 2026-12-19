import React, { createContext, useContext, useEffect, useState } from 'react';
import { getStoredToken } from '../utils/api';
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
  lastOrderEvent: { type: 'created' | 'status'; order: any; ts: number } | null;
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

  useEffect(() => {
    const token = getStoredToken();
    const url = token ? `/api/orders/stream?token=${encodeURIComponent(token)}` : '/api/orders/stream';
    const es = new EventSource(url);

    es.addEventListener('order:created', (e: MessageEvent) => {
      try {
        const order = JSON.parse(e.data);
        setLastOrderEvent({ type: 'created', order, ts: Date.now() });
      } catch {
        // ignore
      }
    });

    es.addEventListener('order:status', (e: MessageEvent) => {
      try {
        const order = JSON.parse(e.data);
        setLastOrderEvent({ type: 'status', order, ts: Date.now() });
        if (user && order.userId === user.id && order.status === 'ready') {
          setReadyToast({ token: order.token, outletName: order.outletName, orderId: order.id });
          try {
            navigator.vibrate?.([140, 60, 140]);
          } catch {
            // ignore unsupported vibration
          }
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('outlet:updated', (e: MessageEvent) => {
      try {
        const upd: LiveOutletEvent = JSON.parse(e.data);
        setOutletUpdates((prev) => ({ ...prev, [upd.id]: upd }));
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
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
