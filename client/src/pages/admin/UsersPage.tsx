import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { ADMIN_ROLES, ADMIN_ROLE_LABELS, type AdminRole } from '@portfolio/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatRelative, initials, cn } from '@/lib/utils';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, PageLoader, Pagination, Spinner, Toggle } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { AdminUser, Paginated } from '@/types/api';

const ROLE_TONES: Record<AdminRole, 'accent' | 'info' | 'neutral'> = { SUPER_ADMIN: 'accent', ADMIN: 'info', EDITOR: 'neutral' };

const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Full access including users, settings, audit logs and deletions.',
  ADMIN: 'Manages content, media, messages and analytics. Cannot manage users.',
  EDITOR: 'Creates and edits content, uploads media and reads messages.',
};

interface UserForm {
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  password: string;
}

const EMPTY_FORM: UserForm = { name: '', email: '', role: 'EDITOR', isActive: true, password: '' };

export default function UsersPage() {
  const { admin: currentAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const params = useMemo(
    () => ({ page, limit: 10, ...(search ? { search } : {}), ...(roleFilter ? { role: roleFilter } : {}) }),
    [page, search, roleFilter],
  );

  const query = useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<Paginated<AdminUser>>(`/admin/users?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  function set<K extends keyof UserForm>(key: K, value: UserForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(user: AdminUser) {
    setEditing(user);
    setForm({ name: user.name, email: user.email, role: user.role, isActive: user.isActive, password: '' });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        const payload: Record<string, unknown> = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          isActive: form.isActive,
        };
        if (form.password) payload.password = form.password;
        return api.put<AdminUser>(`/admin/users/${editing.id}`, payload, { auth: true });
      }
      return api.post<AdminUser>(
        '/admin/users',
        { name: form.name.trim(), email: form.email.trim(), role: form.role, isActive: form.isActive, password: form.password },
        { auth: true },
      );
    },
    onSuccess: () => {
      toast.success(editing ? 'User updated' : 'User created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else setFormError(errorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`, { auth: true }),
    onSuccess: () => {
      toast.success('User deleted');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (query.isLoading) return <PageLoader label="Loading users…" />;
  if (query.isError) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination;
  const err = (field: string) => fieldErrors[field]?.[0];
  const editingSelf = Boolean(editing && editing.id === currentAdmin?.id);

  return (
    <div>
      <AdminHeader
        title="Users & roles"
        description="Team accounts with role-based access. Sessions are revoked automatically when a password changes, a role changes or an account is disabled."
        actions={
          <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
            <UserPlus className="h-3.5 w-3.5" /> Add user
          </button>
        }
      />

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        {ADMIN_ROLES.map((role) => (
          <div key={role} className="admin-card flex items-start gap-3 p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-ink">{ADMIN_ROLE_LABELS[role]}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{ROLE_DESCRIPTIONS[role]}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search name or email…"
              className="input input-sm pl-9"
              aria-label="Search users"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
            className="select input-sm sm:w-44"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {ADMIN_ROLES.map((role) => (
              <option key={role} value={role}>
                {ADMIN_ROLE_LABELS[role]}
              </option>
            ))}
          </select>
          {searchInput || roleFilter ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-ink sm:self-auto"
              onClick={() => {
                setSearchInput('');
                setRoleFilter('');
                setPage(1);
              }}
            >
              <X className="h-3 w-3" /> Clear
            </button>
          ) : null}
          {pagination ? <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{pagination.total} total</span> : null}
        </div>

        {items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No users found" text="Try a different search term or role filter." />
          </div>
        ) : (
          <div className={cn('overflow-x-auto', query.isFetching && 'opacity-70 transition-opacity')}>
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">User</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Sessions</th>
                  <th className="table-th">Last sign-in</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((user) => {
                  const isSelf = user.id === currentAdmin?.id;
                  return (
                    <tr key={user.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line/10 bg-accent/12 font-display text-[11px] font-bold text-accent">
                            {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">
                              {user.name} {isSelf ? <span className="ml-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-accent">you</span> : null}
                            </p>
                            <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td">
                        <Badge tone={ROLE_TONES[user.role]}>{ADMIN_ROLE_LABELS[user.role]}</Badge>
                      </td>
                      <td className="table-td">{user.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="warn">Disabled</Badge>}</td>
                      <td className="table-td">
                        <span className="font-mono text-[11px] text-muted">{user.activeSessions ?? 0}</span>
                      </td>
                      <td className="table-td">
                        <span className="font-mono text-[10.5px] text-muted">{user.lastLoginAt ? formatRelative(user.lastLoginAt) : 'Never'}</span>
                      </td>
                      <td className="table-td text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" className="icon-btn h-8 w-8" onClick={() => openEdit(user)} title="Edit user" aria-label={`Edit ${user.name}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-30"
                            onClick={() => setDeleteTarget(user)}
                            disabled={isSelf}
                            title={isSelf ? 'You cannot delete your own account' : 'Delete user'}
                            aria-label={`Delete ${user.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 ? (
          <div className="border-t border-line/[0.08] p-4">
            <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPage={setPage} />
          </div>
        ) : null}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add user'}
        description="Passwords must be at least 10 characters and include upper and lower case letters and a number."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : editing ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {editing ? 'Save changes' : 'Create user'}
            </button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveMutation.mutate();
          }}
        >
          {formError ? <InlineError>{formError}</InlineError> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="user-name" error={err('name')} required>
              <input id="user-name" value={form.name} onChange={(event) => set('name', event.target.value)} className="input" autoComplete="off" />
            </Field>
            <Field label="Email address" htmlFor="user-email" error={err('email')} required>
              <input id="user-email" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} className="input" autoComplete="off" />
            </Field>
            <Field label="Role" htmlFor="user-role" error={err('role')} hint={ROLE_DESCRIPTIONS[form.role]} required>
              <select id="user-role" value={form.role} onChange={(event) => set('role', event.target.value as AdminRole)} className="select" disabled={editingSelf}>
                {ADMIN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ADMIN_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={editing ? 'New password (optional)' : 'Temporary password'}
              htmlFor="user-password"
              error={err('password')}
              hint={editing ? 'Leave empty to keep the current password. Changing it signs the user out everywhere.' : 'Share it securely — the user can change it from their profile.'}
              required={!editing}
            >
              <input
                id="user-password"
                type="password"
                value={form.password}
                onChange={(event) => set('password', event.target.value)}
                className="input"
                autoComplete="new-password"
                placeholder={editing ? '••••••••••••' : 'At least 10 characters'}
              />
            </Field>
          </div>
          <Toggle
            id="user-active"
            checked={form.isActive}
            onChange={(next) => {
              if (!editingSelf) set('isActive', next);
            }}
            label="Account is active"
            description={editingSelf ? 'You cannot deactivate your own account.' : 'Disabled accounts cannot sign in and lose access immediately.'}
          />
          {editingSelf ? (
            <p className="rounded-xl border border-warn/25 bg-warn/10 px-3.5 py-2.5 text-xs text-warn">
              You are editing your own account. Role and status changes are blocked to prevent locking yourself out.
            </p>
          ) : null}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete user?"
        message={
          <>
            <span className="font-medium text-ink">{deleteTarget?.name}</span> ({deleteTarget?.email}) will be permanently removed together with all their sessions. This cannot be undone.
          </>
        }
        confirmLabel="Delete user"
        destructive
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
