import React from 'react';
import { getCurrentUser } from '../../lib/auth';
import { getOrgById, getMembersByOrg, getUserById, inviteMember, updateMember, deleteMember } from '../../lib/db';
import { isOrgOwner, canManageOrg } from '../../lib/permissions';
import { getCurrentMembership } from '../../lib/org';
import { Card, Badge, Button, Input, Select, Modal } from '../../components/ui';
import { ORG_ROLE_LABELS } from '../../types';
import type { OrgRole } from '../../types';
import { UserPlus, Shield, Trash2 } from 'lucide-react';

export default function OrgEmployeesPage() {
  const user = getCurrentUser();
  const [showInvite, setShowInvite] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState<OrgRole>('EMPLOYEE');
  const [error, setError] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const member = getCurrentMembership(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);
  const owner = isOrgOwner(user, org.id);
  if (!canManage) return <div className="text-center py-16 text-[#64748b]">У вас нет доступа к управлению сотрудниками</div>;

  const orgMembers = getMembersByOrg(org.id);

  const runMemberChange = (action: Promise<unknown>) => {
    setError('');
    void action.then(() => setRefresh(r => r + 1)).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить изменения');
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    void inviteMember(org.id, inviteEmail, inviteRole).then(() => {
      setShowInvite(false);
      setInviteEmail('');
      setRefresh(r => r + 1);
    }).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось пригласить сотрудника');
    });
  };

  const handleChangeRole = (memberId: string, newRole: OrgRole) => { runMemberChange(updateMember(memberId, { role: newRole })); };
  const handleBlock = (memberId: string) => { runMemberChange(updateMember(memberId, { status: 'BLOCKED' })); };
  const handleUnblock = (memberId: string) => { runMemberChange(updateMember(memberId, { status: 'ACTIVE' })); };
  const handleDelete = (memberId: string) => { runMemberChange(deleteMember(memberId)); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold text-[#0f1729]">Сотрудники <span className="text-[#94a3b8] font-normal">({orgMembers.length})</span></h2>
        <Button variant="gold" onClick={() => setShowInvite(true)}>
          <UserPlus className="w-4 h-4 mr-1" /> Пригласить
        </Button>
      </div>

      {error && !showInvite && <div className="mb-4 text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}

      <div className="space-y-3">
        {orgMembers.map((member, i) => {
          const memberUser = getUserById(member.userId);
          if (!memberUser) return null;
          const isThisOwner = member.role === 'OWNER';
          const gradients = ['from-sky-500 to-blue-600', 'from-amber-500 to-orange-600', 'from-violet-500 to-purple-600', 'from-emerald-500 to-teal-600', 'from-rose-500 to-pink-600'];
          const gradient = gradients[i % gradients.length];

          return (
            <div key={member.id} className={`card-premium rounded-xl p-5 animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-bold shadow-sm`}>
                    {memberUser.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0f1729]">{memberUser.name}</span>
                      <Badge variant={member.status === 'ACTIVE' ? 'green' : member.status === 'BLOCKED' ? 'red' : 'yellow'}>
                        {member.status === 'ACTIVE' ? 'Активен' : member.status === 'BLOCKED' ? 'Заблокирован' : 'Приглашён'}
                      </Badge>
                    </div>
                    <div className="text-sm text-[#94a3b8]">{memberUser.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isThisOwner ? (
                    <Badge variant="gold"><Shield className="w-3 h-3 mr-1" />{ORG_ROLE_LABELS[member.role]}</Badge>
                  ) : (
                    <>
                      {owner && (
                        <Select
                          options={Object.entries(ORG_ROLE_LABELS).map(([v, l]) => ({ value: v, label: l }))}
                          value={member.role}
                          onChange={e => handleChangeRole(member.id, e.target.value as OrgRole)}
                          className="w-40"
                        />
                      )}
                      {!owner && <Badge variant="blue"><Shield className="w-3 h-3 mr-1" />{ORG_ROLE_LABELS[member.role]}</Badge>}
                      {owner && (
                        <>
                          {member.status === 'ACTIVE' ? (
                            <button onClick={() => handleBlock(member.id)} className="text-xs font-medium text-amber-600 hover:text-amber-700 px-2 py-1 rounded hover:bg-amber-50 transition-colors">
                              Заблокировать
                            </button>
                          ) : (
                            <button onClick={() => handleUnblock(member.id)} className="text-xs font-medium text-emerald-600 hover:text-emerald-700 px-2 py-1 rounded hover:bg-emerald-50 transition-colors">
                              Разблокировать
                            </button>
                          )}
                          <button onClick={() => handleDelete(member.id)} className="w-8 h-8 flex items-center justify-center rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-all">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Пригласить сотрудника">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input label="Email пользователя" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="user@example.com" required />
          <Select label="Роль" options={Object.entries(ORG_ROLE_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={inviteRole} onChange={e => setInviteRole(e.target.value as OrgRole)} />
          {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowInvite(false)}>Отмена</Button>
            <Button type="submit" variant="gold">Пригласить</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
