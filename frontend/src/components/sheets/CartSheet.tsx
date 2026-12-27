import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../BottomSheet';
import { useCart } from '../../context/CartContext';
import { apiFetch } from '../../utils/api';

interface TimingWindowDTO {
  id: string;
  label: string;
  shortLabel: string;
  start: string;
  end: string;
  isBreak: boolean;
  windowText: string;
}

interface SlotDTO {
  timeIso: string;
  label: string;
  dayLabel?: 'Today' | 'Tomorrow';
  bookedCount: number;
  predictedLoad: number;
  capacity: number;
  status: 'Quiet' | 'Moderate' | 'Busy' | 'Full';
  isBest: boolean;
  minutesSaved: number;
}

interface CartSheetProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_TIMINGS: TimingWindowDTO[] = [
  { id: 'morning', label: 'Morning', shortLabel: 'Morning', start: '07:30', end: '09:25', isBreak: false, windowText: '7:30 AM – 9:25 AM' },
  { id: 'morning_break', label: 'Morning Break', shortLabel: 'Morning Break', start: '10:50', end: '11:10', isBreak: true, windowText: '10:50 AM – 11:10 AM' },
  { id: 'lunch', label: 'Lunch', shortLabel: 'Lunch', start: '12:30', end: '13:30', isBreak: true, windowText: '12:30 PM – 1:30 PM' },
  { id: 'afternoon_break', label: 'Afternoon Break', shortLabel: 'Afternoon Break', start: '14:50', end: '15:10', isBreak: true, windowText: '2:50 PM – 3:10 PM' },
  { id: 'evening', label: 'Evening', shortLabel: 'Evening', start: '16:30', end: '18:30', isBreak: false, windowText: 'From 4:30 PM' },
];

