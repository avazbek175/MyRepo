import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Download, Eye, Globe2, MousePointerClick, Smartphone, TrendingUp, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { formatNumber, formatRelative, platformLabel, providerLabel, cn } from '@/lib/utils';
import { Badge, PageLoader } from '@/components/ui';
import { AdminHeader, AdminQueryError } from '@/components/admin/AdminShell';
import type { AnalyticsOverview } from '@/types/api';

const RANGES = [7, 14, 30, 90];
const PIE_COLORS = ['rgb(var(--c-accent))', '#60a5fa', '#f59e0b', '#f472b6', '#34d399', '#a78bfa'];
const tooltipStyle = { background: '#121417', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 12 };

function Delta({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 && current === 0) return <span className="font-mono text-[10.5px] text-muted">— no change</span>;
  if (previous === 0) return <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-success"><ArrowUpRight className="h-3 w-3" /> new</span>;
  const change = ((current - previous) / previous) * 100;
  const up = change >= 0;
  return (
    <span className={cn('inline-flex items-center gap-1 font-mono text-[10.5px]', up ? 'text-success' : 'text-danger')}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? '+' : ''}
      {change.toFixed(1)}% vs previous period
    </span>
  );
}

function ChartCard({ title, subtitle, children, className }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('admin-card p-5 sm:p-6', className)}>
      <div className="mb-5">
        <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <p className="flex h-[220px] items-center justify-center rounded-2xl border border-dashed border-line/12 text-sm text-muted">{text}</p>;
}

