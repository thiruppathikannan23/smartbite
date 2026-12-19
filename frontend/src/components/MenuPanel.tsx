import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AssetManifest } from '../utils/assets';
import { LayoutMode } from '../utils/layout';
import { PackshotBox } from './PackshotBox';
import './MenuPanel.css';

export interface MenuItemDTO {
  id: string;
  outletId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  isVeg: boolean;
  spiceLevel: 'none' | 'mild' | 'medium' | 'hot';
  prepWeight: number;
  available: boolean;
  options: {
    sizes?: { label: string; delta: number }[];
    spiceChoices?: string[];
    extras?: { label: string; delta: number }[];
  };
  packshotKey: string;
}

interface MenuPanelProps {
  outletId: string;
  outletName: string;
  predictedWaitMin: number;
  items: MenuItemDTO[];
  manifest: AssetManifest | null;
  layoutMode: LayoutMode;
  onAddDish: (dish: MenuItemDTO) => void;
  onPanelTouch?: () => void;
  onPanelHover?: (hovering: boolean) => void;
}

type FilterKey = 'all' | 'veg' | 'nonveg' | 'under100' | 'fastest';

export const MenuPanel: React.FC<MenuPanelProps> = ({
  outletId,
  outletName,
  predictedWaitMin,
  items,
  manifest,
  layoutMode,
  onAddDish,
  onPanelTouch,
  onPanelHover,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [displayedOutletId, setDisplayedOutletId] = useState(outletId);
  const [displayedItems, setDisplayedItems] = useState(items);
  const [swapping, setSwapping] = useState(false);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [thumbStyle, setThumbStyle] = useState({ top: 8, height: 48, visible: false });

  // Exponential smooth wheel scrolling (70ms time constant)
  const targetScrollRef = useRef(0);
  const smoothScrollRafRef = useRef<number | null>(null);

  // Panel swap: fade out immediately -> swap + reset scroll after 40ms -> fade in over 30ms
  useEffect(() => {
    if (outletId === displayedOutletId) {
      setDisplayedItems(items);
      return;
    }
    setSwapping(true);
    const timer = window.setTimeout(() => {
      setDisplayedOutletId(outletId);
      setDisplayedItems(items);
      setSelectedCategory('all');
      if (scrollerRef.current) {
        scrollerRef.current.scrollTop = 0;
        targetScrollRef.current = 0;
      }
      setSwapping(false);
    }, 40);
    return () => window.clearTimeout(timer);
  }, [outletId, items, displayedOutletId]);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const d of displayedItems) {
      if (d.category) seen.add(d.category);
    }
    return Array.from(seen);
  }, [displayedItems]);

  const filtered = useMemo(() => {
    let list = displayedItems;
    if (selectedCategory !== 'all') {
      list = list.filter((d) => d.category === selectedCategory);
    }
    if (filter === 'veg') list = list.filter((d) => d.isVeg);
    else if (filter === 'nonveg') list = list.filter((d) => !d.isVeg);
    else if (filter === 'under100') list = list.filter((d) => d.price <= 100);
    else if (filter === 'fastest') list = [...list].sort((a, b) => a.prepWeight - b.prepWeight);
    return list;
  }, [displayedItems, filter, selectedCategory]);

  const updateThumb = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 2) {
      setThumbStyle((s) => (s.visible ? { ...s, visible: false } : s));
      return;
    }
    const trackH = Math.max(40, clientHeight - 16);
    const thumbH = Math.max(28, (clientHeight / scrollHeight) * trackH);
    const maxScroll = scrollHeight - clientHeight;
    const top = 8 + (scrollTop / Math.max(1, maxScroll)) * (trackH - thumbH);
    setThumbStyle({ top, height: thumbH, visible: true });
  };

  useEffect(() => {
    updateThumb();
  }, [filtered, layoutMode]);

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0) return;

    e.preventDefault();
    onPanelTouch?.();

    if (smoothScrollRafRef.current === null) {
      targetScrollRef.current = el.scrollTop;
    }
    targetScrollRef.current = Math.max(0, Math.min(maxScroll, targetScrollRef.current + e.deltaY));

    if (smoothScrollRafRef.current === null) {
      let prev = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(50, now - prev);
        prev = now;
        const cur = el.scrollTop;
        const diff = targetScrollRef.current - cur;
        const alpha = 1 - Math.exp(-dt / 70);
        if (Math.abs(diff) < 0.6) {
          el.scrollTop = targetScrollRef.current;
          updateThumb();
          smoothScrollRafRef.current = null;
          return;
        }
        el.scrollTop = cur + diff * alpha;
        updateThumb();
        smoothScrollRafRef.current = requestAnimationFrame(tick);
      };
      smoothScrollRafRef.current = requestAnimationFrame(tick);
    }
  };

  useEffect(() => {
    return () => {
      if (smoothScrollRafRef.current !== null) {
        cancelAnimationFrame(smoothScrollRafRef.current);
      }
    };
  }, []);

  const isStacked = layoutMode === 'stacked';

  return (
    <aside
      className="sb-menu-panel"
      data-mode={layoutMode}
      aria-label={`${outletName} menu`}
      onMouseEnter={() => onPanelHover?.(true)}
      onMouseLeave={() => onPanelHover?.(false)}
      onTouchStart={() => onPanelTouch?.()}
      onPointerDown={() => onPanelTouch?.()}
    >
      <div className="sb-menu-header">
        <div className="sb-menu-title-row">
          <h2 className="sb-menu-title">The full menu</h2>
          <span className="sb-menu-count">{filtered.length} ITEMS</span>
        </div>

        <div className="sb-chip-strip" role="group" aria-label="Filter menu items">
          {(
            [
              ['all', 'All'],
              ['veg', 'Veg'],
              ['nonveg', 'Non-veg'],
              ['under100', 'Under ₹100'],
              ['fastest', 'Fastest'],
            ] as Array<[FilterKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="sb-filter-chip"
              data-active={filter === key}
              onClick={() => {
                onPanelTouch?.();
                setFilter(key);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {categories.length > 1 && (
          <div className="sb-cat-scroll" role="group" aria-label="Dish categories">
            <button
              type="button"
              className="sb-cat-pill"
              data-active={selectedCategory === 'all'}
              onClick={() => {
                onPanelTouch?.();
                setSelectedCategory('all');
              }}
            >
              All sections
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="sb-cat-pill"
                data-active={selectedCategory === cat}
                onClick={() => {
                  onPanelTouch?.();
                  setSelectedCategory(cat);
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sb-menu-scroll-wrap">
        <div
          ref={scrollerRef}
          className="sb-menu-scroller"
          onWheel={handleWheel}
          onScroll={updateThumb}
        >
          <div className="sb-menu-list" data-swapping={swapping}>
            {filtered.map((dish) => {
              const estDishMin = Math.max(
                3,
                Math.round(predictedWaitMin * 0.65 + dish.prepWeight * 2.2)
              );
              const crop = manifest?.packshots?.[dish.packshotKey];
              const plusBtn = (
                <button
                  type="button"
                  className={`sb-plus-btn ${!isStacked ? 'sb-plus-overlay' : ''}`}
                  disabled={!dish.available}
                  aria-label={
                    dish.available ? `Add ${dish.name} to bag` : `${dish.name} sold out`
                  }
                  onClick={() => {
                    onPanelTouch?.();
                    onAddDish(dish);
                  }}
                >
                  +
                </button>
              );

              return (
                <article
                  key={dish.id}
                  className="sb-dish-card"
                  data-soldout={!dish.available}
                >
                  <PackshotBox
                    crop={crop}
                    alt={dish.name}
                    className="sb-packshot-box"
                  >
                    {!isStacked && plusBtn}
                  </PackshotBox>

                  <div className="sb-dish-body">
                    <div className="sb-dish-top">
                      <span
                        className="sb-veg-mark"
                        data-veg={dish.isVeg}
                        title={dish.isVeg ? 'Vegetarian' : 'Non-vegetarian'}
                        aria-label={dish.isVeg ? 'Veg' : 'Non-veg'}
                      />
                      <span className="sb-dish-name">{dish.name}</span>
                    </div>

                    <p className="sb-dish-desc" title={dish.description}>
                      {dish.description}
                    </p>

                    <div className="sb-dish-meta">
                      <span className="sb-dish-price">₹{dish.price}</span>
                      <span className="sb-ready-chip">
                        {dish.available ? `ready in ~${estDishMin} min` : 'Sold out'}
                      </span>
                    </div>
                  </div>

                  {isStacked && plusBtn}
                </article>
              );
            })}
          </div>
        </div>

        <div className="sb-scrollbar-track" aria-hidden="true">
          {thumbStyle.visible && (
            <div
              className="sb-scrollbar-thumb"
              style={{
                transform: `translateY(${thumbStyle.top}px)`,
                height: `${thumbStyle.height}px`,
              }}
            />
          )}
        </div>
      </div>
    </aside>
  );
};
