import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../BottomSheet';
import { MenuItemDTO } from '../MenuPanel';
import { CartCustomisation } from '../../context/CartContext';

interface CustomiseSheetProps {
  dish: MenuItemDTO | null;
  outletName: string;
  onClose: () => void;
  onConfirm: (qty: number, unitPrice: number, customisation: CartCustomisation) => void;
}

export const CustomiseSheet: React.FC<CustomiseSheetProps> = ({
  dish,
  outletName,
  onClose,
  onConfirm,
}) => {
  const [size, setSize] = useState<string>('');
  const [spice, setSpice] = useState<string>('');
  const [extras, setExtras] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!dish) return;
    setSize(dish.options?.sizes?.[0]?.label || '');
    setSpice(dish.options?.spiceChoices?.[0] || '');
    setExtras([]);
    setQty(1);
    setNotes('');
  }, [dish?.id]);

  if (!dish) return null;

  const sizeDelta = dish.options?.sizes?.find((s) => s.label === size)?.delta ?? 0;
  const extrasDelta =
    dish.options?.extras
      ?.filter((ex) => extras.includes(ex.label))
      .reduce((sum, ex) => sum + ex.delta, 0) ?? 0;
  const unitPrice = dish.price + sizeDelta + extrasDelta;
  const total = unitPrice * qty;

  const toggleExtra = (label: string) => {
    setExtras((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));
  };

  return (
    <BottomSheet
      open={Boolean(dish)}
      onClose={onClose}
      title={dish.name}
      footer={
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="sb-btn sb-btn-ghost"
              style={{ minHeight: '36px', padding: '4px 12px' }}
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
            >
              −
            </button>
            <strong style={{ minWidth: '22px', textAlign: 'center' }}>{qty}</strong>
            <button
              type="button"
              className="sb-btn sb-btn-ghost"
              style={{ minHeight: '36px', padding: '4px 12px' }}
              onClick={() => setQty((q) => Math.min(10, q + 1))}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="sb-btn sb-btn-primary"
            onClick={() => {
              onConfirm(qty, unitPrice, {
                size: size || undefined,
                spice: spice || undefined,
                extras: extras.length > 0 ? extras : undefined,
                notes: notes.trim() || undefined,
              });
              onClose();
            }}
          >
            Add to bag · ₹{total}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--forest-soft)' }}>
        {outletName} · Base ₹{dish.price} — {dish.description}
      </p>

      {dish.options?.sizes && dish.options.sizes.length > 0 && (
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
            Size
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {dish.options.sizes.map((s) => (
              <button
                key={s.label}
                type="button"
                className="sb-filter-chip"
                data-active={size === s.label}
                onClick={() => setSize(s.label)}
              >
                {s.label} {s.delta > 0 ? `(+₹${s.delta})` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {dish.options?.spiceChoices && dish.options.spiceChoices.length > 0 && (
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
            Spice preference
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {dish.options.spiceChoices.map((sp) => (
              <button
                key={sp}
                type="button"
                className="sb-filter-chip"
                data-active={spice === sp}
                onClick={() => setSpice(sp)}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>
      )}

      {dish.options?.extras && dish.options.extras.length > 0 && (
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
            Extras
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {dish.options.extras.map((ex) => {
              const checked = extras.includes(ex.label);
              return (
                <label
                  key={ex.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius)',
                    background: 'var(--cream)',
                    border: checked ? '1.5px solid var(--orange)' : '1px solid var(--forest-hairline)',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExtra(ex.label)}
                    />
                    {ex.label}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700 }}>+₹{ex.delta}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="sb-field">
        <label htmlFor="customise-notes">Kitchen note (optional)</label>
        <input
          id="customise-notes"
          className="sb-input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. less oil, extra chutney"
        />
      </div>
    </BottomSheet>
  );
};
