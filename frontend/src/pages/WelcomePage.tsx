import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { Queue, QueueItem } from '../components/Queue';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { useAssetManifest } from '../utils/assets';
import { useLayoutMetrics } from '../utils/layout';
import './WelcomePage.css';

interface OutletPreview {
  id: string;
  code: string;
  name: string;
  tagline: string;
  predictedWaitMin: number;
  crowdLevel: string;
  queueLength: number;
  menu?: any[];
}

export const WelcomePage: React.FC = () => {
  const { user, login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const layout = useLayoutMetrics();
  const manifest = useAssetManifest();

  const [outlets, setOutlets] = useState<OutletPreview[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [identifier, setIdentifier] = useState('21CS042');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showStaffPanel, setShowStaffPanel] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.role === 'staff') navigate('/staff', { replace: true });
      else if (user.role === 'admin') navigate('/admin', { replace: true });
      else navigate('/home', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiFetch<{ outlets: OutletPreview[] }>('/api/outlets')
      .then((res) => setOutlets(res.outlets))
      .catch(() => {});
  }, []);

  const queueItems: QueueItem[] = useMemo(() => {
    if (!manifest || outlets.length === 0) return [];
    return outlets.map((o) => {
      const box = manifest.heroes[o.id] || { name: o.name, x: 0, y: 0, w: 512, h: 512, erasePatches: [] };
      return {
        id: o.id,
        name: o.name,
        pillText: `${o.name} · ~${o.predictedWaitMin} min`,
        announcement: `${o.name}, ${o.menu?.length ?? 8} items`,
        sheetUrl: box.sheet || manifest.heroSheet,
        crop: { x: box.x, y: box.y, w: box.w, h: box.h },
        erasePatches: box.erasePatches,
        cutoutWhiteBg: true,
        bgThreshold: 242,
      };
    });
  }, [manifest, outlets]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const logged = await login(identifier, password);
      if (logged.role === 'staff') navigate('/staff');
      else if (logged.role === 'admin') navigate('/admin');
      else navigate('/home');
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (role: 'student' | 'staff' | 'admin', outletCode?: string) => {
    setError(null);
    setBusy(true);
    try {
      const logged = await loginDemo(role, outletCode);
      if (logged.role === 'staff') navigate('/staff');
      else if (logged.role === 'admin') navigate('/admin');
      else navigate('/home');
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="welcome-shell" data-mode={layout.mode}>
      <aside className="welcome-panel" aria-label="Sign in">
        <div>
          <Logo size={30} subtitle="Campus Queue AI" />
          <p style={{ margin: '14px 0 0', fontSize: '14px', color: 'var(--forest-soft)' }}>
            Sign in with your roll number or launch the instant campus demo.
          </p>
        </div>

        <div>
          <button
            type="button"
            className="sb-btn sb-btn-accent"
            style={{ width: '100%', marginBottom: '16px' }}
            onClick={() => handleDemo('student')}
            disabled={busy}
          >
            Try the demo (Arun K · 21CS042)
          </button>

          <form className="welcome-form" onSubmit={handleLogin}>
            <div className="sb-field">
              <label htmlFor="sb-identifier">Roll number or email</label>
              <input
                id="sb-identifier"
                className="sb-input"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. 21CS042"
                autoComplete="username"
              />
            </div>

            <div className="sb-field">
              <label htmlFor="sb-password">Password</label>
              <input
                id="sb-password"
                className="sb-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>

            {error && (
              <p className="sb-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="sb-btn sb-btn-primary" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in as Student'}
            </button>
          </form>
        </div>

        <div>
          <button
            type="button"
            className="sb-btn sb-btn-ghost"
            style={{ width: '100%', fontSize: '13px', minHeight: '38px' }}
            onClick={() => setShowStaffPanel((v) => !v)}
            aria-expanded={showStaffPanel}
          >
            {showStaffPanel ? 'Hide Staff / Admin sign in' : 'Staff / Admin sign in'}
          </button>

          {showStaffPanel && (
            <div className="staff-drawer">
              <p className="demo-cred-note">
                Demo password for all accounts: <strong>demo1234</strong>
                <br />
                Admin: <code>admin@smartbite.campus</code> · Staff: <code>staff.zc</code>,{' '}
                <code>staff.ct</code>, <code>staff.ccd</code>, <code>staff.sf</code>
              </p>
              <div className="staff-drawer-grid">
                <button
                  type="button"
                  className="sb-btn sb-btn-ghost"
                  style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
                  onClick={() => handleDemo('staff', 'ZC')}
                  disabled={busy}
                >
                  Z Cafe Staff
                </button>
                <button
                  type="button"
                  className="sb-btn sb-btn-ghost"
                  style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
                  onClick={() => handleDemo('staff', 'CT')}
                  disabled={busy}
                >
                  ChatSpot Staff
                </button>
                <button
                  type="button"
                  className="sb-btn sb-btn-ghost"
                  style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
                  onClick={() => handleDemo('staff', 'CCD')}
                  disabled={busy}
                >
                  CCD Staff
                </button>
                <button
                  type="button"
                  className="sb-btn sb-btn-ghost"
                  style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
                  onClick={() => handleDemo('staff', 'SF')}
                  disabled={busy}
                >
                  Seyon Staff
                </button>
              </div>
              <button
                type="button"
                className="sb-btn sb-btn-primary"
                style={{ minHeight: '38px', fontSize: '13px' }}
                onClick={() => handleDemo('admin')}
                disabled={busy}
              >
                Enter Admin Console
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="welcome-stage-wrap" style={{ position: 'relative', minHeight: layout.mode === 'stacked' ? '340px' : '100%' }}>
        {queueItems.length > 0 ? (
          <Queue
            items={queueItems}
            activeIndex={activeIdx}
            onSelectIndex={(idx) => setActiveIdx(idx)}
            layoutMode={layout.mode === 'stacked' ? 'stacked' : 'wide'}
            reducedMotion={layout.reducedMotion}
            autoplay={true}
            studioPlateUrl={manifest?.studioPlate}
            headerSlot={
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: 'var(--forest-soft)',
                }}
              >
                <span className="live-dot" /> 4 Campus Outlets · Live AI Queue Estimates
              </span>
            }
            headlineSlot={
              <>
                <h1 className="sb-queue-headline">
                  <span className="clip-line">
                    <span>Your campus cravings,</span>
                  </span>
                  <span className="clip-line delay-1">
                    <span>
                      <em>on your time.</em>
                    </span>
                  </span>
                </h1>
                <p className="sb-queue-subtitle">Skip the queue. Order, schedule, pick up.</p>
              </>
            }
          />
        ) : (
          <section className="welcome-stage">
            <h1 className="welcome-headline">
              Your campus cravings, <em>on your time.</em>
            </h1>
          </section>
        )}
      </div>
    </main>
  );
};