function BreakdownPie({ title, subtitle, data }: { title: string; subtitle: string; data: { name: string; value: number }[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <ChartCard title={title} subtitle={subtitle}>
      {data.length === 0 || total === 0 ? (
        <EmptyHint text="No data for this period yet." />
      ) : (
        <div className="grid items-center gap-4 sm:grid-cols-[160px_1fr]">
          <div className="h-[160px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={44} outerRadius={72} paddingAngle={3} stroke="none">
                  {data.map((entry, index) => (
                    <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#9aa097' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-2">
            {data.map((entry, index) => (
              <li key={entry.name} className="flex items-center gap-2.5 text-xs">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="min-w-0 flex-1 truncate text-ink/85">{entry.name}</span>
                <span className="font-mono text-[10.5px] text-muted">
                  {formatNumber(entry.value)} · {Math.round((entry.value / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const query = useQuery({
    queryKey: ['admin', 'analytics', days],
    queryFn: () => api.get<AnalyticsOverview>(`/admin/analytics/overview?days=${days}`, { auth: true }),
    placeholderData: (previous) => previous,
  });

  if (query.isLoading) return <PageLoader label="Crunching analytics…" />;
  if (query.isError || !query.data) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const data = query.data;
  const { totals, timeseries, topPages, topApplications, topSources, devices, browsers, operatingSystems, referrers, recentDownloads } = data;

  const kpis = [
    { label: 'Page views', value: totals.pageViews, previous: totals.prevPageViews, icon: Eye, tone: 'text-accent bg-accent/12' },
    { label: 'Unique visitors', value: totals.uniqueVisitors, previous: totals.prevUniqueVisitors, icon: Users, tone: 'text-info bg-info/10' },
    { label: 'Downloads', value: totals.downloads, previous: totals.prevDownloads, icon: Download, tone: 'text-success bg-success/10' },
    {
      label: 'Downloads / 1k views',
      value: totals.pageViews > 0 ? Math.round((totals.downloads / totals.pageViews) * 1000 * 10) / 10 : 0,
      previous: totals.prevPageViews > 0 ? Math.round((totals.prevDownloads / totals.prevPageViews) * 1000 * 10) / 10 : 0,
      icon: TrendingUp,
      tone: 'text-warn bg-warn/10',
    },
  ];

  const maxPageViews = Math.max(1, ...topPages.map((page) => page.views));

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Analytics"
        description="First-party, privacy-friendly traffic and download analytics. No raw IP addresses are stored — visitors are counted with an anonymous hashed cookie. Admin previews never count as downloads."
        actions={
          <div className="flex gap-1 rounded-xl border border-line/10 bg-line/[0.03] p-1">
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setDays(range)}
                className={cn(
                  'rounded-lg px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition-colors',
                  days === range ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {range}d
              </button>
            ))}
          </div>
        }
      />

      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
        Period: {data.range.days} days · {data.range.from.slice(0, 10)} → {data.range.to.slice(0, 10)}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="admin-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{kpi.label}</p>
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', kpi.tone)}>
                <kpi.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">{formatNumber(kpi.value)}</p>
            <div className="mt-1.5">
              <Delta current={kpi.value} previous={kpi.previous} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard title="Traffic over time" subtitle="Page views and unique visitors per day">
          {timeseries.length === 0 ? (
            <EmptyHint text="No traffic recorded in this period." />
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeseries} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="analytics-views" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--c-accent))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="rgb(var(--c-accent))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="analytics-visitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line) / 0.08)" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#9aa097' }} />
                  <Area type="monotone" dataKey="views" name="Views" stroke="rgb(var(--c-accent))" strokeWidth={2} fill="url(#analytics-views)" />
                  <Area type="monotone" dataKey="visitors" name="Visitors" stroke="#60a5fa" strokeWidth={2} fill="url(#analytics-visitors)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Downloads over time" subtitle="Real downloads per day (previews excluded)">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeseries} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line) / 0.08)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fill: 'rgb(var(--c-muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#9aa097' }} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="downloads" name="Downloads" fill="rgb(var(--c-accent))" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <BreakdownPie title="Devices" subtitle="Desktop, mobile and tablet share" data={devices} />
        <BreakdownPie title="Browsers" subtitle="Top browser families" data={browsers} />
        <BreakdownPie title="Operating systems" subtitle="Visitor platforms" data={operatingSystems} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Top pages" subtitle="Most viewed public routes">
          {topPages.length === 0 ? (
            <EmptyHint text="No page views yet." />
          ) : (
            <ul className="space-y-3">
              {topPages.map((page) => (
                <li key={page.path}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate font-mono text-[11.5px] text-ink/85">{page.path}</span>
                    <span className="shrink-0 font-mono text-[10.5px] text-muted">{formatNumber(page.views)} views</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/[0.07]">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (page.views / maxPageViews) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard title="Referrers" subtitle="External sites that sent visitors (host only)">
          {referrers.length === 0 ? (
            <EmptyHint text="No external referrers recorded in this period." />
          ) : (
            <ul className="space-y-2.5">
              {referrers.map((referrer) => (
                <li key={referrer.host} className="flex items-center gap-3 rounded-xl border border-line/[0.07] px-3.5 py-2.5">
                  <Globe2 className="h-4 w-4 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-ink/85">{referrer.host}</span>
                  <span className="font-mono text-[10.5px] text-muted">{formatNumber(referrer.value)} visits</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Most downloaded applications" subtitle="Views versus completed download resolutions">
          {topApplications.length === 0 ? (
            <EmptyHint text="No applications yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line/[0.08]">
                    <th className="table-th">Application</th>
                    <th className="table-th text-right">Views</th>
                    <th className="table-th text-right">Downloads</th>
                  </tr>
                </thead>
                <tbody>
                  {topApplications.map((app) => (
                    <tr key={app.id} className="border-b border-line/[0.05] last:border-0">
                      <td className="table-td">
                        <p className="font-medium text-ink">{app.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">/{app.slug}</p>
                      </td>
                      <td className="table-td text-right font-mono text-[11.5px] text-muted">{formatNumber(app.views)}</td>
                      <td className="table-td text-right font-mono text-[11.5px] font-semibold text-accent">{formatNumber(app.downloads)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Mirror performance" subtitle="Downloads per source across providers">
          {topSources.length === 0 ? (
            <EmptyHint text="No downloads recorded yet." />
          ) : (
            <ul className="space-y-2.5">
              {topSources.map((source) => (
                <li key={source.sourceId} className="flex items-center gap-3 rounded-xl border border-line/[0.07] px-3.5 py-2.5">
                  <MousePointerClick className="h-4 w-4 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{source.label}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                      {source.application} · {providerLabel(source.provider as never)}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-accent">{formatNumber(source.downloads)}</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Recent download events" subtitle="Latest resolutions, including admin previews (flag only, never counted)">
        {recentDownloads.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Smartphone className="h-6 w-6 text-muted/60" />
            <p className="text-sm text-muted">No download events recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08]">
                  <th className="table-th">Application</th>
                  <th className="table-th">Mirror</th>
                  <th className="table-th">Provider</th>
                  <th className="table-th">Platform</th>
                  <th className="table-th">Type</th>
                  <th className="table-th text-right">When</th>
                </tr>
              </thead>
              <tbody>
                {recentDownloads.map((event) => (
                  <tr key={event.id} className="border-b border-line/[0.05] last:border-0">
                    <td className="table-td font-medium text-ink">{event.application}</td>
                    <td className="table-td text-xs text-muted">{event.source ?? 'Deleted mirror'}</td>
                    <td className="table-td text-xs text-muted">{event.provider ? providerLabel(event.provider as never) : '—'}</td>
                    <td className="table-td text-xs text-muted">{event.platform ? platformLabel(event.platform as never) : '—'}</td>
                    <td className="table-td">{event.isAdminPreview ? <Badge tone="warn">Admin preview</Badge> : <Badge tone="success">Visitor</Badge>}</td>
                    <td className="table-td text-right font-mono text-[10.5px] text-muted">{formatRelative(event.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
