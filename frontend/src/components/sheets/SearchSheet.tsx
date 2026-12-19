import React, { useMemo, useState } from 'react';
import { BottomSheet } from '../BottomSheet';
import { MenuItemDTO } from '../MenuPanel';
import { PackshotBox } from '../PackshotBox';
import { AssetManifest } from '../../utils/assets';

interface SearchSheetProps {
  open: boolean;
  onClose: () => void;
  outlets: Array<{ id: string; name: string; code: string; menu: MenuItemDTO[] }>;
  manifest: AssetManifest | null;
  onSelectDish: (dish: MenuItemDTO, outlet: { id: string; name: string; code: string }) => void;
}

export const SearchSheet: React.FC<SearchSheetProps> = ({
  open,
  onClose,
  outlets,
  manifest,
  onSelectDish,
}) => {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: Array<{ dish: MenuItemDTO; outlet: { id: string; name: string; code: string } }> = [];
    for (const o of outlets) {
      for (const dish of o.menu) {
        if (!q || `${dish.name} ${dish.category} ${dish.description} ${o.name}`.toLowerCase().includes(q)) {
          all.push({ dish, outlet: { id: o.id, name: o.name, code: o.code } });
        }
      }
    }
    return all.slice(0, 14);
  }, [query, outlets]);

  return (
    <BottomSheet open={open} onClose={onClose} title="Search campus menus">
      <div className="sb-field">
        <label htmlFor="sb-search-input">Dish, outlet or craving</label>
        <input
          id="sb-search-input"
          className="sb-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try dosa, coffee, burger, chaat..."
          autoFocus
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {matches.map(({ dish, outlet }) => (
          <div key={dish.id} className="sb-dish-card">
            <PackshotBox
              crop={manifest?.packshots?.[dish.packshotKey]}
              alt={dish.name}
              className="sb-packshot-box"
            />
            <div className="sb-dish-body">
              <div className="sb-dish-top">
                <span className="sb-veg-mark" data-veg={dish.isVeg} />
                <span className="sb-dish-name">{dish.name}</span>
              </div>
              <p className="sb-dish-desc">
                {outlet.name} · {dish.category}
              </p>
              <div className="sb-dish-meta">
                <span className="sb-dish-price">₹{dish.price}</span>
              </div>
            </div>
            <button
              type="button"
              className="sb-plus-btn"
              disabled={!dish.available}
              aria-label={`Add ${dish.name}`}
              onClick={() => onSelectDish(dish, outlet)}
            >
              +
            </button>
          </div>
        ))}
        {matches.length === 0 && (
          <p style={{ margin: 0, color: 'var(--forest-muted)', fontSize: '14px' }}>
            No dishes match “{query}”.
          </p>
        )}
      </div>
    </BottomSheet>
  );
};
