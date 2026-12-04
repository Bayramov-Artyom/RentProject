import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../lib/auth';
import { Input, Button } from '../components/ui';
import { Building2, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    void register(name, email, password, 'INDIVIDUAL').then((result) => {
      if (result.success) {
        navigate('/dashboard');
        window.location.reload();
        return;
      }
      setError(result.error || 'Ошибка регистрации');
      setLoading(false);
    });
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute top-10 left-10 w-96 h-96 bg-[#d6c093]/5 rounded-full blur-3xl" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-[#1e3a5f]/5 rounded-full blur-3xl" />

      <div className="w-full max-w-md relative animate-fade-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)] mb-5 shadow-lg shadow-[#0f1729]/20">
            <Building2 className="w-7 h-7 text-[#d6c093]" />
          </div>
          <h1 className="text-2xl font-bold text-[#0f1729] mb-2">Создайте аккаунт</h1>
          <p className="text-[#64748b]">Зарегистрируйтесь, чтобы бронировать помещения и управлять заявками</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-[#0f1729]/5 border border-[#e8e4dc] p-7 animate-scale-in">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="name"
              label="Имя"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ваше имя"
              required
              minLength={2}
            />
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
              placeholder="Минимум 8 символов"
              required
              minLength={8}
            />
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm animate-fade-in">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Регистрация...' : (
                <>Создать аккаунт <ArrowRight className="w-4 h-4 ml-1" /></>
              )}
            </Button>
          </form>

          <div className="mt-5 text-center text-sm text-[#64748b]">
            Уже есть аккаунт?{' '}
            <Link to="/login" className="text-[#1e3a5f] hover:text-[#d6c093] font-semibold transition-colors">Войти</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
