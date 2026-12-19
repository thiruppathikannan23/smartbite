import React, { useState } from 'react';
import { BottomSheet } from '../BottomSheet';
import { MenuItemDTO } from '../MenuPanel';
import { PackshotBox } from '../PackshotBox';
import { apiFetch } from '../../utils/api';
import { AssetManifest } from '../../utils/assets';

interface AssistantFabProps {
  manifest: AssetManifest | null;
  onAddDish: (dish: MenuItemDTO, outlet: { id: string; name: string; code: string }) => void;
}

const SAMPLE_PROMPTS = [
  'Something spicy under ₹100 ready in 10 min',
  'Veg lunch at Seyon Foods under ₹120',
  'Quick iced coffee under ₹100',
];

export const AssistantFab: React.FC<AssistantFabProps> = ({ manifest, onAddDish }) => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<{ mode: string; reply: string; dishes: any[] } | null>(null);

  const ask = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setPrompt(clean);
    setLoading(true);
    try {
      const res = await apiFetch<{ mode: string; reply: string; dishes: any[] }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ prompt: clean }),
      });
      setResponse(res);
    } catch {
      setResponse({ mode: 'error', reply: 'Could not reach assistant right now.', dishes: [] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open SmartBite AI ordering assistant"
        style={{
          position: 'fixed',
          bottom: '18px',
          right: '18px',
          zIndex: 35,
          minHeight: '44px',
          padding: '10px 16px',
          borderRadius: '999px',
          border: '1px solid rgba(255,255,255,0.18)',
          background: 'var(--forest)',
          color: 'var(--cream)',
          fontWeight: 700,
          fontSize: '13px',
          boxShadow: '0 10px 28px rgba(18,55,42,0.26)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span className="live-dot" style={{ marginRight: 0 }} />
        Ask SmartBite AI
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title="SmartBite AI Assistant">
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--forest-soft)' }}>
          Describe your diet, budget, spice level, or time window — I’ll rank dishes against live kitchen queues.
        </p>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {SAMPLE_PROMPTS.map((sp) => (
            <button
              key={sp}
              type="button"
              className="sb-filter-chip"
              onClick={() => ask(sp)}
            >
              {sp}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(prompt);
          }}
          style={{ display: 'flex', gap: '8px' }}
        >
          <input
            className="sb-input"
            style={{ flex: 1 }}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask e.g. spicy under ₹100 in 10 min…"
          />
          <button type="submit" className="sb-btn sb-btn-accent" disabled={loading}>
            {loading ? '…' : 'Ask'}
          </button>
        </form>

        {response && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--forest)' }}>
              {response.reply}{' '}
              <span style={{ fontSize: '11px', color: 'var(--forest-muted)' }}>({response.mode})</span>
            </div>

            {response.dishes.map((d) => (
              <div key={d.id} className="sb-dish-card">
                <PackshotBox
                  crop={manifest?.packshots?.[d.packshotKey]}
                  alt={d.name}
                  className="sb-packshot-box"
                />
                <div className="sb-dish-body">
                  <div className="sb-dish-top">
                    <span className="sb-veg-mark" data-veg={d.isVeg} />
                    <span className="sb-dish-name">{d.name}</span>
                  </div>
                  <p className="sb-dish-desc">{d.reasonChip}</p>
                  <div className="sb-dish-meta">
                    <span className="sb-dish-price">₹{d.price}</span>
                    <span className="sb-ready-chip">
                      {d.outletName} · ~{d.estimatedWaitMin}m
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="sb-plus-btn"
                  aria-label={`Add ${d.name}`}
                  onClick={() =>
                    onAddDish(d, { id: d.outletId, name: d.outletName, code: d.outletCode })
                  }
                >
                  +
                </button>
              </div>
            ))}
          </div>
        )}
      </BottomSheet>
    </>
  );
};
