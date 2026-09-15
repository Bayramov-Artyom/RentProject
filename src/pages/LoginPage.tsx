import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login } from '../lib/auth';
import { Input, Button } from '../components/ui';
import { Building2 } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { email: 'user@example.com', password: 'user123', name: 'Алексей (пользователь)' },
  { email: 'owner@example.com', password: 'owner123', name: 'Иван (владелец)' },
  { email: 'admin@example.com', password: 'admin123', name: 'Мария (админ)' },
  { email: 'employee@example.com', password: 'employee123', name: 'Пётр (сотрудник)' },
];

export default function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    setTimeout(() => {
      const result = login(email, password);
      if (result.success) {
        navigate('/dashboard');
        window.location.reload();
      } else {
        setError(result.error || 'Ошибка входа');
      }
      setLoading(false);
    }, 300);
  };

  const handleDemoLogin = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setTimeout(() => {
      const result = login(demoEmail, demoPassword);
      if (result.success) {
        navigate('/dashboard');
        window.location.reload();
      }
    }, 100);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Building2 className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-gray-900">АрендаПро</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Вход в аккаунт</h1>
          <p className="text-gray-500 mt-1">Войдите, чтобы бронировать помещения</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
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
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Вход...' : 'Войти'}
            </Button>
          </form>

          <div className="mt-4 text-center text-sm text-gray-500">
            Нет аккаунта?{' '}
            <Link to="/register" className="text-indigo-600 hover:text-indigo-700 font-medium">Зарегистрироваться</Link>
          </div>
        </div>

        {/* Demo accounts */}
        <div className="mt-6">
          <p className="text-center text-sm text-gray-500 mb-3">Демо-аккаунты для быстрого входа:</p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map(account => (
              <button
                key={account.email}
                onClick={() => handleDemoLogin(account.email, account.password)}
                className="text-left px-3 py-2 bg-gray-50 hover:bg-indigo-50 border border-gray-200 hover:border-indigo-300 rounded-lg transition-colors text-xs"
              >
                <div className="font-medium text-gray-900 truncate">{account.name}</div>
                <div className="text-gray-500 truncate">{account.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
