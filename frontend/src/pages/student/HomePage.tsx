import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { MenuItemDTO, MenuPanel } from '../../components/MenuPanel';
import { Queue, QueueItem } from '../../components/Queue';
import { AssistantFab } from '../../components/sheets/AssistantFab';
import { CartSheet } from '../../components/sheets/CartSheet';
import { CustomiseSheet } from '../../components/sheets/CustomiseSheet';
import { SearchSheet } from '../../components/sheets/SearchSheet';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useStream } from '../../context/StreamContext';
import { apiFetch } from '../../utils/api';
import { useAssetManifest } from '../../utils/assets';
import { useLayoutMetrics } from '../../utils/layout';
import '../../styles/twoPane.css';

export interface OutletDTO {
  id: string;
  code: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  predictedWaitMin: number;
  waitRange: [number, number];
  crowdLevel: 'Quiet' | 'Moderate' | 'Busy';
  queueLength: number;
  rushMode: boolean;
  menu: MenuItemDTO[];
}

function hasOptions(dish: MenuItemDTO): boolean {
  const opts = dish.options || {};
  return Boolean(
    (opts.sizes && opts.sizes.length > 0) ||
      (opts.spiceChoices && opts.spiceChoices.length > 0) ||
      (opts.extras && opts.extras.length > 0)
  );
}

