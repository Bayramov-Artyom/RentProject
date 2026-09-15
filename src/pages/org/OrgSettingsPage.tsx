import React from 'react';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, updateOrganization } from '../../lib/db';
import { isOrgOwner } from '../../lib/permissions';
import { Card, Button, Input, Textarea } from '../../components/ui';
import { Save } from 'lucide-react';

export default function OrgSettingsPage() {
  const user = getCurrentUser();
  const [saved, setSaved] = React.useState(false);

  if (!user) return null;
  const members = getMembersByUser(user.id);
  const org = getOrgById(members[0].organizationId);
  if (!org) return null;

  if (!isOrgOwner(user, org.id)) {
    return <div className="text-center py-12 text-gray-500">Только владелец может изменять настройки организации</div>;
  }

  const [name, setName] = React.useState(org.name);
  const [description, setDescription] = React.useState(org.description || '');
  const [logo, setLogo] = React.useState(org.logo || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrganization(org.id, { name, description, logo });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Настройки организации</h2>
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Название организации" value={name} onChange={e => setName(e.target.value)} required />
          <Textarea label="Описание" value={description} onChange={e => setDescription(e.target.value)} rows={3} />
          <Input label="URL логотипа" value={logo} onChange={e => setLogo(e.target.value)} placeholder="https://..." />
          {saved && <div className="text-sm text-green-600 bg-green-50 p-2 rounded">✓ Настройки сохранены</div>}
          <Button type="submit">
            <Save className="w-4 h-4 mr-1" /> Сохранить
          </Button>
        </form>
      </Card>
    </div>
  );
}
