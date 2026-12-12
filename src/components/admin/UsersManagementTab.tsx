import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Eye,
  Lock,
  RotateCcw,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  permanentlyDeleteUserSuperAdmin,
  restoreDeletedAccountSuperAdmin,
  updateUserRoleSuperAdmin,
  updateUserStatusSuperAdmin,
} from '../../services/firestoreService';
import type {
  AccountStatus,
  ActivityLog,
  DeletedAccountRecord,
  UserProfile,
  UserRole,
} from '../../types';
import { Avatar } from '../Avatar';
import { getProfileBannerGradientClass } from '../ProfileSettingsModal';
import { ConfirmModal } from './ConfirmModal';

interface UsersManagementTabProps {
  users: UserProfile[];
  deletedAccounts: DeletedAccountRecord[];
  logs: ActivityLog[];
  onUsersChanged: () => Promise<void>;
}

type PendingAction =
  | { type: 'promote'; user: UserProfile }
  | { type: 'demote'; user: UserProfile }
  | { type: 'suspend'; user: UserProfile }
  | { type: 'reactivate'; user: UserProfile }
  | { type: 'delete'; user: UserProfile }
  | { type: 'restoreAccess'; record: DeletedAccountRecord }
  | null;

export function UsersManagementTab({
  users,
  deletedAccounts,
  logs,
  onUsersChanged,
}: UsersManagementTabProps) {
  const { t } = useLanguage();
  const { userProfile: currentAdmin, isSuperAdmin } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (q) {
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roleFilter, searchQuery, statusFilter, users]);

  const selectedUserLogs = useMemo(() => {
    if (!selectedUser) return [];
    return logs.filter((l) => l.userId === selectedUser.uid).slice(0, 12);
  }, [logs, selectedUser]);

  const formatDate = (date: Date | null) => {
    if (!date) return '—';
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const roleText = (role: UserRole) => {
    if (role === 'super_admin') return t.auth.roleSuperAdmin;
    if (role === 'admin') return t.auth.roleAdmin;
    return t.auth.roleUser;
  };

  const executePendingAction = async () => {
    if (!pendingAction || !currentAdmin || !isSuperAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (pendingAction.type === 'restoreAccess') {
        await restoreDeletedAccountSuperAdmin(currentAdmin.uid, pendingAction.record);
      } else {
        const target = pendingAction.user;
        if (pendingAction.type === 'promote') {
          await updateUserRoleSuperAdmin(currentAdmin.uid, target, 'admin');
        } else if (pendingAction.type === 'demote') {
          await updateUserRoleSuperAdmin(currentAdmin.uid, target, 'user');
        } else if (pendingAction.type === 'suspend') {
          await updateUserStatusSuperAdmin(currentAdmin.uid, target, 'suspended');
        } else if (pendingAction.type === 'reactivate') {
          await updateUserStatusSuperAdmin(currentAdmin.uid, target, 'active');
        } else if (pendingAction.type === 'delete') {
          await permanentlyDeleteUserSuperAdmin(currentAdmin.uid, target);
        }
        if (selectedUser && selectedUser.uid === target.uid) {
          setSelectedUser(null);
        }
      }
      await onUsersChanged();
      setPendingAction(null);
      setFeedback({ type: 'success', message: t.admin.users.actionSuccess });
    } catch {
      setFeedback({ type: 'error', message: t.admin.users.actionError });
    } finally {
      setBusy(false);
    }
  };

  const confirmConfig = useMemo(() => {
    if (!pendingAction) return null;
    switch (pendingAction.type) {
      case 'promote':
        return {
          title: t.admin.confirm.promoteTitle,
          body: `${pendingAction.user.email}: ${t.admin.confirm.promoteBody}`,
          destructive: false,
        };
      case 'demote':
        return {
          title: t.admin.confirm.demoteTitle,
          body: `${pendingAction.user.email}: ${t.admin.confirm.demoteBody}`,
          destructive: false,
        };
      case 'suspend':
        return {
          title: t.admin.confirm.suspendTitle,
          body: `${pendingAction.user.email}: ${t.admin.confirm.suspendBody}`,
          destructive: true,
        };
      case 'reactivate':
        return {
          title: t.admin.confirm.reactivateTitle,
          body: `${pendingAction.user.email}: ${t.admin.confirm.reactivateBody}`,
          destructive: false,
        };
      case 'delete':
        return {
          title: t.admin.confirm.deleteTitle,
          body: `${pendingAction.user.email}: ${t.admin.confirm.deleteBody}`,
          destructive: true,
        };
      case 'restoreAccess':
        return {
          title: t.admin.confirm.restoreAccessTitle,
          body: `${pendingAction.record.email}: ${t.admin.confirm.restoreAccessBody}`,
          destructive: false,
        };
    }
  }, [pendingAction, t.admin.confirm]);

  return (
    <div className="space-y-6">
      {!isSuperAdmin && (
        <div className="p-4 rounded-xl bg-[#2196F3]/10 border border-[#2196F3]/35 text-sm text-sky-200">
          {t.admin.users.adminReadOnlyNote}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters Bar */}
      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.admin.users.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#141B22] border border-slate-700/70 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#2196F3]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="role-filter" className="text-xs text-slate-400">
              {t.admin.users.filterRole}:
            </label>
            <select
              id="role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="px-3 py-2 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#2196F3]"
            >
              <option value="all">{t.admin.users.allRoles}</option>
              <option value="super_admin">{t.auth.roleSuperAdmin}</option>
              <option value="admin">{t.auth.roleAdmin}</option>
              <option value="user">{t.auth.roleUser}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="status-filter" className="text-xs text-slate-400">
              {t.admin.users.filterStatus}:
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
              className="px-3 py-2 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#2196F3]"
            >
              <option value="all">{t.admin.users.allStatuses}</option>
              <option value="active">{t.auth.statusActive}</option>
              <option value="suspended">{t.auth.statusSuspended}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Directory (Responsive Cards on Mobile + Table on Desktop) */}
      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-100">
            {t.admin.users.title}
          </h3>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {filteredUsers.length} / {users.length}
          </span>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-700/50">
          {filteredUsers.length === 0 ? (
            <p className="py-10 px-4 text-center text-sm text-slate-400">
              {t.admin.users.noUsersFound}
            </p>
          ) : (
            filteredUsers.map((u) => {
              const isTargetSuper = u.role === 'super_admin';
              return (
                <div key={u.uid} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={u.photoURL} name={u.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {u.displayName}
                        </p>
                        <p className="text-xs font-mono text-slate-400 truncate">
                          {u.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        u.status === 'active' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {u.status === 'active'
                        ? t.auth.statusActive
                        : t.auth.statusSuspended}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span
                      className={`font-medium ${
                        u.role === 'super_admin'
                          ? 'text-[#38A1FF]'
                          : u.role === 'admin'
                            ? 'text-cyan-300'
                            : 'text-slate-300'
                      }`}
                    >
                      {roleText(u.role)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {t.admin.users.colRegistered}: {formatDate(u.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-slate-200 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t.admin.users.viewProfile}</span>
                    </button>

                    {isSuperAdmin && !isTargetSuper && (
                      <>
                        {u.role === 'user' ? (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'promote', user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-cyan-300 cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>{t.admin.users.promoteAdmin}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'demote', user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-amber-300 cursor-pointer"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>{t.admin.users.demoteUser}</span>
                          </button>
                        )}

                        {u.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'suspend', user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-amber-300 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>{t.admin.users.banUser}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'reactivate', user: u })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-emerald-300 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{t.admin.users.reactivateUser}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPendingAction({ type: 'delete', user: u })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.admin.users.deleteUser}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/60 text-xs font-medium text-slate-400 bg-[#141B22]/80">
                <th className="py-3 px-4">{t.admin.users.colUser}</th>
                <th className="py-3 px-4">{t.admin.users.colEmail}</th>
                <th className="py-3 px-4">{t.admin.users.colRegistered}</th>
                <th className="py-3 px-4">{t.admin.users.colStatus}</th>
                <th className="py-3 px-4">{t.admin.users.colRole}</th>
                <th className="py-3 px-4">{t.admin.users.colLastActive}</th>
                <th className="py-3 px-4 text-right">{t.admin.users.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50 text-sm">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    {t.admin.users.noUsersFound}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isTargetSuper = u.role === 'super_admin';
                  return (
                    <tr
                      key={u.uid}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[160px]">
                          <Avatar src={u.photoURL} name={u.displayName} size="sm" />
                          <span className="font-medium text-slate-100 truncate max-w-[180px]">
                            {u.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-mono text-xs">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 text-slate-400 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {u.status === 'active' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.auth.statusActive}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                            <Ban className="w-3.5 h-3.5" />
                            <span>{t.auth.statusSuspended}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            u.role === 'super_admin'
                              ? 'text-[#38A1FF]'
                              : u.role === 'admin'
                                ? 'text-cyan-300'
                                : 'text-slate-300'
                          }`}
                        >
                          {roleText(u.role)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatDate(u.lastActiveAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedUser(u)}
                            title={t.admin.users.viewProfile}
                            className="p-2 rounded-lg text-slate-300 hover:text-[#38A1FF] hover:bg-slate-800/70 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {isSuperAdmin && !isTargetSuper ? (
                            <>
                              {u.role === 'user' ? (
                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'promote', user: u })}
                                  title={t.admin.users.promoteAdmin}
                                  className="p-2 rounded-lg text-slate-300 hover:text-cyan-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
                                >
                                  <Shield className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'demote', user: u })}
                                  title={t.admin.users.demoteUser}
                                  className="p-2 rounded-lg text-slate-300 hover:text-amber-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
                                >
                                  <ShieldOff className="w-4 h-4" />
                                </button>
                              )}

                              {u.status === 'active' ? (
                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'suspend', user: u })}
                                  title={t.admin.users.banUser}
                                  className="p-2 rounded-lg text-slate-300 hover:text-amber-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
                                >
                                  <Ban className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'reactivate', user: u })}
                                  title={t.admin.users.reactivateUser}
                                  className="p-2 rounded-lg text-slate-300 hover:text-emerald-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
                                >
                                  <UserCheck className="w-4 h-4" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setPendingAction({ type: 'delete', user: u })}
                                title={t.admin.users.deleteUser}
                                className="p-2 rounded-lg text-slate-300 hover:text-rose-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : isTargetSuper ? (
                            <span
                              title={t.admin.users.superAdminLocked}
                              className="p-2 text-[#38A1FF]/80 inline-flex items-center"
                            >
                              <Lock className="w-4 h-4" />
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Removed / Blocked Accounts Archive (Super Admin Only — Restore Access) */}
      {isSuperAdmin && (
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                {t.admin.users.deletedAccountsTitle}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.admin.users.deletedAccountsSubtitle}
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {deletedAccounts.length}
            </span>
          </div>

          {deletedAccounts.length === 0 ? (
            <p className="py-8 px-4 text-center text-xs sm:text-sm text-slate-400">
              {t.admin.users.deletedAccountsEmpty}
            </p>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {deletedAccounts.map((rec) => (
                <div
                  key={rec.uid}
                  className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-mono text-slate-100 truncate">{rec.email}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {rec.reason} · {formatDate(rec.deletedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: 'restoreAccess', record: rec })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 self-start sm:self-auto cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.admin.users.restoreAccess}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View User Profile Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-lg w-full bg-[#1F2833] border border-slate-700/70 rounded-xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-slate-100">
                {t.admin.users.profileModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden bg-[#141B22] border border-slate-700/60">
              <div
                className={`relative h-20 w-full ${getProfileBannerGradientClass(
                  selectedUser.accentColor
                )}`}
              >
                {selectedUser.bannerURL && (
                  <img
                    src={selectedUser.bannerURL}
                    alt={selectedUser.displayName}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="px-4 pb-4">
                <div className="-mt-8 mb-2">
                  <Avatar
                    src={selectedUser.photoURL}
                    name={selectedUser.displayName}
                    size="lg"
                    className="ring-4 ring-[#141B22] border-none"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-slate-100 truncate">
                    {selectedUser.displayName}
                  </p>
                  <p className="text-xs font-mono text-slate-400 truncate">
                    {selectedUser.email}
                  </p>
                  <p className="text-xs text-[#38A1FF] mt-1 font-medium">
                    {roleText(selectedUser.role)} ·{' '}
                    {selectedUser.status === 'active'
                      ? t.auth.statusActive
                      : t.auth.statusSuspended}
                  </p>
                  {selectedUser.bio && (
                    <p className="text-xs text-slate-300 mt-2 pt-2 border-t border-slate-700/50">
                      {selectedUser.bio}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-[#141B22] border border-slate-700/60">
                <p className="text-slate-400">{t.admin.users.colRegistered}</p>
                <p className="font-mono text-slate-100 mt-1 tabular-nums">
                  {formatDate(selectedUser.createdAt)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#141B22] border border-slate-700/60">
                <p className="text-slate-400">{t.admin.users.colLastActive}</p>
                <p className="font-mono text-slate-100 mt-1 tabular-nums">
                  {formatDate(selectedUser.lastActiveAt)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-400">
                {t.admin.analytics.recentEvents}
              </p>
              {selectedUserLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No recorded events yet.</p>
              ) : (
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-700/60 border border-slate-700/60 rounded-lg bg-[#141B22]">
                  {selectedUserLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-300 truncate">
                        {log.eventType} — {log.meta || log.movieId}
                      </span>
                      <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 rounded-lg bg-[#2196F3] hover:bg-[#1976D2] text-white text-sm font-medium cursor-pointer"
              >
                {t.admin.users.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmConfig && (
        <ConfirmModal
          open={Boolean(pendingAction)}
          title={confirmConfig.title}
          body={confirmConfig.body}
          confirmLabel={t.admin.confirm.confirm}
          cancelLabel={t.admin.confirm.cancel}
          destructive={confirmConfig.destructive}
          busy={busy}
          onConfirm={() => void executePendingAction()}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </div>
  );
}