export const HomePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { totalCount, addItem } = useCart();
  const { outletUpdates } = useStream();
  const layout = useLayoutMetrics();
  const manifest = useAssetManifest();
  const [searchParams, setSearchParams] = useSearchParams();

  const [outlets, setOutlets] = useState<OutletDTO[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveringPanel, setHoveringPanel] = useState(false);
  const [lastPanelTouchAt, setLastPanelTouchAt] = useState(0);

  const [customisingDish, setCustomisingDish] = useState<{
    dish: MenuItemDTO;
    outlet: { id: string; name: string; code: string };
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    apiFetch<{ outlets: OutletDTO[] }>('/api/outlets')
      .then((res) => setOutlets(res.outlets))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (searchParams.get('openCart') === '1') {
      setCartOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Merge live SSE outlet wait updates
  const liveOutlets = useMemo(
    () =>
      outlets.map((o) => {
        const upd = outletUpdates[o.id];
        return upd
          ? {
              ...o,
              predictedWaitMin: upd.predictedWaitMin,
              waitRange: upd.waitRange,
              crowdLevel: upd.crowdLevel,
              queueLength: upd.queueLength,
              rushMode: upd.rushMode,
            }
          : o;
      }),
    [outlets, outletUpdates]
  );

  const currentOutlet = liveOutlets[activeIdx] || liveOutlets[0];

  const fastestOutlet = useMemo(() => {
    if (liveOutlets.length === 0) return null;
    return [...liveOutlets].sort((a, b) => a.predictedWaitMin - b.predictedWaitMin)[0];
  }, [liveOutlets]);

  const queueItems: QueueItem[] = useMemo(() => {
    if (!manifest || liveOutlets.length === 0) return [];
    return liveOutlets.map((o) => {
      const box = manifest.heroes[o.id] || { name: o.name, x: 0, y: 0, w: 512, h: 512, erasePatches: [] };
      return {
        id: o.id,
        name: o.name,
        pillText: `${o.name} · ~${o.predictedWaitMin} min · ${o.crowdLevel}`,
        announcement: `${o.name}, ${o.menu.length} items`,
        sheetUrl: box.sheet || manifest.heroSheet,
        crop: { x: box.x, y: box.y, w: box.w, h: box.h },
        erasePatches: box.erasePatches,
        cutoutWhiteBg: true,
        bgThreshold: 242,
      };
    });
  }, [manifest, liveOutlets]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  };

  const handleDishPlus = (
    dish: MenuItemDTO,
    outletMeta?: { id: string; name: string; code: string }
  ) => {
    const targetOutlet = outletMeta || {
      id: currentOutlet.id,
      name: currentOutlet.name,
      code: currentOutlet.code,
    };
    if (hasOptions(dish)) {
      setCustomisingDish({ dish, outlet: targetOutlet });
    } else {
      addItem(dish, targetOutlet);
      showToast(`Added ${dish.name} (₹${dish.price})`);
    }
  };

  if (liveOutlets.length === 0) {
    return (
      <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--cream)' }}>
        <span>Loading campus kitchens…</span>
      </main>
    );
  }

  return (
    <main className="sb-two-pane" data-mode={layout.mode}>
      <div className="sb-pane-panel">
        {currentOutlet && (
          <MenuPanel
            outletId={currentOutlet.id}
            outletName={currentOutlet.name}
            predictedWaitMin={currentOutlet.predictedWaitMin}
            items={currentOutlet.menu}
            manifest={manifest}
            layoutMode={layout.mode}
            onAddDish={(dish) => handleDishPlus(dish)}
            onPanelTouch={() => setLastPanelTouchAt(performance.now())}
            onPanelHover={setHoveringPanel}
          />
        )}
      </div>

      <div className="sb-pane-stage">
        <Queue
          items={queueItems}
          activeIndex={activeIdx}
          onSelectIndex={(idx) => setActiveIdx(idx)}
          layoutMode={layout.mode}
          reducedMotion={layout.reducedMotion}
          autoplay={true}
          pauseAutoplay={hoveringPanel || cartOpen || searchOpen || Boolean(customisingDish)}
          lastPanelTouchAt={lastPanelTouchAt}
          studioPlateUrl={manifest?.studioPlate}
          headerSlot={
            <>
              <Logo size={24} />
              <div className="sb-stage-tools">
                <button
                  type="button"
                  className="sb-tool-icon"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search menus"
                  title="Search menus"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </button>
                <Link to="/orders" className="sb-tool-link">
                  Orders
                </Link>
                <Link to="/profile" className="sb-icon-pill" aria-label="Student profile">
                  <span className="sb-avatar-dot">
                    {(user?.name || 'AK')
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <span>{user?.name?.split(' ')[0] || 'Profile'}</span>
                </Link>
                <button
                  type="button"
                  className="sb-bag-pill"
                  onClick={() => setCartOpen(true)}
                  aria-label={`Shopping bag with ${totalCount} items`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 8h12l-1 12H7L6 8Z" />
                    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
                  </svg>
                  <span>Bag</span>
                  <span className="sb-bag-count">{totalCount}</span>
                </button>
                <button
                  type="button"
                  className="sb-tool-icon"
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                </button>
              </div>
            </>
          }
          headlineSlot={
            <>
              <h1 className="sb-queue-headline">
                <span className="clip-line">
                  <span>{currentOutlet?.name},</span>
                </span>
                <span className="clip-line delay-1">
                  <span>
                    <em>~{currentOutlet?.predictedWaitMin} min wait.</em>
                  </span>
                </span>
              </h1>
              <p className="sb-queue-subtitle">{currentOutlet?.tagline}</p>
            </>
          }
          bannerSlot={
            fastestOutlet && (
              <button
                type="button"
                className="sb-beat-queue-banner"
                onClick={() => {
                  const idx = liveOutlets.findIndex((o) => o.id === fastestOutlet.id);
                  if (idx >= 0) setActiveIdx(idx);
                }}
              >
                <span className="live-dot" style={{ marginRight: 0 }} />
                <span>
                  Beat the queue: <strong>{fastestOutlet.name}</strong> is ~{fastestOutlet.predictedWaitMin} min ({fastestOutlet.crowdLevel})
                </span>
              </button>
            )
          }
        />

        {toastMsg && (
          <div
            role="status"
            style={{
              position: 'fixed',
              bottom: '72px',
              right: '18px',
              zIndex: 40,
              background: 'var(--forest)',
              color: 'var(--cream)',
              padding: '10px 16px',
              borderRadius: '999px',
              fontSize: '13px',
              fontWeight: 600,
              boxShadow: '0 8px 24px rgba(18,55,42,0.22)',
            }}
          >
            {toastMsg}
          </div>
        )}
      </div>

      <CustomiseSheet
        dish={customisingDish?.dish || null}
        outletName={customisingDish?.outlet.name || ''}
        onClose={() => setCustomisingDish(null)}
        onConfirm={(qty, unitPrice, customisation) => {
          if (!customisingDish) return;
          addItem(customisingDish.dish, customisingDish.outlet, qty, unitPrice, customisation);
          showToast(`Added ${qty}× ${customisingDish.dish.name}`);
        }}
      />

      <SearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        outlets={liveOutlets}
        manifest={manifest}
        onSelectDish={(dish, outlet) => {
          setSearchOpen(false);
          handleDishPlus(dish, outlet);
        }}
      />

      <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />

      <AssistantFab
        manifest={manifest}
        onAddDish={(dish, outlet) => {
          addItem(dish, outlet);
          showToast(`Added ${dish.name} from AI Assistant`);
        }}
      />
    </main>
  );
};
