import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { createOrgWithOwner } from '../../lib/org';
import { Button, Card, Input, Textarea } from '../../components/ui';
import { ArrowLeft, Building } from 'lucide-react';

export default function CreateOrgPage() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [logo, setLogo] = React.useState('');
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  if (!user) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    void createOrgWithOwner(user, { name, description, logo }).then((result) => {
      if (!result.success) {
        setError(result.error || 'Не удалось создать организацию');
        setSaving(false);
        return;
      }
      navigate('/org');
    });
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <Link to="/dashboard" className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#d4a853] mb-6 transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> В личный кабинет
      </Link>

      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0f1729] to-[#1e3a5f] flex items-center justify-center shadow-lg shadow-[#0f1729]/10">
          <Building className="w-6 h-6 text-[#d4a853]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0f1729]">Новая организация</h1>
          <p className="text-sm text-[#94a3b8]">Вы станете владельцем и сможете добавить помещения и сотрудников</p>
        </div>
      </div>

      <Card className="p-6" premium>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input label="Название организации" value={name} onChange={e => setName(e.target.value)} placeholder="Например, Бизнес-центр «Север»" required />
          <Textarea label="Описание" value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Чем занимается организация, какие помещения сдаёт" />
          <Input label="URL логотипа" value={logo} onChange={e => setLogo(e.target.value)} placeholder="https://..." />
          {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
          <Button type="submit" variant="gold" disabled={saving}>{saving ? 'Создание...' : 'Создать организацию'}</Button>
        </form>
      </Card>
    </div>
  );
}
