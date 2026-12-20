import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleHelp,
  Download,
  History,
  Pencil,
  Plus,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DOWNLOAD_PROVIDER_HINTS,
  DOWNLOAD_PROVIDER_LABELS,
  DOWNLOAD_PROVIDERS,
  PLATFORMS,
  PLATFORM_LABELS,
  type DownloadProvider,
  type Platform,
} from '@portfolio/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatBytes, formatDate, cn, providerLabel } from '@/lib/utils';
import { Badge, ConfirmDialog, Field, InlineError, Modal, Spinner, Toggle } from '@/components/ui';
import { FileSizeInput } from './FileSizeInput';
import { errorMessage } from '@/components/admin/AdminShell';
import type {
  AdminApplication,
  AdminDownloadSource,
  ApplicationVersion,
  SourceCheckResult,
} from '@/types/api';

type Tab = 'versions' | 'sources';

interface VersionForm {
  version: string;
  releaseDate: string;
  fileSizeBytes: string;
  isLatest: boolean;
  releaseNotes: string;
}

interface SourceForm {
  label: string;
  provider: DownloadProvider;
  url: string;
  platform: Platform;
  versionId: string;
  isActive: boolean;
  isPrimary: boolean;
  fileSizeBytes: string;
  sortOrder: number;
}

const EMPTY_VERSION: VersionForm = { version: '', releaseDate: '', fileSizeBytes: '', isLatest: false, releaseNotes: '' };

function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function sourceToForm(source: AdminDownloadSource): SourceForm {
  return {
    label: source.label,
    provider: source.provider,
    url: source.url,
    platform: source.platform,
    versionId: source.versionId ?? '',
    isActive: source.isActive,
    isPrimary: source.isPrimary,
    fileSizeBytes: source.fileSizeBytes === null || source.fileSizeBytes === undefined ? '' : String(source.fileSizeBytes),
    sortOrder: source.sortOrder,
  };
}

const EMPTY_SOURCE: SourceForm = {
  label: '',
  provider: 'CUSTOM_URL',
  url: '',
  platform: 'WINDOWS',
  versionId: '',
  isActive: true,
  isPrimary: false,
  fileSizeBytes: '',
  sortOrder: 0,
};

function CheckBadge({ source }: { source: AdminDownloadSource }) {
  if (!source.lastCheckedAt) return <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Not checked</span>;
  if (source.lastCheckStatus === 'OK') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-success" title={source.lastCheckMessage ?? undefined}>
        <CheckCircle2 className="h-3 w-3" /> OK
      </span>
    );
  }
  if (source.lastCheckStatus === 'ERROR') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-danger" title={source.lastCheckMessage ?? undefined}>
        <XCircle className="h-3 w-3" /> Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-warn" title={source.lastCheckMessage ?? undefined}>
      <CircleHelp className="h-3 w-3" /> Unknown
    </span>
  );
}

