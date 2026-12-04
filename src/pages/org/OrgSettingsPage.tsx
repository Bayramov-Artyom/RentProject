import React from 'react';
import { currentUser } from '../../lib/auth';
import { useNavigate } from 'react-router-dom';
import { getOrgById, updateOrganization, deleteOrganization } from '../../lib/db';
import { canEditOrg } from '../../lib/permissions';
import { currentMember, setCurrentOrg } from '../../lib/org';
import { Card, Button, Input, Select, Textarea } from '../../components/ui';
import { ENTITY_TYPE_LABELS, type EntityType } from '../../types';
import { Save, CheckCircle2, Trash2 } from 'lucide-react';

export default function OrgSettingsPage() {
  const user = currentUser();
  const navigate = useNavigate();
  const member = user ? currentMember(user.id) : null;
  const org = member ? getOrgById(member.organizationId) : undefined;
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState('');
  const [deleteError, setDeleteError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [name, setName] = React.useState(org?.name || '');
  const [description, setDescription] = React.useState(org?.description || '');
  const [logo, setLogo] = React.useState(org?.logo || '');
  const [entityType, setEntityType] = React.useState<EntityType>(org?.entityType || 'INDIVIDUAL');
  const [employeeDiscountPercent, setEmployeeDiscountPercent] = React.useState(String(org?.employeeDiscountPercent ?? 0));

  if (!user || !org) return null;
  if (!canEditOrg(user, org.id)) {
    return <div className="text-center py-16 text-[#64748b]">Недостаточно прав для изменения настроек</div>;
  }

  const clearFormError = () => {
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setDeleteError('');
    const discount = Number(employeeDiscountPercent);
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      setError('Скидка для сотрудников должна быть от 0 до 100% (100% = бесплатно)');
      return;
    }
    setSaving(true);
    void updateOrganization(org.id, {
      name,
      description,
      logo,
      entityType,
      employeeDiscountPercent: discount,
    }).then(() => {
      setSaved(true);
      setSaving(false);
      setTimeout(() => setSaved(false), 3000);
    }).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить настройки');
      setSaving(false);
    });
  };

  return (
    <div className="max-w-2xl animate-fade-in-up">
      <div className="accent-line mb-3" />
      <h2 className="text-lg font-bold text-[#0f1729] mb-6">Настройки организации</h2>
      <Card className="p-6" premium>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Название организации"
            value={name}
            onChange={(e) => { clearFormError(); setName(e.target.value); }}
            required
          />
          <Select
            label="Тип лица"
            value={entityType}
            onChange={(e) => { clearFormError(); setEntityType(e.target.value as EntityType); }}
            options={Object.entries(ENTITY_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Textarea
            label="Описание"
            value={description}
            onChange={(e) => { clearFormError(); setDescription(e.target.value); }}
            rows={3}
          />
          <Input
            label="URL логотипа"
            value={logo}
            onChange={(e) => { clearFormError(); setLogo(e.target.value); }}
            placeholder="https://..."
          />
          <Input
            label="Скидка для сотрудников организации (%)"
            type="number"
            min={0}
            max={100}
            step={1}
            value={employeeDiscountPercent}
            onChange={(e) => { clearFormError(); setEmployeeDiscountPercent(e.target.value); }}
          />
          <p className="text-xs text-[#94a3b8] -mt-3">
            Действует для активных участников при бронировании помещений этой организации. 100% — бесплатно.
          </p>
          {error && (
            <div className="flex items-start justify-between gap-3 text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">
              <span>{error}</span>
              <button type="button" className="text-rose-500 hover:text-rose-700 shrink-0" onClick={() => setError('')}>
                Закрыть
              </button>
            </div>
          )}
          {saved && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 p-3 rounded-lg animate-fade-in">
              <CheckCircle2 className="w-4 h-4" /> Настройки сохранены
            </div>
          )}
          <Button type="submit" variant="gold" disabled={saving || deleting}>
            <Save className="w-4 h-4 mr-1.5" /> Сохранить
          </Button>
        </form>
      </Card>

      <div className="mt-8 rounded-xl border border-rose-200 bg-rose-50/60 p-5">
        <h3 className="text-sm font-bold text-rose-800 mb-2">Удаление организации</h3>
        <p className="text-xs text-rose-700/90 mb-4 leading-relaxed">
          Удалит организацию, все её помещения, заявки и связанные данные без возможности восстановления.
        </p>
        {deleteError && (
          <div className="mb-3 flex items-start justify-between gap-3 text-sm text-rose-700 bg-rose-100/80 border border-rose-200 p-2.5 rounded-lg">
            <span>{deleteError}</span>
            <button type="button" className="shrink-0 hover:opacity-70" onClick={() => setDeleteError('')}>
              Закрыть
            </button>
          </div>
        )}
        <Button
          type="button"
          variant="danger"
          disabled={deleting || saving}
          onClick={() => {
            if (!window.confirm(`Удалить организацию «${org.name}» безвозвратно?`)) return;
            setDeleting(true);
            setDeleteError('');
            setError('');
            void deleteOrganization(org.id)
              .then(() => {
                setCurrentOrg('');
                navigate('/dashboard');
              })
              .catch((err: unknown) => {
                setDeleteError(err instanceof Error ? err.message : 'Не удалось удалить организацию');
                setDeleting(false);
              });
          }}
        >
          <Trash2 className="w-4 h-4 mr-1.5" /> {deleting ? 'Удаляем…' : 'Удалить организацию'}
        </Button>
      </div>
    </div>
  );
}
