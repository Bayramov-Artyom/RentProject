import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { currentUser, logout } from '../../lib/auth';
import { userMemberships, userNotifications } from '../../lib/db';
import { isSiteAdmin } from '../../lib/permissions';
import { useTheme } from '../../hooks/useTheme';
import { Building2, Menu, X, LogOut, Bell, Moon, Sun, Shield } from 'lucide-react';

export function Header() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const { isDark, toggle } = useTheme();
  const user = currentUser();
  const navigate = useNavigate();
  const isOrgMember = user ? userMemberships(user.id).length > 0 : false;
  const unreadCount = user ? userNotifications(user.id).filter(n => !n.readAt).length : 0;

  React.useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = () => {
    void logout().finally(() => {
      navigate('/');
      window.location.reload();
    });
  };

  return (
    <header className={`sticky top-0 z-40 transition-all duration-500 ${scrolled ? 'glass shadow-lg shadow-black/5' : 'bg-white/80 dark:bg-[#101A17]/90 backdrop-blur-md border-b border-[var(--border-soft)]/50'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[72px]">
          <div className="flex items-center gap-10">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="relative">
                <div className="w-9 h-9 rounded-lg bg-[var(--hero-bg)] flex items-center justify-center transition-colors duration-200">
                  <Building2 className="w-5 h-5 text-[var(--accent-solid)]" />
                </div>
              </div>
              <span className="text-lg font-bold text-[#0f1729] leading-none tracking-tight">RentSlot</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1">
              <Link to="/" className="relative px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors group">
                Каталог
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-[var(--accent-solid)] group-hover:w-4 transition-all duration-300 rounded-full" />
              </Link>
              {user && (
                <Link to="/dashboard" className="relative px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors group">
                  Мои брони
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-[var(--accent-solid)] group-hover:w-4 transition-all duration-300 rounded-full" />
                </Link>
              )}
              {isOrgMember && (
                <Link to="/org" className="relative px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors group">
                  Организация
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-[var(--accent-solid)] group-hover:w-4 transition-all duration-300 rounded-full" />
                </Link>
              )}
              {isSiteAdmin(user) && (
                <Link to="/admin" className="relative px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors group inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[var(--accent-solid)]" /> Админ
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-[var(--accent-solid)] group-hover:w-4 transition-all duration-300 rounded-full" />
                </Link>
              )}
              <Link to="/about" className="relative px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors group">
                О нас
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-[var(--accent-solid)] group-hover:w-4 transition-all duration-300 rounded-full" />
              </Link>
            </nav>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={toggle}
              className="p-2 rounded-lg text-[#64748b] hover:text-[#0f1729] hover:bg-[#f4f1ea] transition-colors"
              title={isDark ? 'Светлая тема' : 'Ночной режим'}
              aria-label={isDark ? 'Включить светлую тему' : 'Включить ночной режим'}
            >
              {isDark ? <Sun className="w-5 h-5 text-[var(--accent-solid)]" /> : <Moon className="w-5 h-5" />}
            </button>
            {user ? (
              <div className="flex items-center gap-3">
                <Link to="/dashboard" className="relative p-2 rounded-lg text-[#64748b] hover:text-[#0f1729] hover:bg-[#f4f1ea] transition-colors" title="Уведомления">
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </Link>
                <Link to="/dashboard" className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg hover:bg-[#f4f1ea] transition-colors group">
                  <div className="w-8 h-8 rounded-lg bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)] flex items-center justify-center text-xs font-bold">
                    {user.name.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-[#1e293b] group-hover:text-[#0f1729]">{user.name.split(' ')[0]}</span>
                </Link>
                <button onClick={handleLogout} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-[#64748b] hover:text-red-600 hover:bg-red-50 transition-all">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f1729] transition-colors">Войти</Link>
                <Link to="/register" className="btn-gold px-5 py-2 rounded-lg text-sm">Регистрация</Link>
              </div>
            )}
          </div>
          <div className="flex md:hidden items-center gap-1">
            <button
              type="button"
              onClick={toggle}
              className="p-2 rounded-lg text-[#64748b] hover:bg-[#f4f1ea] transition-colors"
              title={isDark ? 'Светлая тема' : 'Ночной режим'}
              aria-label={isDark ? 'Включить светлую тему' : 'Включить ночной режим'}
            >
              {isDark ? <Sun className="w-5 h-5 text-[var(--accent-solid)]" /> : <Moon className="w-5 h-5" />}
            </button>
            <button className="p-2 rounded-lg hover:bg-[#f4f1ea] transition-colors" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border-soft)] bg-[var(--surface)] animate-fade-in-down">
          <div className="px-4 py-4 space-y-1">
            <Link to="/" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e293b] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>Каталог</Link>
            {user && <Link to="/dashboard" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e293b] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>Мои брони</Link>}
            {isOrgMember && <Link to="/org" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e293b] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>Организация</Link>}
            {isSiteAdmin(user) && <Link to="/admin" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e293b] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>Админ площадки</Link>}
            <Link to="/about" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e293b] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>О нас</Link>
            <div className="pt-2 border-t border-[#f4f1ea]">
              {user ? (
                <>
                  <div className="px-4 py-2 text-xs text-[#64748b]">{user.email}</div>
                  <button onClick={() => { handleLogout(); setMobileOpen(false); }} className="block w-full text-left px-4 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50">Выйти</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[#1e3a5f] hover:bg-[#f4f1ea]" onClick={() => setMobileOpen(false)}>Войти</Link>
                  <Link to="/register" className="block px-4 py-2.5 rounded-lg text-sm font-medium text-[var(--link)] hover:bg-amber-50" onClick={() => setMobileOpen(false)}>Регистрация</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-[var(--hero-bg)] text-[var(--banner-fg)] mt-auto relative overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent-solid)] flex items-center justify-center">
              <Building2 className="w-5 h-5 text-[var(--btn-fg)]" />
            </div>
            <div className="font-bold text-lg">RentSlot</div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 text-sm text-white/50">
            <p>RentSlot — пространство для бизнеса, когда оно нужно.</p>
            <Link to="/about" className="text-[var(--accent-solid)] hover:opacity-80 transition-opacity">О нас</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
