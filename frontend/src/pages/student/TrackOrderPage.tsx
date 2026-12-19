import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Logo } from '../../components/Logo';
import { useStream } from '../../context/StreamContext';
import { apiFetch } from '../../utils/api';

const STEPS = [
  { key: 'received', label: 'Received', color: 'var(--status-received)' },
  { key: 'preparing', label: 'Preparing', color: 'var(--status-preparing)' },
  { key: 'ready', label: 'Ready for pickup', color: 'var(--status-ready)' },
  { key: 'collected', label: 'Collected', color: 'var(--status-collected)' },
] as const;

function downloadIcs(order: any) {
  const start = new Date(order.pickupAt);
  const end = new Date(start.getTime() + 10 * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartBite//Campus Pickup//EN',
    'BEGIN:VEVENT',
    `UID:${order.id}@smartbite.campus`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:Pickup ${order.token} at ${order.outletName}`,
    `DESCRIPTION:SmartBite Order ${order.token} - ₹${order.totalAmount}`,
    `LOCATION:${order.outletName}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${order.token}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export const TrackOrderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { lastOrderEvent } = useStream();
  const [order, setOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadOrder = () => {
    if (!id) return;
    apiFetch<{ order: any }>(`/api/orders/${id}`)
      .then((res) => setOrder(res.order))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrder();
  }, [id]);

  useEffect(() => {
    if (lastOrderEvent && lastOrderEvent.order?.id === id) {
      setOrder(lastOrderEvent.order);
    }
  }, [lastOrderEvent, id]);

  const handleCancel = async () => {
    if (!order) return;
    const res = await apiFetch<{ order: any }>(`/api/orders/${order.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled' }),
    });
    setOrder(res.order);
  };

  const handleRate = async (stars: number) => {
    if (!order) return;
    await apiFetch(`/api/orders/${order.id}/rating`, {
      method: 'POST',
      body: JSON.stringify({ rating: stars }),
    });
    setOrder({ ...order, rating: stars });
  };

  if (loading) {
    return (
      <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <span>Loading token…</span>
      </main>
    );
  }

  if (!order) {
    return (
      <main style={{ minHeight: '100dvh', padding: '28px', maxWidth: '680px', margin: '0 auto' }}>
        <Logo size={26} />
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '36px' }}>Order not found</h1>
        <Link to="/home" className="sb-btn sb-btn-primary" style={{ textDecoration: 'none' }}>
          Back to kitchens
        </Link>
      </main>
    );
  }

  const activeStepIdx = STEPS.findIndex((s) => s.key === order.status);
  const pickupLabel = new Date(order.pickupAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <main style={{ minHeight: '100dvh', padding: '22px 18px 48px', maxWidth: '720px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '10px' }}>
        <Logo size={24} />
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link to="/orders" className="sb-icon-pill">
            All orders
          </Link>
          <Link to="/home" className="sb-icon-pill">
            Home
          </Link>
        </div>
      </header>

      {/* Token Card */}
      <section
        style={{
          background: 'var(--panel)',
          border: '1px solid var(--forest-hairline)',
          borderRadius: 'var(--radius)',
          padding: '24px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '20px',
          alignItems: 'center',
        }}
      >
        <div>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--forest-muted)',
            }}
          >
            {order.outletName} · {order.isScheduled ? 'Scheduled' : 'Express'} pickup
          </span>
          <h1
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(48px, 8vw, 68px)',
              fontWeight: 400,
              margin: '6px 0',
              lineHeight: 0.95,
            }}
          >
            {order.token}
          </h1>
          <p style={{ margin: '0 0 8px', fontSize: '14px', color: 'var(--forest-soft)' }}>
            Pickup window around <strong>{pickupLabel}</strong> · ₹{order.totalAmount} ({order.paymentMethod})
          </p>
          <div
            style={{
              display: 'inline-block',
              marginBottom: '12px',
              padding: '5px 10px',
              borderRadius: '999px',
              background: order.isBreakWindow ? 'rgba(224, 122, 47, 0.14)' : 'rgba(18, 55, 42, 0.08)',
              color: order.isBreakWindow ? '#9e4709' : 'var(--forest)',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            Allotted: {order.timingLabel || 'Express Pickup'}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="sb-btn sb-btn-ghost" onClick={() => downloadIcs(order)}>
              Add to calendar
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-ghost"
              onClick={() => {
                navigator.clipboard?.writeText(`SmartBite Token ${order.token} at ${order.outletName}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? 'Copied!' : 'Share token'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ padding: '14px', background: '#fff', borderRadius: 'var(--radius)', border: '1px solid var(--forest-hairline)' }}>
            <QRCodeSVG
              value={JSON.stringify({ orderId: order.id, token: order.token, outlet: order.outletCode })}
              size={140}
              fgColor="#12372A"
              bgColor="#FFFFFF"
            />
          </div>
        </div>
      </section>

      {/* Live AI ETA + Stepper */}
      <section
        style={{
          marginTop: '18px',
          background: 'var(--panel)',
          border: '1px solid var(--forest-hairline)',
          borderRadius: 'var(--radius)',
          padding: '20px 24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                background: 'rgba(224, 122, 47, 0.14)',
                color: '#9e4709',
                padding: '3px 9px',
                borderRadius: '999px',
                marginBottom: '6px',
              }}
            >
              AI estimate · live SSE
            </span>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: 0 }}>
              {order.status === 'ready'
                ? 'Ready at the counter now!'
                : order.status === 'collected'
                ? 'Collected — enjoy your meal!'
                : order.status === 'cancelled'
                ? 'Order cancelled'
                : `Estimated ${order.liveEtaRange?.[0] ?? order.predictedWaitMin}–${order.liveEtaRange?.[1] ?? order.predictedWaitMin + 2} min`}
            </h2>
            {order.whyReasons?.length > 0 && order.status !== 'collected' && order.status !== 'cancelled' && (
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--forest-soft)' }}>
                Why: {order.whyReasons.join(' · ')}
              </p>
            )}
          </div>

          {order.status === 'received' && (
            <button type="button" className="sb-btn sb-btn-ghost" onClick={handleCancel}>
              Cancel order
            </button>
          )}
        </div>

        {order.status !== 'cancelled' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '8px',
              marginTop: '18px',
            }}
          >
            {STEPS.map((st, idx) => {
              const reached = idx <= activeStepIdx;
              return (
                <div
                  key={st.key}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 'var(--radius)',
                    background: reached ? 'var(--cream)' : 'transparent',
                    border: reached ? `2px solid ${st.color}` : '1px solid var(--forest-hairline)',
                    opacity: reached ? 1 : 0.52,
                  }}
                >
                  <div
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: reached ? st.color : 'var(--forest-hairline)',
                      marginBottom: '6px',
                    }}
                  />
                  <div style={{ fontSize: '12px', fontWeight: 700 }}>{st.label}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Items summary */}
        <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--forest-hairline)' }}>
          <strong style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--forest-muted)' }}>
            Items in this order
          </strong>
          <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {order.items.map((it: any) => (
              <li key={it.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span>
                  {it.quantity}× {it.name}
                </span>
                <strong>₹{it.unitPrice * it.quantity}</strong>
              </li>
            ))}
          </ul>
        </div>

        {order.status === 'collected' && (
          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--forest-hairline)' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, marginRight: '10px' }}>
              {order.rating ? `Rated ${order.rating}/5 ★` : 'Rate this pickup:'}
            </span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                className="sb-filter-chip"
                data-active={(order.rating ?? 0) >= star}
                onClick={() => handleRate(star)}
                style={{ marginRight: '4px' }}
              >
                {star}★
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
