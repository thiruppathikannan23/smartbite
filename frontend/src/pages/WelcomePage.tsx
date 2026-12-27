import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useLayoutMetrics } from '../utils/layout';
import './WelcomePage.css';

export const WelcomePage: React.FC = () => {
  const { user, login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const layout = useLayoutMetrics();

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
      <div className="welcome-bg-plate" aria-hidden="true" />
      <div className="welcome-bg-wash" aria-hidden="true" />

      <div className="welcome-entry-layout">
        <section className="welcome-intro" aria-label="SmartBite introduction">
          <Logo size={32} subtitle="Campus Queue AI" />

          <h1 className="welcome-headline">
            <span className="clip-line">
              <span>Your campus cravings,</span>
            </span>
            <span className="clip-line delay-1">
              <span>
                <em>on your time.</em>
              </span>
            </span>
          </h1>

          <p className="welcome-subtitle">
            Skip the queue. Order, schedule pickup, and track your digital token live.
          </p>

          <div className="welcome-rhythm-note">
            <span className="live-dot" />
            <span>Open 7:30 AM – 6:30 PM · Break &amp; lunch slot allotment</span>
          </div>
        </section>

        <section className="welcome-panel" aria-label="Sign in">
          <div className="welcome-card-head">
            <h2 className="welcome-card-title">Sign in</h2>
            <p className="welcome-card-sub">
              Use your college roll number or launch the instant campus demo.
            </p>
          </div>

          <button
            type="button"
            className="sb-btn sb-btn-accent"
            style={{ width: '100%' }}
            onClick={() => handleDemo('student')}
            disabled={busy}
          >
            Try the demo (Arun K · 21CS042)
          </button>

          <div className="welcome-divider">or sign in manually</div>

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

          <div>
            <button
              type="button"
              className="sb-btn sb-btn-ghost"
              style={{ width: '100%', fontSize: '13px', minHeight: '40px' }}
              onClick={() => setShowStaffPanel((v) => !v)}
              aria-expanded={showStaffPanel}
            >
              {showStaffPanel ? 'Hide Staff / Admin sign in' : 'Staff / Admin sign in'}
            </button>

            {showStaffPanel && (
              <div className="staff-drawer">
                <p className="demo-cred-note">
                  Demo password: <strong>demo1234</strong>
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
        </section>
      </div>
    </main>
  );
};
