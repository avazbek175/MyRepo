import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Download,
  Eye,
  FileText,
  FolderKanban,
  Mail,
  MessageSquareText,
  Package,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatNumber, formatRelative, providerLabel, platformLabel } from '@/lib/utils';
import { Badge, PageLoader } from '@/components/ui';
import { AdminHeader, AdminQueryError } from '@/components/admin/AdminShell';
import type { DashboardStats } from '@/types/api';

const CHART = {
  accent: 'rgb(var(--c-accent))',
  grid: 'rgb(var(--c-line) / 0.08)',
  muted: 'rgb(var(--c-muted))',
};

export default function DashboardPage() {
  const { admin, can } = useAuth();
  const query = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get<DashboardStats>('/admin/dashboard', { auth: true }),
    refetchInterval: 60_000,
  });

  if (query.isLoading) return <PageLoader label="Loading dashboard…" />;
  if (query.isError || !query.data) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const { stats, traffic, recentMessages, recentDownloads, popularApplications, recentActivity } = query.data;
  const activeAppCount = popularApplications.filter((a) => a.published).length;

  const kpis = [
    { label: 'Total visits', value: stats.totalVisits, hint: `${formatNumber(stats.visitsToday)} today`, icon: Eye, tone: 'text-accent bg-accent/12' },
    { label: 'Unique visitors · 30d', value: stats.uniqueVisitors30d, hint: 'Anonymous, cookie-based', icon: Users, tone: 'text-info bg-info/10' },
    { label: 'Total downloads', value: stats.totalDownloads, hint: `${formatNumber(stats.downloads30d)} in 30 days · ${formatNumber(stats.downloadsToday)} today`, icon: Download, tone: 'text-success bg-success/10' },
    { label: 'Unread messages', value: stats.unreadMessages, hint: `${formatNumber(stats.totalMessages)} total`, icon: Mail, tone: 'text-warn bg-warn/10' },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        title={`Welcome back, ${admin?.name.split(' ')[0] ?? 'there'}`}
        description="A live snapshot of traffic, downloads and inbox activity. All figures come straight from the database."
        actions={
          can('content.write') ? (
            <>
              <Link to="/admin/projects" className="btn-secondary btn-sm">
                <FolderKanban className="h-3.5 w-3.5" /> Projects
              </Link>
              <Link to="/admin/applications" className="btn-primary btn-sm">
                <Package className="h-3.5 w-3.5" /> Applications
              </Link>
            </>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="admin-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{kpi.label}</p>
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${kpi.tone}`}>
                <kpi.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">{formatNumber(kpi.value)}</p>
            <p className="mt-1 text-[11.5px] text-muted">{kpi.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Published projects', value: stats.publishedProjects, total: stats.totalProjects, icon: FolderKanban },
          { label: 'Published applications', value: stats.publishedApplications, total: stats.totalApplications, icon: Package },
          { label: 'Published articles', value: stats.publishedPosts, total: stats.publishedPosts + stats.draftPosts, icon: FileText },
          { label: 'Media files', value: stats.mediaCount, total: stats.mediaCount, icon: Activity },
        ].map((item) => (
          <div key={item.label} className="admin-card flex items-center gap-4 px-5 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line/10 bg-line/[0.03] text-muted">
              <item.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted">{item.label}</p>
              <p className="mt-0.5 font-display text-lg font-semibold text-ink">
                {formatNumber(item.value)}
                <span className="ml-1 font-sans text-xs font-normal text-muted">/ {formatNumber(item.total)}</span>
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Traffic — last 14 days</h3>
              <p className="mt-0.5 text-xs text-muted">Page views and unique visitors per day</p>
            </div>
            <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Views</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-info" /> Visitors</span>
            </div>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={traffic} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="views-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="visitors-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={{ fill: CHART.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: CHART.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#121417', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: '#9aa097' }}
                />
                <Area type="monotone" dataKey="views" stroke={CHART.accent} strokeWidth={2} fill="url(#views-gradient)" />
                <Area type="monotone" dataKey="visitors" stroke="#60a5fa" strokeWidth={2} fill="url(#visitors-gradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="admin-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Most downloaded apps</h3>
            <TrendingUp className="h-4 w-4 text-accent" />
          </div>
          {popularApplications.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No applications yet.</p>
          ) : (
            <ol className="space-y-3">
              {popularApplications.slice(0, 5).map((app, index) => (
                <li key={app.id} className="flex items-center gap-3 rounded-xl border border-line/[0.07] px-3 py-2.5">
                  <span className="w-5 shrink-0 font-mono text-[11px] text-muted">{String(index + 1).padStart(2, '0')}</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-line/[0.06] font-display text-xs font-bold text-accent">
                    {app.logoUrl ? <img src={app.logoUrl} alt="" className="h-full w-full object-cover" /> : app.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{app.name}</p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                      {formatNumber(app.downloadsCount)} downloads · {formatNumber(app.views)} views
                    </p>
                  </div>
                  {!app.published ? <Badge tone="warn">Draft</Badge> : null}
                </li>
              ))}
            </ol>
          )}
          {activeAppCount > 0 ? (
            <Link to="/admin/analytics" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
              Open full analytics <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="admin-card flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
              <MessageSquareText className="h-4 w-4 text-accent" /> Recent messages
            </h3>
            {can('messages.manage') ? (
              <Link to="/admin/messages" className="text-xs font-medium text-accent hover:underline">
                Inbox
              </Link>
            ) : null}
          </div>
          {recentMessages.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-8 text-sm text-muted">No messages yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentMessages.slice(0, 5).map((message) => (
                <li key={message.id} className="rounded-xl border border-line/[0.07] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{message.subject}</p>
                    {!message.isRead ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" /> : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {message.name} · {message.email}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted/80">{formatRelative(message.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="admin-card flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
              <Download className="h-4 w-4 text-accent" /> Recent downloads
            </h3>
            {can('analytics.view') ? (
              <Link to="/admin/analytics" className="text-xs font-medium text-accent hover:underline">
                Analytics
              </Link>
            ) : null}
          </div>
          {recentDownloads.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-8 text-sm text-muted">No downloads recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentDownloads.slice(0, 5).map((item) => (
                <li key={item.id} className="rounded-xl border border-line/[0.07] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{item.application}</p>
                    {item.isAdminPreview ? <Badge tone="warn">Preview</Badge> : <Badge tone="accent">{providerLabel(item.provider)}</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {item.source ?? 'Unknown mirror'} · {platformLabel(item.platform)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted/80">{formatRelative(item.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="admin-card flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink">
              <Activity className="h-4 w-4 text-accent" /> Recent activity
            </h3>
            {can('audit.view') ? (
              <Link to="/admin/audit-logs" className="text-xs font-medium text-accent hover:underline">
                Audit log
              </Link>
            ) : null}
          </div>
          {recentActivity.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-8 text-sm text-muted">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentActivity.slice(0, 5).map((item) => (
                <li key={item.id} className="rounded-xl border border-line/[0.07] p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug text-ink">{item.summary ?? `${item.action} ${item.entityType}`}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted/80">
                        {item.admin?.name ?? 'System'} · {formatRelative(item.createdAt)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
