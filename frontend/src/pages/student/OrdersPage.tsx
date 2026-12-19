import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { useCart } from '../../context/CartContext';
import { useStream } from '../../context/StreamContext';
import { apiFetch } from '../../utils/api';

export const OrdersPage: React.FC = () => {
  const { addItem } = useCart();
  const { lastOrderEvent } = useStream();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<any[]>([]);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      apiFetch<{ orders: any[] }>('/api/orders?limit=25'),
      apiFetch<{ outlets: any[] }>('/api/outlets'),
    ])
      .then(([ordRes, outRes]) => {
        setOrders(ordRes.orders);
        setOutlets(outRes.outlets);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [lastOrderEvent?.ts]);

  const handleReorder = (ord: any) => {
    const outlet = outlets.find((o) => o.id === ord.outletId);
    if (!outlet) return;
    for (const item of ord.items) {
      const menuMatch = outlet.menu.find((m: any) => m.id === item.menuItemId);
      if (menuMatch) {
        addItem(
          menuMatch,
          { id: outlet.id, name: outlet.name, code: outlet.code },
          item.quantity,
          item.unitPrice,
          item.customisation || {}
        );
      }
    }
    navigate('/home?openCart=1');
  };

  const handleRate = async (orderId: string, rating: number) => {
    await apiFetch(`/api/orders/${orderId}/rating`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, rating } : o)));
  };

  return (
    <main style={{ minHeight: '100dvh', padding: '22px 18px 48px', maxWidth: '820px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px' }}>
        <Logo size={24} />
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link to="/profile" className="sb-icon-pill">
            Profile
          </Link>
          <Link to="/home" className="sb-icon-pill">
            Back to menu
          </Link>
        </div>
      </header>

      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '42px', fontWeight: 400, margin: '0 0 16px' }}>
        Your campus <em style={{ fontStyle: 'italic' }}>orders.</em>
      </h1>

      {loading ? (
        <p>Loading orders…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {orders.map((ord) => (
            <article
              key={ord.id}
              style={{
                background: 'var(--panel)',
                border: '1px solid var(--forest-hairline)',
                borderRadius: 'var(--radius)',
                padding: '16px 18px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400 }}>
                    {ord.token}
                  </strong>
                  <span style={{ fontWeight: 700, fontSize: '14px' }}>{ord.outletName}</span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: 'var(--cream)',
                      border: '1px solid var(--forest-hairline)',
                    }}
                  >
                    {ord.status}
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: 'var(--forest-soft)', marginTop: '4px' }}>
                  {ord.items.map((it: any) => `${it.quantity}× ${it.name}`).join(', ')} · ₹{ord.totalAmount}
                </div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: ord.isBreakWindow ? 'var(--orange)' : 'var(--forest-muted)', marginTop: '4px' }}>
                  Timing: {ord.timingLabel || 'Express Pickup'} ·{' '}
                  {new Date(ord.pickupAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </div>
                {ord.status === 'collected' && (
                  <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--forest-muted)', marginRight: '4px' }}>
                      {ord.rating ? 'Your rating:' : 'Rate:'}
                    </span>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="sb-filter-chip"
                        style={{ minHeight: '26px', padding: '2px 7px', fontSize: '11px' }}
                        data-active={(ord.rating ?? 0) >= s}
                        onClick={() => handleRate(ord.id, s)}
                      >
                        {s}★
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <Link to={`/track/${ord.id}`} className="sb-btn sb-btn-ghost" style={{ textDecoration: 'none' }}>
                  Track token
                </Link>
                <button type="button" className="sb-btn sb-btn-primary" onClick={() => handleReorder(ord)}>
                  Reorder
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
};
