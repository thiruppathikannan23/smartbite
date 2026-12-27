import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { StreamProvider, useStream } from './context/StreamContext';
import { WelcomePage } from './pages/WelcomePage';
import { HomePage } from './pages/student/HomePage';
import { ProfilePage } from './pages/student/ProfilePage';
import { OrdersPage } from './pages/student/OrdersPage';
import { TrackOrderPage } from './pages/student/TrackOrderPage';

const StaffDashboard = lazy(() =>
  import('./pages/staff/StaffDashboard').then((m) => ({ default: m.StaffDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const ReadyBannerToast: React.FC = () => {
  const { readyToast, dismissReadyToast } = useStream();
  if (!readyToast) return null;
  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        top: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 90,
        background: 'var(--status-ready)',
        color: '#fff',
        padding: '12px 18px',
        borderRadius: '999px',
        boxShadow: '0 10px 30px rgba(18, 55, 42,0.28)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        fontSize: '13px',
        fontWeight: 700,
      }}
    >
      <span>
        {readyToast.token} is ready at {readyToast.outletName}!
      </span>
      <Link
        to={`/track/${readyToast.orderId}`}
        onClick={dismissReadyToast}
        style={{ color: '#fff', textDecoration: 'underline' }}
      >
        Show token
      </Link>
      <button
        type="button"
        onClick={dismissReadyToast}
        aria-label="Dismiss notification"
        style={{
          background: 'rgba(255,255,255,0.2)',
          border: 'none',
          color: '#fff',
          borderRadius: '50%',
          width: '24px',
          height: '24px',
        }}
      >
        ×
      </button>
    </div>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({
  children,
  roles,
}) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <span>Loading SmartBite…</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'staff' ? '/staff' : user.role === 'admin' ? '/admin' : '/home'}
        replace
      />
    );
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  // 2500ms motion failsafe ensuring headline text never remains hidden
  useEffect(() => {
    const timer = window.setTimeout(() => {
      document.documentElement.classList.add('sb-motion-settled');
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AuthProvider>
      <CartProvider>
        <StreamProvider>
          <BrowserRouter>
            <ReadyBannerToast />
            <Suspense
              fallback={
                <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
                  <span>Loading SmartBite…</span>
                </div>
              }
            >
              <Routes>
              <Route path="/" element={<WelcomePage />} />
              <Route
                path="/home"
                element={
                  <ProtectedRoute roles={['student', 'admin']}>
                    <HomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute roles={['student', 'admin']}>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute roles={['student', 'admin']}>
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/track/:id"
                element={
                  <ProtectedRoute roles={['student', 'admin']}>
                    <TrackOrderPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute roles={['staff', 'admin']}>
                    <StaffDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </StreamProvider>
      </CartProvider>
    </AuthProvider>
  );
};

export default App;