export function ApplicationManageModal({
  application,
  initialTab = 'sources',
  onClose,
}: {
  application: AdminApplication | null;
  initialTab?: Tab;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const queryClient = useQueryClient();
  const appId = application?.id ?? '';
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, appId]);

  const versionsQuery = useQuery({
    queryKey: ['admin', 'application', appId, 'versions'],
    queryFn: () => api.get<{ items: ApplicationVersion[] }>(`/admin/applications/${appId}/versions`, { auth: true }),
    enabled: Boolean(appId),
  });
  const sourcesQuery = useQuery({
    queryKey: ['admin', 'application', appId, 'sources'],
    queryFn: () => api.get<{ items: AdminDownloadSource[] }>(`/admin/applications/${appId}/sources`, { auth: true }),
    enabled: Boolean(appId),
  });

  const versions = versionsQuery.data?.items ?? [];
  const sources = sourcesQuery.data?.items ?? [];

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'application', appId, 'versions'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'application', appId, 'sources'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['public'] });
  }

  /* ------------------------------ versions ------------------------------ */

  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState<ApplicationVersion | null>(null);
  const [versionForm, setVersionForm] = useState<VersionForm>(EMPTY_VERSION);
  const [versionErrors, setVersionErrors] = useState<Record<string, string[]>>({});
  const [versionError, setVersionError] = useState<string | null>(null);
  const [versionSizeError, setVersionSizeError] = useState<string | null>(null);
  const [deleteVersionTarget, setDeleteVersionTarget] = useState<ApplicationVersion | null>(null);

  function openCreateVersion() {
    setEditingVersion(null);
    setVersionForm(EMPTY_VERSION);
    setVersionErrors({});
    setVersionError(null);
    setVersionSizeError(null);
    setVersionModalOpen(true);
  }

  function openEditVersion(version: ApplicationVersion) {
    setEditingVersion(version);
    setVersionForm({
      version: version.version,
      releaseDate: toDateInput(version.releaseDate),
      fileSizeBytes: version.fileSizeBytes === null || version.fileSizeBytes === undefined ? '' : String(version.fileSizeBytes),
      isLatest: version.isLatest,
      releaseNotes: version.releaseNotes ?? '',
    });
    setVersionErrors({});
    setVersionError(null);
    setVersionSizeError(null);
    setVersionModalOpen(true);
  }

  const saveVersionMutation = useMutation({
    mutationFn: async () => {
      if (versionSizeError) throw new Error(versionSizeError);
      const payload = {
        version: versionForm.version.trim(),
        releaseDate: versionForm.releaseDate || null,
        fileSizeBytes: versionForm.fileSizeBytes === '' ? null : Number(versionForm.fileSizeBytes),
        isLatest: versionForm.isLatest,
        releaseNotes: versionForm.releaseNotes.trim() || null,
      };
      if (editingVersion) {
        return api.put<ApplicationVersion>(`/admin/applications/${appId}/versions/${editingVersion.id}`, payload, { auth: true });
      }
      return api.post<ApplicationVersion>(`/admin/applications/${appId}/versions`, payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editingVersion ? 'Version updated' : 'Version added');
      setVersionModalOpen(false);
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setVersionErrors(error.fieldErrors);
        setVersionError(error.message);
      } else setVersionError(errorMessage(error));
    },
  });

  const deleteVersionMutation = useMutation({
    mutationFn: (versionId: string) => api.delete(`/admin/applications/${appId}/versions/${versionId}`, { auth: true }),
    onSuccess: () => {
      toast.success('Version deleted');
      setDeleteVersionTarget(null);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  /* ------------------------------- sources ------------------------------- */

  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<AdminDownloadSource | null>(null);
  const [sourceForm, setSourceForm] = useState<SourceForm>(EMPTY_SOURCE);
  const [sourceErrors, setSourceErrors] = useState<Record<string, string[]>>({});
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [sourceSizeError, setSourceSizeError] = useState<string | null>(null);
  const [deleteSourceTarget, setDeleteSourceTarget] = useState<AdminDownloadSource | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<SourceCheckResult | null>(null);

  function openCreateSource() {
    setEditingSource(null);
    setSourceForm({ ...EMPTY_SOURCE, sortOrder: sources.length, versionId: versions.find((v) => v.isLatest)?.id ?? '' });
    setSourceErrors({});
    setSourceError(null);
    setSourceSizeError(null);
    setSourceModalOpen(true);
  }

  function openEditSource(source: AdminDownloadSource) {
    setEditingSource(source);
    setSourceForm(sourceToForm(source));
    setSourceErrors({});
    setSourceError(null);
    setSourceSizeError(null);
    setSourceModalOpen(true);
  }

  const saveSourceMutation = useMutation({
    mutationFn: async () => {
      if (sourceSizeError) throw new Error(sourceSizeError);
      const payload = {
        label: sourceForm.label.trim(),
        provider: sourceForm.provider,
        url: sourceForm.url.trim(),
        platform: sourceForm.platform,
        versionId: sourceForm.versionId || null,
        isActive: sourceForm.isActive,
        isPrimary: sourceForm.isPrimary,
        fileSizeBytes: sourceForm.fileSizeBytes === '' ? null : Number(sourceForm.fileSizeBytes),
        sortOrder: Number(sourceForm.sortOrder) || 0,
      };
      if (editingSource) {
        return api.put<AdminDownloadSource>(`/admin/applications/${appId}/sources/${editingSource.id}`, payload, { auth: true });
      }
      return api.post<AdminDownloadSource>(`/admin/applications/${appId}/sources`, payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editingSource ? 'Download mirror updated' : 'Download mirror added');
      setSourceModalOpen(false);
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setSourceErrors(error.fieldErrors);
        setSourceError(error.message);
      } else setSourceError(errorMessage(error));
    },
  });

  const deleteSourceMutation = useMutation({
    mutationFn: (sourceId: string) => api.delete(`/admin/applications/${appId}/sources/${sourceId}`, { auth: true }),
    onSuccess: () => {
      toast.success('Download mirror deleted');
      setDeleteSourceTarget(null);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const reorderMutation = useMutation({
    mutationFn: (items: { id: string; sortOrder: number }[]) =>
      api.put(`/admin/applications/${appId}/sources/reorder`, { items }, { auth: true }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function handleCheck(source: AdminDownloadSource) {
    setCheckingId(source.id);
    setCheckResult(null);
    try {
      const result = await api.post<SourceCheckResult>(`/admin/applications/${appId}/sources/${source.id}/check`, undefined, { auth: true });
      setCheckResult(result);
      if (result.status === 'OK') toast.success(`Mirror OK: ${result.message}`);
      else if (result.status === 'ERROR') toast.error(`Mirror error: ${result.message}`);
      else toast.message(`Mirror status unknown: ${result.message}`);
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCheckingId(null);
    }
  }

  function moveSource(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sources.length) return;
    const next = [...sources];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);
    reorderMutation.mutate(next.map((item, i) => ({ id: item.id, sortOrder: i })));
  }

  if (!application) return null;

  const sourceErr = (field: string) => sourceErrors[field]?.[0];
  const versionErr = (field: string) => versionErrors[field]?.[0];

  return (
    <>
      <Modal
        open={Boolean(application)}
        onClose={onClose}
        title={`Manage — ${application.name}`}
        description="Maintain the version history and the download mirrors visitors use to get the app."
        size="xl"
      >
        <div className="mb-5 flex gap-1 rounded-xl border border-line/10 bg-line/[0.03] p-1">
          <button
            type="button"
            onClick={() => setTab('sources')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium transition-colors',
              tab === 'sources' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
            )}
          >
            <Server className="h-4 w-4" /> Download mirrors
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">{sources.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium transition-colors',
              tab === 'versions' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
            )}
          >
            <History className="h-4 w-4" /> Versions
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">{versions.length}</span>
          </button>
        </div>

        {tab === 'sources' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12.5px] leading-relaxed text-muted">
                Mirrors are grouped by platform. Mark one mirror per platform as primary. Links are validated for each provider and checked on save.
              </p>
              {canWrite ? (
                <button type="button" className="btn-primary btn-sm" onClick={openCreateSource} data-testid="add-source-button">
                  <Plus className="h-3.5 w-3.5" /> Add mirror
                </button>
              ) : null}
            </div>

            {checkResult ? (
              <div
                className={cn(
                  'flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed',
                  checkResult.status === 'OK'
                    ? 'border-success/25 bg-success/10 text-success'
                    : checkResult.status === 'ERROR'
                      ? 'border-danger/25 bg-danger/10 text-danger'
                      : 'border-warn/25 bg-warn/10 text-warn',
                )}
              >
                <span>
                  <span className="font-semibold">Last check: {checkResult.status}</span> — {checkResult.message}
                </span>
                <button type="button" onClick={() => setCheckResult(null)} aria-label="Dismiss check result">
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            {sourcesQuery.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="skeleton h-20 w-full" />
                ))}
              </div>
            ) : sources.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line/15 px-5 py-12 text-center">
                <Server className="mx-auto h-7 w-7 text-muted" />
                <p className="mt-3 font-display text-base font-semibold text-ink">No download mirrors yet</p>
                <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted">
                  Until a mirror is active, the public download panel shows “No download links yet”. Add at least one mirror per platform you support.
                </p>
                {canWrite ? (
                  <button type="button" className="btn-primary btn-sm mt-5" onClick={openCreateSource}>
                    <Plus className="h-3.5 w-3.5" /> Add first mirror
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {sources.map((source, index) => {
                  const isBusy = checkingId === source.id;
                  return (
                    <li key={source.id} className="rounded-2xl border border-line/10 bg-line/[0.02] p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ink">{source.label}</span>
                            <Badge tone="accent">{source.platform}</Badge>
                            {source.isPrimary ? <Badge tone="success">Primary</Badge> : null}
                            {!source.isActive ? <Badge tone="warn">Inactive</Badge> : null}
                            {source.version ? <Badge>v{source.version.version}</Badge> : null}
                          </div>
                          <p className="mt-1.5 truncate font-mono text-[11px] text-muted" title={source.url}>
                            {providerLabel(source.provider)} · {source.url}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                            <CheckBadge source={source} />
                            {source.fileSizeBytes ? <span>{formatBytes(source.fileSizeBytes, 'en')}</span> : null}
                            {source.lastCheckedAt ? <span>Checked {formatDate(source.lastCheckedAt)}</span> : null}
                          </div>
                          {source.lastCheckMessage && source.lastCheckStatus !== 'OK' ? (
                            <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-warn">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {source.lastCheckMessage}
                            </p>
                          ) : null}
                        </div>
                        {canWrite ? (
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              className="icon-btn h-8 w-8"
                              title="Move up"
                              aria-label="Move mirror up"
                              disabled={index === 0 || reorderMutation.isPending}
                              onClick={() => moveSource(index, -1)}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn h-8 w-8"
                              title="Move down"
                              aria-label="Move mirror down"
                              disabled={index === sources.length - 1 || reorderMutation.isPending}
                              onClick={() => moveSource(index, 1)}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn h-8 w-8 hover:border-accent/40 hover:text-accent"
                              title="Check mirror"
                              aria-label={`Check mirror ${source.label}`}
                              disabled={isBusy}
                              onClick={() => void handleCheck(source)}
                              data-testid={`check-source-${source.id}`}
                            >
                              {isBusy ? <Spinner /> : <Activity className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              className="icon-btn h-8 w-8"
                              title="Edit mirror"
                              aria-label={`Edit mirror ${source.label}`}
                              onClick={() => openEditSource(source)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                              title="Delete mirror"
                              aria-label={`Delete mirror ${source.label}`}
                              onClick={() => setDeleteSourceTarget(source)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12.5px] leading-relaxed text-muted">
                Versions power the public version history and let each mirror target a specific release. Marking a version as latest also updates the application&apos;s current version.
              </p>
              {canWrite ? (
                <button type="button" className="btn-primary btn-sm" onClick={openCreateVersion} data-testid="add-version-button">
                  <Plus className="h-3.5 w-3.5" /> Add version
                </button>
              ) : null}
            </div>

            {versionsQuery.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 2 }).map((_, index) => (
                  <div key={index} className="skeleton h-20 w-full" />
                ))}
              </div>
            ) : versions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line/15 px-5 py-12 text-center">
                <History className="mx-auto h-7 w-7 text-muted" />
                <p className="mt-3 font-display text-base font-semibold text-ink">No versions recorded</p>
                <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted">
                  Add release versions with notes and dates. The first version is automatically marked as the latest release.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {versions.map((version) => (
                  <li key={version.id} className="flex flex-col gap-3 rounded-2xl border border-line/10 bg-line/[0.02] p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-semibold text-ink">v{version.version}</span>
                        {version.isLatest ? <Badge tone="accent">Latest</Badge> : null}
                        {version.releaseDate ? <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{formatDate(version.releaseDate)}</span> : null}
                        {version.fileSizeBytes ? <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{formatBytes(version.fileSizeBytes, 'en')}</span> : null}
                      </div>
                      <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-[12.5px] leading-relaxed text-muted">
                        {version.releaseNotes?.trim() || 'No release notes.'}
                      </p>
                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted/80">
                        {version._count?.downloadSources ?? 0} mirror{(version._count?.downloadSources ?? 0) === 1 ? '' : 's'}
                      </p>
                    </div>
                    {canWrite ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button type="button" className="icon-btn h-8 w-8" title="Edit version" aria-label={`Edit version ${version.version}`} onClick={() => openEditVersion(version)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                          title="Delete version"
                          aria-label={`Delete version ${version.version}`}
                          onClick={() => setDeleteVersionTarget(version)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      {/* ------------------------- version form modal ------------------------- */}
      <Modal
        open={versionModalOpen}
        onClose={() => setVersionModalOpen(false)}
        title={editingVersion ? `Edit version ${editingVersion.version}` : 'Add version'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setVersionModalOpen(false)} disabled={saveVersionMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveVersionMutation.mutate()} disabled={saveVersionMutation.isPending}>
              {saveVersionMutation.isPending ? <Spinner /> : null} {editingVersion ? 'Save version' : 'Add version'}
            </button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            saveVersionMutation.mutate();
          }}
        >
          {versionError ? <InlineError>{versionError}</InlineError> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Version number" htmlFor="version-number" error={versionErr('version')} required hint="Example: 2.4.1">
              <input id="version-number" value={versionForm.version} onChange={(event) => setVersionForm((p) => ({ ...p, version: event.target.value }))} className="input font-mono text-xs" placeholder="1.0.0" />
            </Field>
            <Field label="Release date" htmlFor="version-date" error={versionErr('releaseDate')}>
              <input id="version-date" type="date" value={versionForm.releaseDate} onChange={(event) => setVersionForm((p) => ({ ...p, releaseDate: event.target.value }))} className="input" />
            </Field>
            <Field label="File size" htmlFor="version-size" error={versionErr('fileSizeBytes') ?? versionSizeError ?? undefined} hint="Optional. Shown next to the version.">
              <FileSizeInput
                id="version-size"
                value={versionForm.fileSizeBytes}
                onChange={(bytes) => setVersionForm((p) => ({ ...p, fileSizeBytes: bytes }))}
                onValidationChange={setVersionSizeError}
              />
            </Field>
            <div className="flex items-end pb-1">
              <Toggle id="version-latest" checked={versionForm.isLatest} onChange={(next) => setVersionForm((p) => ({ ...p, isLatest: next }))} label="Latest release" description="Shown as the current version on the site." />
            </div>
          </div>
          <Field label="Release notes" htmlFor="version-notes" error={versionErr('releaseNotes')} hint="Optional. Markdown is supported on the public page.">
            <textarea id="version-notes" rows={6} value={versionForm.releaseNotes} onChange={(event) => setVersionForm((p) => ({ ...p, releaseNotes: event.target.value }))} className="textarea resize-y font-mono text-xs leading-relaxed" placeholder="What changed in this release?" />
          </Field>
        </form>
      </Modal>

      {/* -------------------------- source form modal -------------------------- */}
      <Modal
        open={sourceModalOpen}
        onClose={() => setSourceModalOpen(false)}
        title={editingSource ? `Edit mirror — ${editingSource.label}` : 'Add download mirror'}
        description="The link is validated for the selected provider before it is saved. Direct links are resolved at download time."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setSourceModalOpen(false)} disabled={saveSourceMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveSourceMutation.mutate()} disabled={saveSourceMutation.isPending} data-testid="save-source-button">
              {saveSourceMutation.isPending ? <Spinner /> : <Download className="h-3.5 w-3.5" />} {editingSource ? 'Save mirror' : 'Add mirror'}
            </button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveSourceMutation.mutate();
          }}
        >
          {sourceError ? <InlineError>{sourceError}</InlineError> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" htmlFor="source-label" error={sourceErr('label')} required hint="Shown on the download button, e.g. “Windows installer”.">
              <input id="source-label" value={sourceForm.label} onChange={(event) => setSourceForm((p) => ({ ...p, label: event.target.value }))} className="input" placeholder="Windows installer (64-bit)" />
            </Field>
            <Field label="Platform" htmlFor="source-platform" error={sourceErr('platform')} required>
              <select id="source-platform" value={sourceForm.platform} onChange={(event) => setSourceForm((p) => ({ ...p, platform: event.target.value as Platform }))} className="select">
                {PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>
                    {PLATFORM_LABELS[platform]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Provider" htmlFor="source-provider" error={sourceErr('provider')} required>
              <select
                id="source-provider"
                value={sourceForm.provider}
                onChange={(event) => setSourceForm((p) => ({ ...p, provider: event.target.value as DownloadProvider }))}
                className="select"
              >
                {DOWNLOAD_PROVIDERS.map((provider) => (
                  <option key={provider} value={provider}>
                    {DOWNLOAD_PROVIDER_LABELS[provider]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Version" htmlFor="source-version" error={sourceErr('versionId')} hint="Optional. Links the mirror to a specific release.">
              <select id="source-version" value={sourceForm.versionId} onChange={(event) => setSourceForm((p) => ({ ...p, versionId: event.target.value }))} className="select">
                <option value="">Any version</option>
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    v{version.version}{version.isLatest ? ' (latest)' : ''}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label={sourceForm.provider === 'R2' ? 'R2 object key' : 'Download URL'}
            htmlFor="source-url"
            error={sourceErr('url')}
            hint={DOWNLOAD_PROVIDER_HINTS[sourceForm.provider]}
            required
          >
            <input
              id="source-url"
              value={sourceForm.url}
              onChange={(event) => setSourceForm((p) => ({ ...p, url: event.target.value }))}
              className="input font-mono text-xs"
              placeholder={
                sourceForm.provider === 'R2'
                  ? 'downloads/app-setup-1.0.0.exe'
                  : sourceForm.provider === 'GOOGLE_DRIVE'
                    ? 'https://drive.google.com/file/d/FILE_ID/view'
                    : sourceForm.provider === 'GITHUB_RELEASES'
                      ? 'https://github.com/owner/repo/releases/download/v1.0.0/app.exe'
                      : sourceForm.provider === 'DROPBOX'
                        ? 'https://www.dropbox.com/s/abc/app.zip'
                        : 'https://cdn.example.com/app-setup.exe'
              }
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="File size" htmlFor="source-size" error={sourceErr('fileSizeBytes') ?? sourceSizeError ?? undefined} hint="Each mirror keeps its own size.">
              <FileSizeInput
                id="source-size"
                value={sourceForm.fileSizeBytes}
                onChange={(bytes) => setSourceForm((p) => ({ ...p, fileSizeBytes: bytes }))}
                onValidationChange={setSourceSizeError}
              />
            </Field>
            <Field label="Sort order" htmlFor="source-order" error={sourceErr('sortOrder')}>
              <input id="source-order" type="number" min={0} value={sourceForm.sortOrder} onChange={(event) => setSourceForm((p) => ({ ...p, sortOrder: Number(event.target.value) }))} className="input" />
            </Field>
            <div className="space-y-2.5 pt-6">
              <Toggle id="source-primary" checked={sourceForm.isPrimary} onChange={(next) => setSourceForm((p) => ({ ...p, isPrimary: next }))} label="Primary for platform" />
            </div>
          </div>
          <Toggle id="source-active" checked={sourceForm.isActive} onChange={(next) => setSourceForm((p) => ({ ...p, isActive: next }))} label="Active" description="Inactive mirrors are kept but never shown or resolved for visitors." />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteSourceTarget)}
        title="Delete download mirror?"
        message={
          <>
            <span className="font-medium text-ink">{deleteSourceTarget?.label}</span> will be removed. Existing download history stays, but visitors can no longer use this mirror.
          </>
        }
        confirmLabel="Delete mirror"
        destructive
        loading={deleteSourceMutation.isPending}
        onClose={() => setDeleteSourceTarget(null)}
        onConfirm={() => deleteSourceTarget && deleteSourceMutation.mutate(deleteSourceTarget.id)}
      />

      <ConfirmDialog
        open={Boolean(deleteVersionTarget)}
        title="Delete version?"
        message={
          <>
            Version <span className="font-medium text-ink">v{deleteVersionTarget?.version}</span> will be removed. Mirrors linked to it stay available for any version. This cannot be undone.
          </>
        }
        confirmLabel="Delete version"
        destructive
        loading={deleteVersionMutation.isPending}
        onClose={() => setDeleteVersionTarget(null)}
        onConfirm={() => deleteVersionTarget && deleteVersionMutation.mutate(deleteVersionTarget.id)}
      />
    </>
  );
}
