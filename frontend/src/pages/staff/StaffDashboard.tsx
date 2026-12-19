import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Logo } from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';
import { useStream } from '../../context/StreamContext';
import { apiFetch } from '../../utils/api';
import './StaffDashboard.css';

const COLUMNS = [
  { key: 'received', label: 'New', next: 'preparing', nextLabel: 'Start preparing', color: 'var(--status-received)' },
  { key: 'preparing', label: 'Preparing', next: 'ready', nextLabel: 'Mark ready', color: 'var(--status-preparing)' },
  { key: 'ready', label: 'Ready', next: 'collected', nextLabel: 'Mark collected', color: 'var(--status-ready)' },
  { key: 'collected', label: 'Collected', next: null, nextLabel: '', color: 'var(--status-collected)' },
] as const;

function playChime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // ignore autoplay restriction
  }
}

export const StaffDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { lastOrderEvent } = useStream();

  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>(user?.outletId || 'outlet-zc');
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState<{ eod: any; timeline: any[]; prepSuggestions: string[]; timingBreakdown?: any[] } | null>(null);
  const [tab, setTab] = useState<'board' | 'schedule' | 'menu'>('board');
  const [timingFilter, setTimingFilter] = useState<string>('all');
  const [soundOn, setSoundOn] = useState(true);
  const [newPulse, setNewPulse] = useState(false);
  const lastSeenRef = useRef<number>(0);

  const currentOutlet = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) || outlets[0],
    [outlets, selectedOutletId]
  );

  const loadAll = async (oid = selectedOutletId) => {
    try {
      const [outRes, ordRes, sumRes] = await Promise.all([
        apiFetch<{ outlets: any[] }>('/api/outlets'),
        apiFetch<{ orders: any[] }>(`/api/orders?outletId=${encodeURIComponent(oid)}&limit=60`),
        apiFetch<any>(`/api/outlets/${encodeURIComponent(oid)}/staff-summary`),
      ]);
      setOutlets(outRes.outlets);
      setOrders(ordRes.orders);
      setSummary(sumRes);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll(selectedOutletId);
  }, [selectedOutletId]);

  useEffect(() => {
    if (!lastOrderEvent || lastOrderEvent.ts === lastSeenRef.current) return;
    lastSeenRef.current = lastOrderEvent.ts;
    if (lastOrderEvent.type === 'created') {
      if (soundOn) playChime();
      setNewPulse(true);
      window.setTimeout(() => setNewPulse(false), 2200);
    }
    loadAll(selectedOutletId);
  }, [lastOrderEvent, selectedOutletId, soundOn]);

  const advanceOrder = async (orderId: string, nextStatus: string) => {
    await apiFetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadAll(selectedOutletId);
  };

  const toggleRushMode = async () => {
    if (!currentOutlet) return;
    await apiFetch(`/api/outlets/${currentOutlet.id}/ops`, {
      method: 'PATCH',
      body: JSON.stringify({ rushMode: !currentOutlet.rushMode }),
    });
    loadAll(currentOutlet.id);
  };

  const updateOpsField = async (patch: Record<string, unknown>) => {
    if (!currentOutlet) return;
    await apiFetch(`/api/outlets/${currentOutlet.id}/ops`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    loadAll(currentOutlet.id);
  };

  const toggleDishAvailable = async (dish: any) => {
    await apiFetch(`/api/outlets/${currentOutlet.id}/menu/${dish.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ available: !dish.available }),
    });
    loadAll(currentOutlet.id);
  };

  const updateDishPrepWeight = async (dishId: string, prepWeight: number) => {
    await apiFetch(`/api/outlets/${currentOutlet.id}/menu/${dishId}`, {
      method: 'PATCH',
      body: JSON.stringify({ prepWeight }),
    });
    loadAll(currentOutlet.id);
  };

  return (
    <main className="sb-console-page">
      <header className="sb-console-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <Logo size={26} subtitle="Kitchen Dispatch" />
          {user?.role === 'admin' ? (
            <select
              className="sb-input"
              style={{ minHeight: '40px', padding: '6px 12px' }}
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              aria-label="Select outlet"
            >
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.code})
                </option>
              ))}
            </select>
          ) : (
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 400 }}>
              {currentOutlet?.name || 'Kitchen Board'}
            </strong>
          )}
          {newPulse && (
            <span
              role="status"
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'var(--orange)',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              New order arrived!
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="sb-rush-toggle"
            data-active={Boolean(currentOutlet?.rushMode)}
            onClick={toggleRushMode}
          >
            <span className="live-dot" style={{ marginRight: 0, background: currentOutlet?.rushMode ? '#fff' : 'var(--orange)' }} />
            Rush mode: {currentOutlet?.rushMode ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            className="sb-btn sb-btn-ghost"
            style={{ minHeight: '40px' }}
            onClick={() => setSoundOn((s) => !s)}
          >
            Alerts: {soundOn ? 'Sound on' : 'Muted'}
          </button>

          <button type="button" className="sb-btn sb-btn-ghost" style={{ minHeight: '40px' }} onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      {/* Tabs + EOD strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div className="sb-console-tabs">
          <button
            type="button"
            className="sb-filter-chip"
            data-active={tab === 'board'}
            onClick={() => setTab('board')}
          >
            Live order board
          </button>
          <button
            type="button"
            className="sb-filter-chip"
            data-active={tab === 'schedule'}
            onClick={() => setTab('schedule')}
          >
            Scheduled timeline & AI prep
          </button>
          <button
            type="button"
            className="sb-filter-chip"
            data-active={tab === 'menu'}
            onClick={() => setTab('menu')}
          >
            Menu & capacity controls
          </button>
        </div>

        {summary && (
          <div style={{ display: 'flex', gap: '16px', fontSize: '13px', fontWeight: 600, marginTop: '14px', flexWrap: 'wrap' }}>
            <span>Today: {summary.eod.totalOrders} orders</span>
            <span>Revenue: ₹{summary.eod.revenue}</span>
            <span>
              Actual vs AI wait: {summary.eod.avgActualWaitMin}m vs {summary.eod.avgPredictedWaitMin}m
            </span>
          </div>
        )}
      </div>

      {tab === 'board' && (
        <>
          {summary?.timingBreakdown && (
            <div
              className="sb-chip-strip"
              role="group"
              aria-label="Filter orders by campus timing allotment"
              style={{ marginTop: '14px' }}
            >
              <button
                type="button"
                className="sb-filter-chip"
                data-active={timingFilter === 'all'}
                onClick={() => setTimingFilter('all')}
              >
                All timings ({orders.length})
              </button>
              {summary.timingBreakdown.map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  className="sb-filter-chip"
                  data-active={timingFilter === tb.id}
                  onClick={() => setTimingFilter(tb.id)}
                >
                  {tb.label} {tb.windowText !== 'Immediate' ? `(${tb.windowText})` : ''} · {tb.count}
                </button>
              ))}
            </div>
          )}

          <section className="sb-kanban-grid" aria-label="Live order board">
            {COLUMNS.map((col) => {
              const colOrders = orders.filter(
                (o) => o.status === col.key && (timingFilter === 'all' || (o.timingWindowId || 'pickup_now') === timingFilter)
              );
              return (
                <div key={col.key} className="sb-kanban-col">
                  <div className="sb-kanban-col-head">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: col.color }} />
                      {col.label}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--forest-muted)' }}>
                      {colOrders.length}
                    </span>
                  </div>

                  {colOrders.length === 0 && (
                    <p style={{ fontSize: '13px', color: 'var(--forest-muted)', margin: '8px 0' }}>
                      No orders in {col.label.toLowerCase()}.
                    </p>
                  )}

                  {colOrders.map((ord) => {
                    const pickupTime = new Date(ord.pickupAt);
                    const minsLeft = Math.round((pickupTime.getTime() - Date.now()) / 60_000);
                    return (
                      <article key={ord.id} className="sb-order-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 400 }}>
                            {ord.token}
                          </strong>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: minsLeft <= 2 && col.key !== 'collected' ? 'var(--orange)' : 'var(--forest-soft)',
                            }}
                          >
                            {col.key === 'collected'
                              ? 'Done'
                              : minsLeft >= 0
                              ? `Due in ${minsLeft}m`
                              : `${Math.abs(minsLeft)}m overdue`}
                          </span>
                        </div>

                        <div
                          style={{
                            padding: '5px 8px',
                            borderRadius: '6px',
                            background: ord.isBreakWindow ? 'rgba(224, 122, 47, 0.14)' : 'rgba(18, 55, 42, 0.08)',
                            color: ord.isBreakWindow ? '#9e4709' : 'var(--forest)',
                            fontSize: '11px',
                            fontWeight: 700,
                          }}
                        >
                          {ord.isBreakWindow ? 'BREAK ALLOTMENT: ' : 'TIMING: '}
                          {ord.timingLabel || 'Express Pickup'} ·{' '}
                          {pickupTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </div>

                        <div style={{ fontSize: '12px', color: 'var(--forest-muted)' }}>
                          {ord.studentName} {ord.studentRollNo ? `(${ord.studentRollNo})` : ''}
                        </div>

                        <ul style={{ margin: 0, padding: '0 0 0 16px', fontSize: '13px' }}>
                          {ord.items.map((it: any) => (
                            <li key={it.id}>
                              {it.quantity}× {it.name}
                            </li>
                          ))}
                        </ul>

                        {col.next && (
                          <button
                            type="button"
                            className="sb-btn sb-btn-primary"
                            style={{ minHeight: '38px', fontSize: '13px', marginTop: '4px' }}
                            onClick={() => advanceOrder(ord.id, col.next!)}
                          >
                            {col.nextLabel}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              );
            })}
          </section>
        </>
      )}

      {tab === 'schedule' && summary && (
        <section className="sb-staff-panels">
          <div className="sb-card-surface">
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
              Next 2 hours · 5-min slot load
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.timeline.map((slot) => {
                const pct = Math.min(100, Math.round((slot.orders / Math.max(1, slot.capacity)) * 100));
                return (
                  <div key={slot.label} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 48px', alignItems: 'center', gap: '10px', fontSize: '13px' }}>
                    <strong>{slot.label}</strong>
                    <div style={{ height: '10px', borderRadius: '999px', background: 'var(--pack)', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          height: '100%',
                          background: pct > 70 ? 'var(--orange)' : 'var(--forest)',
                        }}
                      />
                    </div>
                    <span style={{ textAlign: 'right', color: 'var(--forest-muted)' }}>
                      {slot.orders}/{slot.capacity}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="sb-card-surface">
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
              AI Prep Suggestions
            </h2>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px' }}>
              {summary.prepSuggestions.map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {tab === 'menu' && currentOutlet && (
        <section className="sb-staff-panels">
          <div className="sb-card-surface">
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
              Counter capacity & staffing
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="sb-field">
                <label htmlFor="staff-cap">5-min slot capacity (orders/slot)</label>
                <input
                  id="staff-cap"
                  type="number"
                  className="sb-input"
                  value={currentOutlet.slotCapacity}
                  onChange={(e) => updateOpsField({ slotCapacity: Number(e.target.value) })}
                />
              </div>
              <div className="sb-field">
                <label htmlFor="staff-cnt">Active staff on counter</label>
                <input
                  id="staff-cnt"
                  type="number"
                  className="sb-input"
                  value={currentOutlet.activeStaff}
                  onChange={(e) => updateOpsField({ activeStaff: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>

          <div className="sb-card-surface">
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
              Menu availability & prep weights
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {currentOutlet.menu.map((dish: any) => (
                <div
                  key={dish.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius)',
                    background: 'var(--cream)',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '14px' }}>{dish.name}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--forest-muted)' }}>
                      ₹{dish.price} · prep weight {dish.prepWeight}x
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      max="3.5"
                      aria-label={`Prep weight for ${dish.name}`}
                      defaultValue={dish.prepWeight}
                      onBlur={(e) => updateDishPrepWeight(dish.id, Number(e.target.value))}
                      style={{ width: '62px', padding: '4px 6px', borderRadius: '6px', border: '1px solid var(--forest-hairline)' }}
                    />
                    <button
                      type="button"
                      className="sb-filter-chip"
                      data-active={dish.available}
                      onClick={() => toggleDishAvailable(dish)}
                    >
                      {dish.available ? 'In stock' : 'Sold out'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
