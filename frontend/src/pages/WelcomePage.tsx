import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { AccountSection, AuthUser, useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { useLayoutMetrics } from '../utils/layout';
import './WelcomePage.css';

type Mode = 'signin' | 'signup';
type MemberType = 'student' | 'college_staff';

interface OutletOption {
  id: string;
  code: string;
  name: string;
}

function Choice<T extends string>({
  label,
  className,
  value,
  options,
  onChange,
}: {
  label: string;
  className: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className={className} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const WelcomePage: React.FC = () => {
  const { user, login, signup, loginDemo } = useAuth();
  const navigate = useNavigate();
  const layout = useLayoutMetrics();

  const [section, setSection] = useState<AccountSection>('user');
  const [mode, setMode] = useState<Mode>('signin');
  const [memberType, setMemberType] = useState<MemberType>('student');
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [outletsFailed, setOutletsFailed] = useState(false);
  const [outletId, setOutletId] = useState('');
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [department, setDepartment] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoRoles, setDemoRoles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const isOutlet = section === 'outlet';
  const isSignup = mode === 'signup';
  const selectedOutlet = outlets.find((o) => o.id === outletId);

  useEffect(() => {
    if (user) {
      if (user.role === 'staff') navigate('/staff', { replace: true });
      else if (user.role === 'admin') navigate('/admin', { replace: true });
      else navigate('/home', { replace: true });
    }
  }, [user, navigate]);

  const loadOutlets = () => {
    setOutletsFailed(false);
    apiFetch<{ outlets: OutletOption[] }>('/api/outlets')
      .then((res) => setOutlets(res.outlets))
      .catch(() => setOutletsFailed(true));
  };
  useEffect(loadOutlets, []);

  useEffect(() => {
    apiFetch<{ demoRoles: string[] }>('/api/auth/options')
      .then((res) => setDemoRoles(res.demoRoles))
      .catch(() => {});
  }, []);

  const canDemoSection = demoRoles.includes(isOutlet ? 'staff' : 'student');
  const canDemoAdmin = demoRoles.includes('admin');

  // The effect above sends the person to the right page once they are signed in
  const run = async (action: () => Promise<AuthUser | null>) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if ((await action()) === null) {
        setMode('signin');
        setIdentifier(email);
        setPassword('');
        setNotice('Account created. You can sign in once the campus admin approves it.');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => {
      if (!isSignup) return login(identifier, password, section, isOutlet ? outletId : undefined);
      const base = { section, name, email, password };
      return signup(isOutlet ? { ...base, outletId } : { ...base, memberType, rollNo, department });
    });
  };

  const switchSection = (next: AccountSection) => {
    if (next === section) return;
    setSection(next);
    setIdentifier('');
    setPassword('');
    setError(null);
    setNotice(null);
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setPassword('');
    setError(null);
    setNotice(null);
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

        <section className="welcome-panel" aria-label={isSignup ? 'Sign up' : 'Sign in'}>
          <Choice<AccountSection>
            label="Account type"
            className="welcome-sections"
            value={section}
            onChange={switchSection}
            options={[
              { value: 'user', label: 'Student / Staff' },
              { value: 'outlet', label: 'Outlet' },
            ]}
          />

          <div className="welcome-card-head">
            <h2 className="welcome-card-title">
              {isSignup ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="welcome-card-sub">
              {isOutlet
                ? 'For outlet teams who receive and prepare orders.'
                : 'For students and college staff who order food.'}
            </p>
          </div>

          <Choice<Mode>
            label="Sign in or sign up"
            className="welcome-modes"
            value={mode}
            onChange={switchMode}
            options={[
              { value: 'signin', label: 'Sign in' },
              { value: 'signup', label: 'Sign up' },
            ]}
          />

          <form className="welcome-form" onSubmit={handleSubmit}>
            {isOutlet && (
              <div className="sb-field">
                <label htmlFor="sb-outlet">Outlet name</label>
                <select
                  id="sb-outlet"
                  className="sb-input"
                  value={outletId}
                  onChange={(e) => setOutletId(e.target.value)}
                  required
                >
                  <option value="">Choose your outlet</option>
                  {outlets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                {outletsFailed && (
                  <p className="welcome-hint">
                    Could not load the outlets.{' '}
                    <button type="button" className="welcome-text-btn" onClick={loadOutlets}>
                      Try again
                    </button>
                  </p>
                )}
              </div>
            )}

            {isSignup && !isOutlet && (
              <fieldset className="welcome-radios">
                <legend>I am a</legend>
                {(
                  [
                    ['student', 'Student'],
                    ['college_staff', 'College staff'],
                  ] as Array<[MemberType, string]>
                ).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="memberType"
                      value={value}
                      checked={memberType === value}
                      onChange={() => setMemberType(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}

            {isSignup ? (
              <>
                <div className="sb-field">
                  <label htmlFor="sb-name">Full name</label>
                  <input
                    id="sb-name"
                    className="sb-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    minLength={2}
                    maxLength={60}
                    required
                  />
                </div>
                {!isOutlet && (
                  <div className="welcome-pair">
                    <div className="sb-field">
                      <label htmlFor="sb-roll">
                        {memberType === 'student' ? 'Roll number' : 'Staff ID'}
                      </label>
                      <input
                        id="sb-roll"
                        className="sb-input"
                        value={rollNo}
                        onChange={(e) => setRollNo(e.target.value)}
                        placeholder={memberType === 'student' ? 'e.g. 21CS042' : 'e.g. EMP1042'}
                        autoComplete="off"
                        minLength={3}
                        maxLength={20}
                        required
                      />
                    </div>
                    <div className="sb-field">
                      <label htmlFor="sb-dept">Department</label>
                      <input
                        id="sb-dept"
                        className="sb-input"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Optional"
                        maxLength={60}
                      />
                    </div>
                  </div>
                )}
                <div className="sb-field">
                  <label htmlFor="sb-email">Email</label>
                  <input
                    id="sb-email"
                    className="sb-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    maxLength={120}
                    required
                  />
                </div>
              </>
            ) : (
              <div className="sb-field">
                <label htmlFor="sb-identifier">
                  {isOutlet ? 'Email' : 'Roll number, staff ID or email'}
                </label>
                <input
                  id="sb-identifier"
                  className="sb-input"
                  type="text"
                  inputMode={isOutlet ? 'email' : undefined}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                />
              </div>
            )}

            <div className="sb-field">
              <label htmlFor="sb-password">Password</label>
              <div className="welcome-password">
                <input
                  id="sb-password"
                  className="sb-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  minLength={isSignup ? 8 : undefined}
                  aria-describedby={isSignup ? 'sb-password-hint' : undefined}
                  required
                />
                <button
                  type="button"
                  className="welcome-text-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {isSignup && (
                <p className="welcome-hint" id="sb-password-hint">
                  At least 8 characters
                </p>
              )}
            </div>

            {notice && (
              <p className="welcome-notice" role="status">
                {notice}
              </p>
            )}

            {error && (
              <p className="sb-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="sb-btn sb-btn-primary" disabled={busy}>
              {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          {!isSignup && (canDemoSection || canDemoAdmin) && (
            <>
              <div className="welcome-divider">or try the demo</div>
              <div className="welcome-demos">
                {canDemoSection && (
                  <button
                    type="button"
                    className="sb-btn sb-btn-ghost"
                    onClick={() =>
                      run(() =>
                        isOutlet ? loginDemo('staff', selectedOutlet?.code) : loginDemo('student')
                      )
                    }
                    disabled={busy || (isOutlet && !selectedOutlet)}
                  >
                    {isOutlet
                      ? selectedOutlet
                        ? `${selectedOutlet.name} demo`
                        : 'Choose an outlet first'
                      : 'Student demo'}
                  </button>
                )}
                {canDemoAdmin && (
                  <button
                    type="button"
                    className="sb-btn sb-btn-ghost"
                    onClick={() => run(() => loginDemo('admin'))}
                    disabled={busy}
                  >
                    Admin demo
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
};
