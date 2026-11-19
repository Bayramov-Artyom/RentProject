import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Header, Footer } from './components/layout';
import { seedDatabase, isInitialized } from './lib/db';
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

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function App() {
  useEffect(() => {
    if (!isInitialized()) {
      seedDatabase();
    }
  }, []);

  return (
    <HashRouter>
      <div className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--page-fg)] transition-colors duration-300">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/rooms/:slug" element={<RoomDetailPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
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
