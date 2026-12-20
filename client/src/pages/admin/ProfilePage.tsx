import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Laptop, LogOut, MonitorSmartphone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime, formatRelative, initials } from '@/lib/utils';
import { Badge, ConfirmDialog, Field, InlineError, ImageUpload, Spinner } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { AdminSession, AdminUser } from '@/types/api';

export default function ProfilePage() {
  const { admin, setAdmin, logout } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(admin?.name ?? '');
  const [email, setEmail] = useState(admin?.email ?? '');
  const [avatarUrl, setAvatarUrl] = useState(admin?.avatarUrl ?? '');
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string[]>>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<AdminSession | null>(null);

  useEffect(() => {
    if (!admin) return;
    setName(admin.name);
    setEmail(admin.email);
    setAvatarUrl(admin.avatarUrl ?? '');
  }, [admin]);

  const sessionsQuery = useQuery({
    queryKey: ['admin', 'profile', 'sessions'],
    queryFn: () => api.get<{ items: AdminSession[] }>('/auth/me/sessions', { auth: true }),
  });

  const profileDirty = Boolean(admin && (name.trim() !== admin.name || email.trim() !== admin.email || (avatarUrl.trim() || null) !== admin.avatarUrl));

  const profileMutation = useMutation({
    mutationFn: async () =>
      api.put<{ admin: AdminUser }>(
        '/auth/me',
        { name: name.trim(), email: email.trim().toLowerCase(), avatarUrl: avatarUrl.trim() || null },
        { auth: true },
      ),
    onSuccess: (data) => {
      toast.success('Profile updated');
      setProfileErrors({});
      setProfileError(null);
      setAdmin(data.admin);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setProfileErrors(error.fieldErrors);
        setProfileError(error.message);
      } else setProfileError(errorMessage(error));
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async () =>
      api.post<{ ok: boolean }>('/auth/me/password', { currentPassword, newPassword, confirmPassword }, { auth: true }),
    onSuccess: () => {
      toast.success('Password changed. Other sessions were signed out.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordErrors({});
      setPasswordError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'profile', 'sessions'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setPasswordErrors(error.fieldErrors);
        setPasswordError(error.message);
      } else setPasswordError(errorMessage(error));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (session: AdminSession) => {
      await api.delete(`/auth/me/sessions/${session.id}`, { auth: true });
      return session;
    },
    onSuccess: async (session) => {
      setRevokeTarget(null);
      if (session.isCurrent) {
        toast.success('Current session revoked. Signing out…');
        queryClient.clear();
        try {
          await logout();
        } catch {
          // ignore
        }
        window.location.assign('/admin/login');
        return;
      }
      toast.success('Session revoked');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'profile', 'sessions'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const profileErr = (field: string) => profileErrors[field]?.[0];
  const passwordErr = (field: string) => passwordErrors[field]?.[0];
  const sessions = sessionsQuery.data?.items ?? [];

  return (
    <div>
      <AdminHeader title="My profile" description="Your personal account details, password and active sessions." />

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        {/* profile */}
        <section className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line/10 bg-accent/12 font-display text-xl font-bold text-accent">
              {avatarUrl.trim() ? <img src={avatarUrl.trim()} alt="" className="h-full w-full object-cover" /> : initials(admin?.name ?? 'A')}
            </span>
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
                <UserRound className="h-4 w-4 text-accent" /> Personal details
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Role: <Badge tone="accent">{admin?.role.replace('_', ' ')}</Badge>
              </p>
            </div>
          </div>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              profileMutation.mutate();
            }}
          >
            {profileError ? <InlineError>{profileError}</InlineError> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="profile-name" error={profileErr('name')} required>
                <input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} className="input" autoComplete="name" />
              </Field>
              <Field label="Email address" htmlFor="profile-email" error={profileErr('email')} required hint="Used to sign in.">
                <input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="input" autoComplete="email" />
              </Field>
<ImageUpload
  value={avatarUrl}
  onImagesChange={urls => setAvatarUrl(urls[0] ?? '')}
  placeholder="Avatar"
  maxSize={5 * 1024 * 1024} // 5MB
  showRemove={avatarUrl.trim() !== ''}
  removeLabel="Remove avatar"
/>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn-primary btn-sm" disabled={!profileDirty || profileMutation.isPending}>
                {profileMutation.isPending ? <Spinner /> : <Save className="h-3.5 w-3.5" />} Save profile
              </button>
            </div>
          </form>
        </section>

        {/* password */}
        <section className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Change password</h3>
              <p className="text-xs text-muted">At least 10 characters with upper and lower case letters and a number.</p>
            </div>
          </div>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              passwordMutation.mutate();
            }}
          >
            {passwordError ? <InlineError>{passwordError}</InlineError> : null}
            <Field label="Current password" htmlFor="pw-current" error={passwordErr('currentPassword')} required>
              <input id="pw-current" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="input" autoComplete="current-password" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" htmlFor="pw-new" error={passwordErr('newPassword')} required>
                <input id="pw-new" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="input" autoComplete="new-password" />
              </Field>
              <Field label="Confirm new password" htmlFor="pw-confirm" error={passwordErr('confirmPassword')} required>
                <input id="pw-confirm" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="input" autoComplete="new-password" />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-accent" /> Changing your password signs out all other sessions.
              </p>
              <button type="submit" className="btn-primary btn-sm" disabled={passwordMutation.isPending || !currentPassword || !newPassword}>
                {passwordMutation.isPending ? <Spinner /> : <KeyRound className="h-3.5 w-3.5" />} Update password
              </button>
            </div>
          </form>
        </section>

        {/* sessions */}
        <section className="admin-card p-5 sm:p-6 xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent">
                <MonitorSmartphone className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Active sessions</h3>
                <p className="text-xs text-muted">Every device signed in to your account. Revoke anything you do not recognise.</p>
              </div>
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={() => void sessionsQuery.refetch()} disabled={sessionsQuery.isFetching}>
              {sessionsQuery.isFetching ? <Spinner /> : null} Refresh
            </button>
          </div>

          {sessionsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="skeleton h-16 w-full" />
              ))}
            </div>
          ) : sessionsQuery.isError ? (
            <AdminQueryError error={sessionsQuery.error} onRetry={() => void sessionsQuery.refetch()} />
          ) : sessions.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line/12 px-5 py-10 text-center text-sm text-muted">No active sessions found.</p>
          ) : (
            <ul className="space-y-2.5">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-col gap-3 rounded-2xl border border-line/10 bg-line/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-line/[0.05] text-muted">
                      <Laptop className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
                        {session.isCurrent ? 'This device' : 'Other device'}
                        {session.isCurrent ? <Badge tone="success">Current</Badge> : null}
                      </p>
                      <p className="mt-0.5 max-w-xl break-words text-[11.5px] leading-relaxed text-muted">{session.userAgent ?? 'Unknown user agent'}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted/80">
                        Started {formatDateTime(session.createdAt)} · last used {formatRelative(session.lastUsedAt ?? session.createdAt)} · expires {formatDateTime(session.expiresAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary btn-sm shrink-0 self-start hover:border-danger/40 hover:text-danger sm:self-auto"
                    onClick={() => setRevokeTarget(session)}
                  >
                    <LogOut className="h-3.5 w-3.5" /> Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={revokeTarget?.isCurrent ? 'Revoke this session?' : 'Revoke session?'}
        message={
          revokeTarget?.isCurrent ? (
            <>You are about to sign out <span className="font-medium text-ink">this device</span>. You will need to sign in again to continue.</>
          ) : (
            <>The selected device will be signed out immediately and its refresh token will stop working.</>
          )
        }
        confirmLabel={revokeTarget?.isCurrent ? 'Sign out' : 'Revoke session'}
        destructive
        loading={revokeMutation.isPending}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeTarget && revokeMutation.mutate(revokeTarget)}
      />
    </div>
  );
}
