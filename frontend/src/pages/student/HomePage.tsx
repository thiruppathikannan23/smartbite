import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HeaderMenu } from '../../components/HeaderMenu';
import { OutletCards } from '../../components/OutletCards';
import { MenuItemDTO, MenuPanel } from '../../components/MenuPanel';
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  };

  const handleDishPlus = (
    dish: MenuItemDTO,
    targetOutlet: { id: string; name: string; code: string }
  ) => {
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

  const searchButton = (
    <button type="button" className="ks-box" onClick={() => setSearchOpen(true)} aria-label="Search menus">
      Search
    </button>
  );
  const bagButton = (
    <button
      type="button"
      className="ks-box ks-box-fill"
      onClick={() => setCartOpen(true)}
      aria-label={`Shopping bag with ${totalCount} items`}
    >
      Bag {totalCount}
    </button>
  );

  return (
    <>
      <OutletCards
        outlets={liveOutlets}
        reducedMotion={layout.reducedMotion}
        tools={
          <>
            {searchButton}
            {bagButton}
            <HeaderMenu userName={user?.name?.split(' ')[0]} onSignOut={logout} />
          </>
        }
        detailTools={
          <>
            {searchButton}
            {bagButton}
          </>
        }
        renderMenu={(outlet) => (
          <MenuPanel
            outletId={outlet.id}
            outletName={outlet.name}
            predictedWaitMin={outlet.predictedWaitMin}
            items={outlet.menu}
            manifest={manifest}
            layoutMode="stacked"
            onAddDish={(dish) =>
              handleDishPlus(dish, { id: outlet.id, name: outlet.name, code: outlet.code })
            }
          />
        )}
      />

      {toastMsg && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '72px',
            right: '18px',
            zIndex: 56,
            background: 'var(--forest)',
            color: 'var(--cream)',
            padding: '10px 16px',
            borderRadius: 0,
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(18, 55, 42,0.22)',
          }}
        >
          {toastMsg}
        </div>
      )}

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
    </>
  );
};
