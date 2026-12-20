import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Field, InlineError, Spinner } from '@/components/ui';
import type { SetupStatus } from '@/types/api';

function AuthShell({ children, eyebrow, title, description }: { children: React.ReactNode; eyebrow: string; title: string; description: string }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-10">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(65%_65%_at_50%_35%,black,transparent)]" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-accent/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-20 h-[420px] w-[420px] rounded-full bg-accent/10 blur-[120px]" />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative grid w-full max-w-4xl overflow-hidden rounded-[28px] border border-line/12 bg-surface shadow-panel md:grid-cols-[0.9fr_1.1fr]"
      >
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line/[0.08] bg-gradient-to-br from-accent/[0.16] via-surface to-surface p-8 md:flex">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-ink">
                <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
                  <path d="M5 26 L16 5 L27 26 H22.2 L16 14.4 L9.8 26 Z" fill="currentColor" />
                  <rect x="13" y="21" width="6" height="2.4" fill="currentColor" />
                </svg>
              </span>
              <span className="font-display text-base font-semibold tracking-tight text-ink">Portfolio CMS</span>
            </Link>
            <p className="eyebrow mt-14">Studio access</p>
            <h2 className="display-title mt-4 text-balance text-4xl leading-[1.06]">
              Everything on your site, <span className="text-accent">under control.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              Edit content, publish projects and applications, manage download mirrors, read messages and follow real traffic — from one calm workspace.
            </p>
          </div>
          <div className="relative space-y-3 text-xs text-muted">
            {['Role-based access for your team', 'HttpOnly sessions with CSRF protection', 'Full audit trail of every change'].map((line) => (
              <div key={line} className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
                {line}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display-title mt-3 text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
          <div className="mt-7">{children}</div>
          <div className="mt-7 border-t border-line/[0.08] pt-4">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to website
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete = 'current-password',
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="input pr-11"
        required
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted hover:text-ink"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AdminLoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const setupQuery = useQuery({
    queryKey: ['auth', 'setup-status'],
    queryFn: () => api.get<SetupStatus>('/auth/setup-status'),
    staleTime: 60_000,
  });

  const from = (location.state as { from?: string } | null)?.from;
  if (status === 'authenticated') return <Navigate to={from && from.startsWith('/admin') && !from.startsWith('/admin/login') ? from : '/admin/dashboard'} replace />;
  if (setupQuery.data?.needsSetup) return <Navigate to="/admin/setup" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const admin = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${admin.name.split(' ')[0]}`);
      navigate(from && from.startsWith('/admin') && !from.startsWith('/admin/login') ? from : '/admin/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell eyebrow="Welcome back" title="Sign in to the CMS" description="Use your administrator account to manage the website.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error ? <InlineError>{error}</InlineError> : null}
        <Field label="Email address" htmlFor="login-email" error={fieldErrors.email?.[0]} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
              className="input pl-10"
              required
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="login-password" error={fieldErrors.password?.[0]} required>
          <PasswordInput id="login-password" value={password} onChange={setPassword} placeholder="Your password" />
        </Field>
        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? (
            <>
              <Spinner /> Signing in…
            </>
          ) : (
            <>
              Sign in <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
        <p className="text-center text-xs leading-relaxed text-muted">
          Sessions are protected with an HttpOnly cookie. Repeated failed attempts are rate limited.
        </p>
      </form>
      <div className="mt-4 space-y-1.5 rounded-xl border border-line/10 bg-line/[0.03] p-3.5 text-[11.5px] leading-relaxed text-muted">
        <p className="flex items-center gap-2 font-medium text-ink">
          <KeyRound className="h-3.5 w-3.5 text-accent" /> First time here?
        </p>
        <p>
          Run <code className="rounded bg-line/10 px-1 py-0.5 font-mono text-[10.5px] text-accent">npm run admin:create</code> to create an account, or open{' '}
          <Link to="/admin/setup" className="text-accent hover:underline">
            first-time setup
          </Link>{' '}
          when no administrator exists yet.
        </p>
      </div>
    </AuthShell>
  );
}

export function AdminSetupPage() {
  const { status, setup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  const setupQuery = useQuery({
    queryKey: ['auth', 'setup-status'],
    queryFn: () => api.get<SetupStatus>('/auth/setup-status'),
    staleTime: 0,
  });

  if (status === 'authenticated') return <Navigate to="/admin/dashboard" replace />;

  const needsSetup = setupQuery.data?.needsSetup ?? false;
  const setupEnabled = setupQuery.data?.setupEnabled ?? false;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const admin = await setup({ name: name.trim(), email: email.trim(), password, setupToken: setupToken.trim() });
      toast.success(`Owner account created for ${admin.email}`);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Setup failed');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="First-time setup"
      title="Create the owner account"
      description="This one-time form creates the Super Admin account. It only works while the CMS has no administrators."
    >
      {setupQuery.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> Checking setup status…
        </div>
      ) : !needsSetup ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm leading-relaxed text-warn">
            Setup is already complete — an administrator account exists. Sign in instead, or create additional accounts from the Users section.
          </div>
          <Link to="/admin/login" className="btn-primary w-full">
            Go to sign in <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : !setupEnabled ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-danger/25 bg-danger/10 p-4 text-sm leading-relaxed text-danger">
            First-time setup is disabled because <code className="font-mono text-xs">SETUP_TOKEN</code> is not configured on the server. Add it to <code className="font-mono text-xs">.env</code> and restart, or run{' '}
            <code className="font-mono text-xs">npm run admin:create</code>.
          </div>
          <Link to="/admin/login" className="btn-secondary w-full">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error ? <InlineError>{error}</InlineError> : null}
          <Field label="Full name" htmlFor="setup-name" error={fieldErrors.name?.[0]} required>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="setup-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" className="input pl-10" required />
            </div>
          </Field>
          <Field label="Email address" htmlFor="setup-email" error={fieldErrors.email?.[0]} required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="setup-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="owner@example.com" autoComplete="username" className="input pl-10" required />
            </div>
          </Field>
          <Field
            label="Password"
            htmlFor="setup-password"
            error={fieldErrors.password?.[0]}
            hint="At least 12 characters with upper and lower case letters and a number."
            required
          >
            <PasswordInput id="setup-password" value={password} onChange={setPassword} placeholder="Strong unique password" autoComplete="new-password" />
          </Field>
          <Field
            label="Setup token"
            htmlFor="setup-token"
            error={fieldErrors.setupToken?.[0]}
            hint="The value of SETUP_TOKEN from the server environment (.env)."
            required
          >
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="setup-token" value={setupToken} onChange={(event) => setSetupToken(event.target.value)} placeholder="SETUP_TOKEN" autoComplete="off" className="input pl-10 font-mono text-xs" required />
            </div>
          </Field>
          <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
            {submitting ? (
              <>
                <Spinner /> Creating account…
              </>
            ) : (
              <>
                Create owner account <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
