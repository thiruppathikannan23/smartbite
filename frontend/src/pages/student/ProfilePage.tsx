import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Logo } from '../../components/Logo';
import { MenuItemDTO } from '../../components/MenuPanel';
import { Queue, QueueItem } from '../../components/Queue';
import { CartSheet } from '../../components/sheets/CartSheet';
import { SearchSheet } from '../../components/sheets/SearchSheet';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { apiFetch } from '../../utils/api';
import { useAssetManifest } from '../../utils/assets';
import { useLayoutMetrics } from '../../utils/layout';
import '../../styles/twoPane.css';
import '../../components/MenuPanel.css';

interface UsualDish extends MenuItemDTO {
  outletName: string;
  outletCode: string;
  orderCount: number;
}

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, logout } = useAuth();
  const { totalCount, addItem } = useCart();
  const layout = useLayoutMetrics();
  const manifest = useAssetManifest();

  const [usuals, setUsuals] = useState<UsualDish[]>([]);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalOrders: 0, totalSpent: 0, minutesSaved: 0, favouriteOutlet: 'Seyon Foods' });
  const [activeIdx, setActiveIdx] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Edit form fields
  const [phone, setPhone] = useState(user?.phone || '');
  const [diet, setDiet] = useState<'veg' | 'egg' | 'non-veg'>(user?.prefs?.diet || 'veg');
  const [spiceLevel, setSpiceLevel] = useState<'mild' | 'medium' | 'hot'>(user?.prefs?.spiceLevel || 'medium');
  const [dailyBudget, setDailyBudget] = useState(String(user?.prefs?.dailyBudget || 150));
  const [usualBreak, setUsualBreak] = useState(user?.prefs?.usualBreak || '12:30 Lunch');

  useEffect(() => {
    Promise.all([
      apiFetch<{ usuals: UsualDish[] }>('/api/outlets/student/usuals'),
      apiFetch<{ totalOrders: number; totalSpent: number; minutesSaved: number; favouriteOutlet: string }>(
        '/api/outlets/student/stats'
      ),
      apiFetch<{ outlets: any[] }>('/api/outlets'),
    ])
      .then(([uRes, sRes, oRes]) => {
        setUsuals(uRes.usuals);
        setStats(sRes);
        setOutlets(oRes.outlets);
      })
      .catch(() => {});
  }, []);

  const queueItems: QueueItem[] = useMemo(() => {
    if (!manifest || usuals.length === 0) return [];
    return usuals.slice(0, 4).map((u) => {
      const box = manifest.packshots[u.packshotKey] || {
        name: u.name,
        sheet: '/assets/packshots-sf.png',
        x: 16,
        y: 32,
        w: 308,
        h: 312,
      };
      return {
        id: u.id,
        name: u.name,
        pillText: `${u.name} · ordered ${u.orderCount}×`,
        announcement: `${u.name}, ordered ${u.orderCount} times`,
        sheetUrl: box.sheet || '/assets/packshots-sf.png',
        crop: { x: box.x, y: box.y, w: box.w, h: box.h },
        cutoutWhiteBg: true,
      };
    });
  }, [manifest, usuals]);

  const firstName = user?.name?.split(' ')[0] || 'Student';
  const initials = (user?.name || 'AK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleOneTapReorder = (item: QueueItem) => {
    const match = usuals.find((u) => u.id === item.id);
    if (!match) return;
    addItem(match, { id: match.outletId, name: match.outletName, code: match.outletCode });
    setCartOpen(true);
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      phone,
      prefs: {
        diet,
        spiceLevel,
        dailyBudget: Number(dailyBudget) || 150,
        usualBreak,
      },
    });
    setEditOpen(false);
  };

  const isStacked = layout.mode === 'stacked';

  return (
    <main className="sb-two-pane" data-mode={layout.mode}>
      {/* Panel: "Your details" in exact TARROW MenuPanel anatomy */}
      <div className="sb-pane-panel">
        <aside className="sb-menu-panel" data-mode={layout.mode} aria-label="Your details">
          <div className="sb-menu-header">
            <div className="sb-menu-title-row">
              <h2 className="sb-menu-title">Your details</h2>
              <span className="sb-menu-count">{user?.memberType === 'college_staff' ? 'STAFF ID' : 'ROLL'} {user?.rollNo || '—'}</span>
            </div>
          </div>

          <div className="sb-menu-scroll-wrap">
            <div className="sb-menu-scroller">
              <div className="sb-menu-list">
                {/* Identity tile */}
                <article className="sb-dish-card">
                  <div
                    className="sb-packshot-box"
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      fontFamily: 'var(--font-serif)',
                      fontSize: isStacked ? '26px' : '46px',
                      color: 'var(--forest)',
                      height: isStacked ? '68px' : '112px',
                    }}
                  >
                    {initials}
                    {!isStacked && (
                      <button
                        type="button"
                        className="sb-plus-btn sb-plus-overlay"
                        aria-label="Edit identity and preferences"
                        onClick={() => setEditOpen(true)}
                      >
                        ✎
                      </button>
                    )}
                  </div>
                  <div className="sb-dish-body">
                    <span className="sb-dish-name">{user?.name}</span>
                    <p className="sb-dish-desc">
                      {[user?.department, user?.memberType === 'college_staff' ? 'College staff' : user?.year || 'Student']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <div className="sb-dish-meta">
                      <span className="sb-ready-chip">{user?.email}</span>
                    </div>
                  </div>
                  {isStacked && (
                    <button
                      type="button"
                      className="sb-plus-btn"
                      aria-label="Edit identity and preferences"
                      onClick={() => setEditOpen(true)}
                    >
                      ✎
                    </button>
                  )}
                </article>

                {/* Food Preferences tile */}
                <article className="sb-dish-card">
                  <div
                    className="sb-packshot-box"
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: isStacked ? '12px' : '16px',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      height: isStacked ? '68px' : '112px',
                    }}
                  >
                    {user?.prefs?.diet || 'veg'}
                    {!isStacked && (
                      <button
                        type="button"
                        className="sb-plus-btn sb-plus-overlay"
                        aria-label="Edit food preferences"
                        onClick={() => setEditOpen(true)}
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="sb-dish-body">
                    <span className="sb-dish-name">Food preferences</span>
                    <p className="sb-dish-desc">
                      Spice: {user?.prefs?.spiceLevel || 'medium'} · Break: {user?.prefs?.usualBreak || '12:30 Lunch'}
                    </p>
                    <div className="sb-dish-meta">
                      <span className="sb-dish-price">Budget ₹{user?.prefs?.dailyBudget || 150}</span>
                      <span className="sb-ready-chip">Allergies: {user?.prefs?.allergies || 'None'}</span>
                    </div>
                  </div>
                  {isStacked && (
                    <button
                      type="button"
                      className="sb-plus-btn"
                      aria-label="Edit food preferences"
                      onClick={() => setEditOpen(true)}
                    >
                      +
                    </button>
                  )}
                </article>

                {/* AI Stats tile */}
                <article className="sb-dish-card">
                  <div
                    className="sb-packshot-box"
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      background: 'var(--forest)',
                      color: 'var(--cream)',
                      fontFamily: 'var(--font-serif)',
                      fontSize: isStacked ? '24px' : '44px',
                      height: isStacked ? '68px' : '112px',
                    }}
                  >
                    {stats.minutesSaved}m
                    {!isStacked && (
                      <Link
                        to="/orders"
                        className="sb-plus-btn sb-plus-overlay"
                        style={{ textDecoration: 'none', fontSize: '16px' }}
                        aria-label="View order history"
                      >
                        →
                      </Link>
                    )}
                  </div>
                  <div className="sb-dish-body">
                    <span className="sb-dish-name">Minutes saved by AI</span>
                    <p className="sb-dish-desc">
                      {stats.totalOrders > 0
                        ? `${stats.totalOrders} orders · Favourite: ${stats.favouriteOutlet}`
                        : 'No orders yet'}
                    </p>
                    <div className="sb-dish-meta">
                      <span className="sb-ready-chip">vs. average counter queue</span>
                    </div>
                  </div>
                  {isStacked && (
                    <Link
                      to="/orders"
                      className="sb-plus-btn"
                      style={{ textDecoration: 'none', fontSize: '16px' }}
                      aria-label="View order history"
                    >
                      →
                    </Link>
                  )}
                </article>

                {/* Notifications & Default Pickup */}
                <article className="sb-dish-card">
                  <div
                    className="sb-packshot-box"
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: isStacked ? '12px' : '16px',
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      height: isStacked ? '68px' : '112px',
                    }}
                  >
                    LIVE
                    {!isStacked && (
                      <button
                        type="button"
                        className="sb-plus-btn sb-plus-overlay"
                        aria-label="Edit notifications"
                        onClick={() => setEditOpen(true)}
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="sb-dish-body">
                    <span className="sb-dish-name">Alerts & default pickup</span>
                    <p className="sb-dish-desc">
                      Ready notifications On · {user?.prefs?.defaultPickup || 'Pickup now'}
                    </p>
                    <div className="sb-dish-meta">
                      <span className="sb-ready-chip">{user?.phone || 'No phone added'}</span>
                    </div>
                  </div>
                  {isStacked && (
                    <button
                      type="button"
                      className="sb-plus-btn"
                      aria-label="Edit notifications"
                      onClick={() => setEditOpen(true)}
                    >
                      +
                    </button>
                  )}
                </article>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Stage: "Hi, Arun" + Queue of Usuals */}
      <div className="sb-pane-stage">
        {queueItems.length > 0 ? (
          <Queue
            items={queueItems}
            activeIndex={activeIdx}
            onSelectIndex={(idx) => setActiveIdx(idx)}
            onFrontAction={handleOneTapReorder}
            layoutMode={layout.mode}
            reducedMotion={layout.reducedMotion}
            autoplay={false}
            studioPlateUrl={manifest?.studioPlate}
            headerSlot={
              <>
                <Logo size={24} />
                <div className="sb-stage-tools">
                  <Link to="/home" className="sb-tool-link">
                    Menu
                  </Link>
                  <Link to="/orders" className="sb-tool-link">
                    Orders
                  </Link>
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
                  <button
                    type="button"
                    className="sb-bag-pill"
                    onClick={() => setCartOpen(true)}
                    aria-label={`Shopping bag with ${totalCount} items`}
                  >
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
                    <span>
                      Hi, <em>{firstName}</em>
                    </span>
                  </span>
                </h1>
                <p className="sb-queue-subtitle">
                  Your usuals — tap the front dish for one-tap reorder.
                </p>
              </>
            }
          />
        ) : (
          <div style={{ padding: '28px' }}>
            <Link to="/home" className="sb-icon-pill">
              Back to Home
            </Link>
            <h1 className="sb-queue-headline" style={{ marginTop: '18px' }}>
              Hi, <em>{firstName}</em>
            </h1>
          </div>
        )}
      </div>

      <SearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        outlets={outlets}
        manifest={manifest}
        onSelectDish={(dish, outlet) => {
          addItem(dish, outlet);
          setSearchOpen(false);
          setCartOpen(true);
        }}
      />

      <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />

      <BottomSheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile">
        <form onSubmit={handleSavePrefs} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="sb-field">
            <label htmlFor="prof-phone">Phone</label>
            <input id="prof-phone" className="sb-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="sb-field">
            <label htmlFor="prof-diet">Dietary preference</label>
            <select
              id="prof-diet"
              className="sb-input"
              value={diet}
              onChange={(e) => setDiet(e.target.value as any)}
            >
              <option value="veg">Veg</option>
              <option value="egg">Eggitarian</option>
              <option value="non-veg">Non-veg</option>
            </select>
          </div>
          <div className="sb-field">
            <label htmlFor="prof-spice">Spice level</label>
            <select
              id="prof-spice"
              className="sb-input"
              value={spiceLevel}
              onChange={(e) => setSpiceLevel(e.target.value as any)}
            >
              <option value="mild">Mild</option>
              <option value="medium">Medium</option>
              <option value="hot">Hot</option>
            </select>
          </div>
          <div className="sb-field">
            <label htmlFor="prof-budget">Daily budget (₹)</label>
            <input
              id="prof-budget"
              className="sb-input"
              type="number"
              value={dailyBudget}
              onChange={(e) => setDailyBudget(e.target.value)}
            />
          </div>
          <div className="sb-field">
            <label htmlFor="prof-break">Usual campus break</label>
            <input
              id="prof-break"
              className="sb-input"
              value={usualBreak}
              onChange={(e) => setUsualBreak(e.target.value)}
            />
          </div>
          <button type="submit" className="sb-btn sb-btn-primary">
            Save changes
          </button>
        </form>
      </BottomSheet>
    </main>
  );
};
