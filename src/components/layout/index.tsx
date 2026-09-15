import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUser, logout } from '../../lib/auth';
import { getMembersByUser, getOrgById } from '../../lib/db';
import { Building2, Menu, X, User, LogOut } from 'lucide-react';

export function Header() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const user = getCurrentUser();
  const navigate = useNavigate();
  const members = user ? getMembersByUser(user.id) : [];
  const org = members.length > 0 ? getOrgById(members[0].organizationId) : null;

  const handleLogout = () => {
    logout();
    navigate('/');
    window.location.reload();
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <Building2 className="w-7 h-7 text-indigo-600" />
              <span className="text-xl font-bold text-gray-900">АрендаПро</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              <Link to="/" className="text-sm font-medium text-gray-600 hover:text-indigo-600">Каталог</Link>
              {user && <Link to="/dashboard" className="text-sm font-medium text-gray-600 hover:text-indigo-600">Мои брони</Link>}
              {org && <Link to="/org" className="text-sm font-medium text-gray-600 hover:text-indigo-600">Кабинет организации</Link>}
            </nav>
          </div>
          <div className="hidden md:flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                <Link to="/dashboard" className="flex items-center gap-2 text-sm text-gray-700 hover:text-indigo-600">
                  <User className="w-4 h-4" />
                  {user.name}
                </Link>
                <button onClick={handleLogout} className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-600">
                  <LogOut className="w-4 h-4" />
                  Выйти
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-indigo-600">Войти</Link>
                <Link to="/register" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">Регистрация</Link>
              </div>
            )}
          </div>
          <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>
      {mobileOpen && (
        <div className="md:hidden border-t bg-white px-4 py-3 space-y-2">
          <Link to="/" className="block py-2 text-sm text-gray-700" onClick={() => setMobileOpen(false)}>Каталог</Link>
          {user && <Link to="/dashboard" className="block py-2 text-sm text-gray-700" onClick={() => setMobileOpen(false)}>Мои брони</Link>}
          {org && <Link to="/org" className="block py-2 text-sm text-gray-700" onClick={() => setMobileOpen(false)}>Кабинет организации</Link>}
          {user ? (
            <>
              <div className="py-2 text-sm text-gray-500">{user.name}</div>
              <button onClick={() => { handleLogout(); setMobileOpen(false); }} className="block py-2 text-sm text-red-600">Выйти</button>
            </>
          ) : (
            <>
              <Link to="/login" className="block py-2 text-sm text-indigo-600" onClick={() => setMobileOpen(false)}>Войти</Link>
              <Link to="/register" className="block py-2 text-sm text-indigo-600" onClick={() => setMobileOpen(false)}>Регистрация</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-600" />
            <span className="font-semibold text-gray-900">АрендаПро</span>
          </div>
          <p className="text-sm text-gray-500">© 2024 АрендаПро. Сервис аренды помещений для бизнеса.</p>
        </div>
      </div>
    </footer>
  );
}
