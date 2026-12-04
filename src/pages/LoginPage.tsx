import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, verifyTotpLogin } from '../lib/auth';
import { Input, Button } from '../components/ui';
import { Building2, ArrowRight } from 'lucide-react';

const SHOW_DEMO = import.meta.env.DEV;

const DEMO_ACCOUNTS = SHOW_DEMO ? [
  { email: 'user@example.com', password: 'user123', name: 'Алексей', role: 'Пользователь', color: 'bg-sky-600' },
  { email: 'owner@example.com', password: 'owner123', name: 'Иван', role: 'Владелец', color: 'bg-amber-600' },
  { email: 'admin@example.com', password: 'admin123', name: 'Мария', role: 'Админ орг.', color: 'bg-violet-600' },
  { email: 'employee@example.com', password: 'employee123', name: 'Пётр', role: 'Сотрудник', color: 'bg-emerald-600' },
  { email: 'siteadmin@example.com', password: 'SiteAdmin123!', name: 'Сайт', role: 'Админ площадки', color: 'bg-rose-600' },
] : [];

export default function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [totpCode, setTotpCode] = React.useState('');
  const [challengeToken, setChallengeToken] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const navigate = useNavigate();

  const finishLogin = (toAdmin?: boolean) => {
    navigate(toAdmin ? '/admin' : '/dashboard');
    window.location.reload();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (challengeToken) {
      void verifyTotpLogin(challengeToken, totpCode).then((result) => {
        if (result.success) {
          finishLogin(result.user?.role === 'GLOBAL_ADMIN');
          return;
        }
        setError(result.error || 'Ошибка проверки кода');
        setLoading(false);
      });
      return;
    }

    void login(email, password).then((result) => {
      if (result.requiresTotp && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setTotpCode('');
        setLoading(false);
        return;
      }
      if (result.success) {
        finishLogin(result.user?.role === 'GLOBAL_ADMIN');
        return;
      }
      setError(result.error || 'Ошибка входа');
      setLoading(false);
    });
  };

  const handleDemoLogin = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setChallengeToken('');
    setTotpCode('');
    setError('');
    setLoading(true);
    void login(demoEmail, demoPassword).then((result) => {
      if (result.requiresTotp && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setLoading(false);
        return;
      }
      if (result.success) {
        finishLogin(result.user?.role === 'GLOBAL_ADMIN');
        return;
      }
      setError(result.error || 'Ошибка входа');
      setLoading(false);
    });
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute top-10 right-10 w-96 h-96 bg-[#d6c093]/5 rounded-full blur-3xl" />
      <div className="absolute bottom-10 left-10 w-80 h-80 bg-[#1e3a5f]/5 rounded-full blur-3xl" />

      <div className="w-full max-w-md relative animate-fade-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)] mb-5 shadow-lg shadow-[#0f1729]/20">
            <Building2 className="w-7 h-7 text-[#d6c093]" />
          </div>
          <h1 className="text-2xl font-bold text-[#0f1729] mb-2">
            {challengeToken ? 'Код аутентификатора' : 'Добро пожаловать'}
          </h1>
          <p className="text-[#64748b]">
            {challengeToken
              ? 'Введите 6-значный код из приложения на телефоне'
              : 'Войдите в аккаунт для бронирования'}
          </p>
        </div>

        <div className="bg-white shadow-xl shadow-[#0f1729]/5 border border-[#e8e4dc] p-7 animate-scale-in">
          <form onSubmit={handleSubmit} className="space-y-4">
            {!challengeToken ? (
              <>
                <Input
                  id="email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                />
                <Input
                  id="password"
                  label="Пароль"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••"
                  required
                />
              </>
            ) : (
              <Input
                id="totp"
                label="Код TOTP"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={totpCode}
                onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                required
              />
            )}
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-sm animate-fade-in">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Проверка...' : (
                <>{challengeToken ? 'Подтвердить' : 'Войти'} <ArrowRight className="w-4 h-4 ml-1" /></>
              )}
            </Button>
            {challengeToken && (
              <button
                type="button"
                className="w-full text-sm text-[#64748b] hover:text-[#0f1729]"
                onClick={() => { setChallengeToken(''); setTotpCode(''); setError(''); }}
              >
                ← Назад к паролю
              </button>
            )}
          </form>

          {!challengeToken && (
            <div className="mt-5 text-center text-sm text-[#64748b]">
              Нет аккаунта?{' '}
              <Link to="/register" className="text-[#1e3a5f] hover:text-[#d6c093] font-semibold transition-colors">Зарегистрироваться</Link>
            </div>
          )}
        </div>

        {SHOW_DEMO && !challengeToken && DEMO_ACCOUNTS.length > 0 && (
          <div className="mt-8 animate-fade-in-up stagger-3">
            <p className="text-center text-xs font-semibold uppercase tracking-wider text-[#94a3b8] mb-4">Демо-доступ</p>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map(account => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleDemoLogin(account.email, account.password)}
                  className="group text-left p-3 bg-white hover:bg-[#faf8f3] border border-[#e8e4dc] hover:border-[#d6c093]/30 transition-all duration-300"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 ${account.color} flex items-center justify-center text-white text-xs font-bold`}>
                      {account.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0f1729] truncate">{account.name}</div>
                      <div className="text-[10px] text-[#94a3b8]">{account.role}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
