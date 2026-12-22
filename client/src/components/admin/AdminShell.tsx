import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  BriefcaseBusiness,
  ChartNoAxesColumn,
  Compass,
  ExternalLink,
  FileText,
  FolderKanban,
  FolderTree,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  Package,
  ScrollText,
  SearchCheck,
  Settings,
  Share2,
  Sparkles,
  Terminal,
  UserRound,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Permission } from '@portfolio/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { cn, initials } from '@/lib/utils';
import { PageLoader, Spinner } from '@/components/ui';
import { toast } from 'sonner';
import type { MessageListResponse } from '@/types/api';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  badge?: 'messages';
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: '/admin/analytics', label: 'Analytics', icon: ChartNoAxesColumn, permission: 'analytics.view' },
    ],
  },
  {
    title: 'Content',
    items: [
      { to: '/admin/content', label: 'Content blocks', icon: FileText, permission: 'content.read' },
      { to: '/admin/projects', label: 'Projects', icon: FolderKanban, permission: 'content.read' },
      { to: '/admin/applications', label: 'Applications', icon: Package, permission: 'content.read' },
      { to: '/admin/commands', label: 'Commands', icon: Terminal, permission: 'content.read' },
      { to: '/admin/command-categories', label: 'Command categories', icon: FolderTree, permission: 'content.read' },
      { to: '/admin/blog', label: 'Blog', icon: Newspaper, permission: 'content.read' },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree, permission: 'content.read' },
      { to: '/admin/skills', label: 'Skills', icon: Wrench, permission: 'content.read' },
      { to: '/admin/experience', label: 'Experience', icon: BriefcaseBusiness, permission: 'content.read' },
      { to: '/admin/education', label: 'Education', icon: GraduationCap, permission: 'content.read' },
      { to: '/admin/certificates', label: 'Certificates', icon: Award, permission: 'content.read' },
      { to: '/admin/media', label: 'Media', icon: ImageIcon, permission: 'content.read' },
      { to: '/admin/messages', label: 'Messages', icon: Mail, permission: 'messages.manage', badge: 'messages' },
    ],
  },
  {
    title: 'Site',
    items: [
      { to: '/admin/seo', label: 'SEO', icon: SearchCheck, permission: 'content.read' },
      { to: '/admin/navigation', label: 'Navigation', icon: Compass, permission: 'content.read' },
      { to: '/admin/social-links', label: 'Social links', icon: Share2, permission: 'content.read' },
      { to: '/admin/translations', label: 'Translations', icon: Languages, permission: 'content.read' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/admin/users', label: 'Users', icon: Users, permission: 'users.manage' },
      { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText, permission: 'audit.view' },
      { to: '/admin/profile', label: 'My profile', icon: UserRound },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(permission)) {
    return (
      <div className="admin-card mx-auto max-w-lg p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <X className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-semibold text-ink">Access restricted</h1>
        <p className="mt-2 text-sm text-muted">Your role does not include permission for this section. Contact a Super Admin if you need access.</p>
        <Link to="/admin/dashboard" className="btn-secondary btn-sm mt-5">
          Back to dashboard
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/admin/dashboard" className="flex items-center gap-2.5">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent text-accent-ink">
        <svg viewBox="0 0 32 32" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
          <path d="M5 26 L16 5 L27 26 H22.2 L16 14.4 L9.8 26 Z" fill="currentColor" />
          <rect x="13" y="21" width="6" height="2.4" fill="currentColor" />
        </svg>
      </span>
      {!compact ? (
        <span className="leading-none">
          <span className="block font-display text-[15px] font-semibold tracking-tight text-ink">Portfolio CMS</span>
          <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted">Control room</span>
        </span>
      ) : null}
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { admin, can, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);

  const messagesQuery = useQuery({
    queryKey: ['admin', 'messages', 'unread-count'],
    queryFn: () => api.get<MessageListResponse>('/admin/messages?limit=1&filter=unread', { auth: true }),
    enabled: can('messages.manage'),
    refetchInterval: 60_000,
  });
  const unread = messagesQuery.data?.unread ?? 0;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      queryClient.clear();
      toast.success('Signed out');
      navigate('/admin/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-line/[0.08] px-5">
        <BrandMark />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Admin navigation">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((item) => !item.permission || can(item.permission));
          if (visible.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="px-3 pb-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted/70">{group.title}</p>
              <div className="space-y-0.5">
                {visible.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors',
                        isActive ? 'bg-accent/12 text-accent' : 'text-muted hover:bg-line/[0.04] hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-accent' : 'text-muted group-hover:text-ink')} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge === 'messages' && unread > 0 ? (
                          <span className="rounded-full bg-accent px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none text-accent-ink">
                            {unread > 99 ? '99+' : unread}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line/[0.08] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line/12 bg-accent/15 font-display text-xs font-bold text-accent">
            {admin?.avatarUrl ? <img src={admin.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(admin?.name ?? 'A')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{admin?.name}</p>
            <p className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">{admin?.role.replace('_', ' ')}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="icon-btn h-8 w-8 shrink-0 border-transparent"
            title="Sign out"
            aria-label="Sign out"
          >
            {loggingOut ? <Spinner /> : <LogOut className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell() {
  const { admin, status, can } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = useMemo(() => ALL_ITEMS.find((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)), [location.pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.title = `${current?.label ?? 'Admin'} — Portfolio CMS`;
  }, [current]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <PageLoader label="Checking your session…" />
      </div>
    );
  }
  if (status === 'guest' || !admin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] border-r border-line/[0.08] bg-surface/60 backdrop-blur-xl lg:block">
        <SidebarContent />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              className="absolute inset-y-0 left-0 w-[280px] border-r border-line/10 bg-surface shadow-panel"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'tween', duration: 0.22 }}
              onClick={(event) => event.stopPropagation()}
            >
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line/[0.08] bg-bg/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="icon-btn h-9 w-9 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted">Admin / {current?.label ?? 'Workspace'}</p>
              <h1 className="truncate font-display text-[17px] font-semibold tracking-tight text-ink">{current?.label ?? 'Workspace'}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {can('messages.manage') ? (
              <Link to="/admin/messages" className="icon-btn relative h-9 w-9" aria-label="Unread messages">
                <Bell className="h-4 w-4" />
              </Link>
            ) : null}
            <Link to="/" target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm hidden sm:inline-flex">
              <ExternalLink className="h-3.5 w-3.5" /> View site
            </Link>
            <Link to="/admin/profile" className="hidden items-center gap-2 rounded-full border border-line/12 py-1 pl-1 pr-3 transition-colors hover:border-line/30 sm:inline-flex">
              <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-accent/15 font-display text-[10px] font-bold text-accent">
                {admin.avatarUrl ? <img src={admin.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(admin.name)}
              </span>
              <span className="max-w-[120px] truncate text-xs font-medium text-ink">{admin.name}</span>
            </Link>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageLoader label="Loading workspace…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/* Small reusable page-level header for admin pages */
export function AdminHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-ink">
          <Sparkles className="hidden h-4 w-4 text-accent sm:block" /> {title}
        </h2>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Maps API errors to a readable message. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = Object.entries(error.fieldErrors);
    if (fields.length > 0) return fields.map(([field, messages]) => `${field}: ${messages[0]}`).join(' · ');
    return error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}

export function AdminQueryError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="admin-card flex flex-col items-center gap-3 p-8 text-center">
      <p className="text-sm text-danger">{errorMessage(error)}</p>
      {onRetry ? (
        <button type="button" className="btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
