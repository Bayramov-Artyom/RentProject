import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Header, Footer } from './components/layout';
import { loadState, startBackgroundSync, subscribe } from './lib/db';
import { isAuthenticated } from './lib/auth';

// Pages
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RoomDetailPage from './pages/RoomDetailPage';
import DashboardPage from './pages/DashboardPage';
import OrgLayout, { OrgDashboard } from './pages/org/OrgLayout';
import OrgRoomsPage from './pages/org/OrgRoomsPage';
import OrgBookingsPage from './pages/org/OrgBookingsPage';
import OrgEmployeesPage from './pages/org/OrgEmployeesPage';
import OrgSettingsPage from './pages/org/OrgSettingsPage';
import OrgBookingDetailPage from './pages/org/OrgBookingDetailPage';
import CreateOrgPage from './pages/org/CreateOrgPage';
import AdminPage from './pages/AdminPage';
import BookingDetailPage from './pages/BookingDetailPage';
import AboutPage from './pages/AboutPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [, setVersion] = useState(0);

  useEffect(() => subscribe(() => setVersion((version) => version + 1)), []);

  useEffect(() => {
    let alive = true;
    loadState()
      .then(() => { if (alive) setReady(true); })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Не удалось загрузить данные');
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onFocus = () => {
      void loadState()
        .then(() => { setReady(true); setError(''); })
        .catch(() => undefined);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    return startBackgroundSync(3000);
  }, [ready]);

  if (error && !ready) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 bg-[var(--page-bg)] text-[var(--page-fg)]">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-bold mb-2">Сервер недоступен</h1>
          <p className="text-sm opacity-80 mb-4">{error}</p>
          <button
            type="button"
            className="btn-gold px-5 py-2 rounded-lg text-sm"
            onClick={() => {
              setError('');
              void loadState()
                .then(() => setReady(true))
                .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Не удалось загрузить данные'));
            }}
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--page-bg)] text-[var(--page-fg)]">
        Загрузка…
      </div>
    );
  }

  return (
    <HashRouter>
      <div className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--page-fg)] transition-colors duration-300">
        <ScrollToTop />
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/rooms/:slug" element={<RoomDetailPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/bookings/:id" element={<ProtectedRoute><BookingDetailPage /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
            <Route path="/org/new" element={<ProtectedRoute><CreateOrgPage /></ProtectedRoute>} />
            <Route path="/org" element={<ProtectedRoute><OrgLayout><OrgDashboard /></OrgLayout></ProtectedRoute>} />
            <Route path="/org/rooms" element={<ProtectedRoute><OrgLayout><OrgRoomsPage /></OrgLayout></ProtectedRoute>} />
            <Route path="/org/bookings" element={<ProtectedRoute><OrgLayout><OrgBookingsPage /></OrgLayout></ProtectedRoute>} />
            <Route path="/org/bookings/:id" element={<ProtectedRoute><OrgLayout><OrgBookingDetailPage /></OrgLayout></ProtectedRoute>} />
            <Route path="/org/employees" element={<ProtectedRoute><OrgLayout><OrgEmployeesPage /></OrgLayout></ProtectedRoute>} />
            <Route path="/org/settings" element={<ProtectedRoute><OrgLayout><OrgSettingsPage /></OrgLayout></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </HashRouter>
  );
}

export default App;