export const CartSheet: React.FC<CartSheetProps> = ({ open, onClose }) => {
  const { groupedByOutlet, subtotal, updateQty, clearCart } = useCart();
  const navigate = useNavigate();

  const [timings, setTimings] = useState<TimingWindowDTO[]>(DEFAULT_TIMINGS);
  const [selectedTimingId, setSelectedTimingId] = useState<string>('pickup_now');
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [immediateWait, setImmediateWait] = useState(8);
  const [selectedSlotIso, setSelectedSlotIso] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Campus Wallet'>('UPI');
  const [step, setStep] = useState<'cart' | 'upi' | 'success'>('cart');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrders, setCreatedOrders] = useState<any[]>([]);

  const primaryOutletId = groupedByOutlet[0]?.outletId;

  useEffect(() => {
    if (!open) return;
    setStep('cart');
    setError(null);
    apiFetch<{ campus?: { timings?: TimingWindowDTO[] } }>('/api/outlets')
      .then((res) => {
        if (res.campus?.timings?.length) {
          setTimings(res.campus.timings);
        }
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open || !primaryOutletId) return;
    const q = selectedTimingId !== 'pickup_now' ? `&timingId=${encodeURIComponent(selectedTimingId)}` : '';
    apiFetch<{ slots: SlotDTO[]; bestSlot: SlotDTO | null; immediateWaitMin: number }>(
      `/api/ai/slots?outletId=${encodeURIComponent(primaryOutletId)}${q}`
    )
      .then((res) => {
        setSlots(res.slots);
        setImmediateWait(res.immediateWaitMin);
        if (res.bestSlot) setSelectedSlotIso(res.bestSlot.timeIso);
        else if (res.slots[0]) setSelectedSlotIso(res.slots[0].timeIso);
      })
      .catch(() => {});
  }, [open, primaryOutletId, selectedTimingId]);

  const activeTiming = useMemo(
    () => timings.find((t) => t.id === selectedTimingId) || null,
    [timings, selectedTimingId]
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.timeIso === selectedSlotIso) || null,
    [slots, selectedSlotIso]
  );

  const timingLabel = activeTiming
    ? `${activeTiming.label} (${activeTiming.windowText})`
    : 'Express Pickup';

  const handleCheckout = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        items: groupedByOutlet.flatMap((g) =>
          g.items.map((e) => ({
            menuItemId: e.menuItem.id,
            quantity: e.quantity,
            unitPrice: e.unitPrice,
            customisation: e.customisation,
          }))
        ),
        paymentMethod,
        isScheduled: selectedTimingId !== 'pickup_now',
        timingWindowId: selectedTimingId,
        timingLabel,
        pickupAt: selectedTimingId !== 'pickup_now' && selectedSlotIso ? selectedSlotIso : undefined,
      };
      const res = await apiFetch<{ orders: any[] }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCreatedOrders(res.orders);
      setStep('success');
      clearCart();
    } catch (err: any) {
      setError(err.message || 'Payment failed');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'upi') {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={`Pay via ${paymentMethod}`}
        footer={
          <>
            <button type="button" className="sb-btn sb-btn-ghost" onClick={() => setStep('cart')}>
              Back
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-accent"
              disabled={busy}
              onClick={handleCheckout}
            >
              {busy ? 'Authorising…' : `Pay ₹${subtotal} now`}
            </button>
          </>
        }
      >
        <div
          style={{
            padding: '18px',
            borderRadius: 'var(--radius)',
            background: 'var(--cream)',
            border: '1px solid var(--forest-hairline)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--forest-muted)' }}>
            {paymentMethod === 'UPI' ? 'Mock UPI Collect · smartbite@okcampus' : 'Campus ID Wallet · Arun K'}
          </div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '42px', margin: '8px 0' }}>
            ₹{subtotal}
          </div>
          <p style={{ margin: '0 0 6px', fontSize: '13px', fontWeight: 600, color: 'var(--forest)' }}>
            Allotted Timing: {timingLabel}
            {selectedTimingId !== 'pickup_now' && selectedSlot ? ` · ${selectedSlot.label} (${selectedSlot.dayLabel || 'Today'})` : ''}
          </p>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--forest-soft)' }}>
            {groupedByOutlet.length > 1
              ? `Splitting into ${groupedByOutlet.length} outlet tokens — each kitchen receives your break & timing details.`
              : `${groupedByOutlet[0]?.outletName} kitchen will be notified with your exact timing allotment.`}
          </p>
        </div>
        {error && <p className="sb-error">{error}</p>}
      </BottomSheet>
    );
  }

  if (step === 'success') {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title="Order confirmed"
        footer={
          <button
            type="button"
            className="sb-btn sb-btn-primary"
            style={{ width: '100%' }}
            onClick={() => {
              onClose();
              if (createdOrders[0]) {
                navigate(`/track/${createdOrders[0].id}`);
              } else {
                navigate('/orders');
              }
            }}
          >
            View live token & tracker
          </button>
        }
      >
        <div style={{ textAlign: 'center', padding: '10px 0' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              margin: '0 auto 12px',
              borderRadius: '50%',
              background: 'var(--status-ready)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontSize: '26px',
            }}
          >
            ✓
          </div>
          <p style={{ margin: '0 0 14px', color: 'var(--forest-soft)', fontSize: '14px' }}>
            Outlet informed of your timing (<strong>{timingLabel}</strong>). Show your token at pickup:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {createdOrders.map((ord) => (
              <div
                key={ord.id}
                style={{
                  padding: '12px 16px',
                  borderRadius: 'var(--radius)',
                  background: 'var(--cream)',
                  border: '1px solid var(--forest-hairline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ textAlign: 'left' }}>
                  <strong style={{ fontSize: '15px' }}>{ord.outletName}</strong>
                  <div style={{ fontSize: '12px', color: 'var(--forest-muted)' }}>
                    {ord.timingLabel} · {new Date(ord.pickupAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: '28px',
                    color: 'var(--forest)',
                  }}
                >
                  {ord.token}
                </span>
              </div>
            ))}
          </div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Your bag & timing allotment"
      footer={
        groupedByOutlet.length > 0 ? (
          <>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--forest-muted)' }}>
                Total payable
              </div>
              <strong style={{ fontSize: '20px' }}>₹{subtotal}</strong>
            </div>
            <button type="button" className="sb-btn sb-btn-accent" onClick={() => setStep('upi')}>
              Continue to pay
            </button>
          </>
        ) : undefined
      }
    >
      {groupedByOutlet.length === 0 ? (
        <p style={{ margin: '8px 0', color: 'var(--forest-soft)' }}>
          Your bag is empty. Tap <strong>+</strong> on any dish to start an order.
        </p>
      ) : (
        <>
          {groupedByOutlet.length > 1 && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius)',
                background: 'rgba(224, 122, 47, 0.12)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              Multi-outlet order: items will split into {groupedByOutlet.length} separate counter tokens.
            </div>
          )}

          {groupedByOutlet.map((group) => (
            <div
              key={group.outletId}
              style={{
                padding: '12px',
                borderRadius: 'var(--radius)',
                background: 'var(--cream)',
                border: '1px solid var(--forest-hairline)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 400 }}>
                  {group.outletName}
                </strong>
                <span style={{ fontSize: '13px', fontWeight: 700 }}>₹{group.subtotal}</span>
              </div>

              {group.items.map((entry) => (
                <div
                  key={entry.key}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{entry.menuItem.name}</div>
                    {(entry.customisation.size || entry.customisation.spice || entry.customisation.extras?.length) && (
                      <div style={{ fontSize: '11px', color: 'var(--forest-muted)' }}>
                        {[
                          entry.customisation.size,
                          entry.customisation.spice,
                          ...(entry.customisation.extras || []),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      className="sb-filter-chip"
                      onClick={() => updateQty(entry.key, -1)}
                      aria-label={`Remove one ${entry.menuItem.name}`}
                    >
                      −
                    </button>
                    <span style={{ minWidth: '18px', textAlign: 'center', fontWeight: 700, fontSize: '13px' }}>
                      {entry.quantity}
                    </span>
                    <button
                      type="button"
                      className="sb-filter-chip"
                      onClick={() => updateQty(entry.key, 1)}
                      aria-label={`Add one ${entry.menuItem.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {/* Campus Timing & Break Allotment Picker */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
              Choose campus timing allotment
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setSelectedTimingId('pickup_now')}
                style={{
                  padding: '10px',
                  borderRadius: 'var(--radius)',
                  border: selectedTimingId === 'pickup_now' ? '2px solid var(--orange)' : '1px solid var(--forest-hairline)',
                  background: selectedTimingId === 'pickup_now' ? 'var(--forest)' : 'var(--cream)',
                  color: selectedTimingId === 'pickup_now' ? 'var(--cream)' : 'var(--forest)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <strong style={{ fontSize: '13px' }}>Pickup now</strong>
                <span style={{ fontSize: '11px', opacity: 0.85 }}>Express (~{immediateWait} min)</span>
              </button>

              {timings.map((t) => {
                const selected = selectedTimingId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTimingId(t.id)}
                    style={{
                      padding: '10px',
                      borderRadius: 'var(--radius)',
                      border: selected ? '2px solid var(--orange)' : '1px solid var(--forest-hairline)',
                      background: selected ? 'var(--forest)' : 'var(--cream)',
                      color: selected ? 'var(--cream)' : 'var(--forest)',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                      <strong style={{ fontSize: '13px' }}>{t.label}</strong>
                      {t.isBreak && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '999px',
                            background: selected ? 'var(--orange)' : 'rgba(224, 122, 47,0.16)',
                            color: selected ? '#fff' : '#9e4709',
                          }}
                        >
                          Break
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '11px', opacity: 0.85 }}>{t.windowText}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedTimingId !== 'pickup_now' && (
            <div>
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius)',
                  background: 'rgba(18, 55, 42, 0.06)',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '8px',
                }}
              >
                Outlet will be informed: <strong>{timingLabel}</strong>
                {selectedSlot?.dayLabel ? ` · ${selectedSlot.dayLabel}` : ''}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                {slots.map((s) => {
                  const selected = selectedSlotIso === s.timeIso;
                  return (
                    <button
                      key={s.timeIso}
                      type="button"
                      disabled={s.status === 'Full'}
                      onClick={() => setSelectedSlotIso(s.timeIso)}
                      style={{
                        padding: '8px 6px',
                        borderRadius: 'var(--radius)',
                        border: selected ? '2px solid var(--orange)' : '1px solid var(--forest-hairline)',
                        background: s.status === 'Full' ? '#e6e0d4' : selected ? 'var(--cream)' : 'var(--panel)',
                        opacity: s.status === 'Full' ? 0.5 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '2px',
                      }}
                    >
                      <strong style={{ fontSize: '13px' }}>{s.label}</strong>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color:
                            s.status === 'Quiet'
                              ? 'var(--status-ready)'
                              : s.status === 'Busy'
                              ? 'var(--orange)'
                              : 'var(--forest-muted)',
                        }}
                      >
                        {s.status}
                      </span>
                      {s.isBest && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            background: 'var(--orange)',
                            color: '#fff',
                            padding: '1px 6px',
                            borderRadius: '999px',
                          }}
                        >
                          Best{s.minutesSaved > 0 ? ` -${s.minutesSaved}m` : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
              Payment method
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(['UPI', 'Campus Wallet'] as const).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  className="sb-filter-chip"
                  data-active={paymentMethod === pm}
                  onClick={() => setPaymentMethod(pm)}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </BottomSheet>
  );
};
