import React from 'react';
import { getCurrentUser } from '../../lib/auth';
import { getOrgById, updateOrganization } from '../../lib/db';
import { isOrgOwner } from '../../lib/permissions';
import { getCurrentMembership } from '../../lib/org';
import { Card, Button, Input, Textarea } from '../../components/ui';
import { Save, CheckCircle2 } from 'lucide-react';

export default function OrgSettingsPage() {
  const user = getCurrentUser();
  const member = user ? getCurrentMembership(user.id) : null;
  const org = member ? getOrgById(member.organizationId) : undefined;
  const [saved, setSaved] = React.useState(false);
  const [name, setName] = React.useState(org?.name || '');
  const [description, setDescription] = React.useState(org?.description || '');
  const [logo, setLogo] = React.useState(org?.logo || '');

  if (!user || !org) return null;
  if (!isOrgOwner(user, org.id)) {
    return <div className="text-center py-16 text-[#64748b]">Только владелец может изменять настройки</div>;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrganization(org.id, { name, description, logo });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-2xl animate-fade-in-up">
      <div className="accent-line mb-3" />
      <h2 className="text-lg font-bold text-[#0f1729] mb-6">Настройки организации</h2>
      <Card className="p-6" premium>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input label="Название организации" value={name} onChange={e => setName(e.target.value)} required />
          <Textarea label="Описание" value={description} onChange={e => setDescription(e.target.value)} rows={3} />
          <Input label="URL логотипа" value={logo} onChange={e => setLogo(e.target.value)} placeholder="https://..." />
          {saved && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 p-3 rounded-lg animate-fade-in">
              <CheckCircle2 className="w-4 h-4" /> Настройки сохранены
            </div>
          )}
          <Button type="submit" variant="gold">
            <Save className="w-4 h-4 mr-1.5" /> Сохранить
          </Button>
        </form>
      </Card>
    </div>
  );
}
