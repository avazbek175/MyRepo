import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Mail, MailOpen, Reply, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatRelative, cn } from '@/lib/utils';
import { Badge, ConfirmDialog, EmptyState, Modal, PageLoader, Pagination, Spinner } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { ContactMessage, MessageListResponse } from '@/types/api';

type Filter = 'all' | 'unread' | 'read';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
];

export default function MessagesPage() {
  const { can } = useAuth();
  const canManage = can('messages.manage');
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>('all');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);

  const params = useMemo(
    () => ({ page, limit: 15, filter, ...(search ? { search } : {}) }),
    [page, filter, search],
  );

  const query = useQuery({
    queryKey: ['admin', 'messages', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<MessageListResponse>(`/admin/messages?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  const messages = query.data?.items ?? [];
  const openMessage = openId ? messages.find((message) => message.id === openId) ?? null : null;

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'messages'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  }

  const readMutation = useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) => api.patch<ContactMessage>(`/admin/messages/${id}`, { isRead }, { auth: true }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/messages/${id}`, { auth: true }),
    onSuccess: () => {
      toast.success('Message deleted');
      setDeleteTarget(null);
      setOpenId(null);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function open(message: ContactMessage) {
    setOpenId(message.id);
    if (!message.isRead && canManage) readMutation.mutate({ id: message.id, isRead: true });
  }

  if (query.isLoading) return <PageLoader label="Loading messages…" />;
  if (query.isError) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <div>
      <AdminHeader
        title="Messages"
        description="Enquiries submitted through the public contact form. Opening a message marks it as read."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
            <Mail className="h-3.5 w-3.5" /> {query.data?.unread ?? 0} unread
          </span>
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 sm:flex-row sm:items-center">
          <div className="flex gap-1 rounded-xl border border-line/10 bg-line/[0.03] p-1">
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setFilter(item.value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
                  filter === item.value ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {item.label}
                {item.value === 'unread' && (query.data?.unread ?? 0) > 0 ? (
                  <span className={cn('ml-1.5 rounded-full px-1.5 py-0.5 font-mono text-[9.5px]', filter === 'unread' ? 'bg-black/10' : 'bg-accent/15 text-accent')}>
                    {query.data?.unread}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, subject…"
              className="input input-sm pl-9"
              aria-label="Search messages"
            />
          </div>
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-ink sm:self-auto"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          ) : null}
        </div>

        {messages.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No messages"
              text={filter !== 'all' || search ? 'No messages match the current filter or search.' : 'When someone submits the contact form, their message appears here.'}
            />
          </div>
        ) : (
          <div className={cn('divide-y divide-line/[0.06]', query.isFetching && 'opacity-70 transition-opacity')}>
            {messages.map((message) => (
              <button
                key={message.id}
                type="button"
                onClick={() => open(message)}
                className={cn(
                  'flex w-full items-start gap-4 px-4 py-4 text-left transition-colors hover:bg-line/[0.025] sm:px-5',
                  !message.isRead && 'bg-accent/[0.035]',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    message.isRead ? 'bg-line/[0.05] text-muted' : 'bg-accent/15 text-accent',
                  )}
                >
                  {message.isRead ? <MailOpen className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className={cn('text-sm', message.isRead ? 'font-medium text-ink/85' : 'font-semibold text-ink')}>{message.subject}</span>
                    {!message.isRead ? <Badge tone="accent">New</Badge> : null}
                  </span>
                  <span className="mt-1 block truncate text-[13px] text-ink/75">{message.message}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-muted">
                    <span className="font-medium text-muted">{message.name}</span>
                    <span className="text-muted/50">·</span>
                    <span className="font-mono text-[10.5px]">{message.email}</span>
                  </span>
                </span>
                <span className="shrink-0 pt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{formatRelative(message.createdAt)}</span>
              </button>
            ))}
          </div>
        )}

        {query.data && query.data.pagination.totalPages > 1 ? (
          <div className="border-t border-line/[0.08] p-4">
            <Pagination page={query.data.pagination.page} totalPages={query.data.pagination.totalPages} total={query.data.pagination.total} onPage={setPage} />
          </div>
        ) : null}
      </div>

      <Modal
        open={Boolean(openMessage)}
        onClose={() => setOpenId(null)}
        title={openMessage?.subject ?? 'Message'}
        description={openMessage ? `${openMessage.name} · ${openMessage.email} · ${formatRelative(openMessage.createdAt)}` : undefined}
        size="lg"
        footer={
          openMessage ? (
            <>
              {canManage ? (
                <button
                  type="button"
                  className="btn-secondary btn-sm hover:border-danger/40 hover:text-danger"
                  onClick={() => setDeleteTarget(openMessage)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              ) : null}
              <span className="flex-1" />
              {canManage ? (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={readMutation.isPending}
                  onClick={() => readMutation.mutate({ id: openMessage.id, isRead: !openMessage.isRead })}
                >
                  {readMutation.isPending ? <Spinner /> : openMessage.isRead ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                  Mark as {openMessage.isRead ? 'unread' : 'read'}
                </button>
              ) : null}
              <a href={`mailto:${openMessage.email}?subject=${encodeURIComponent(`Re: ${openMessage.subject}`)}`} className="btn-primary btn-sm">
                <Reply className="h-3.5 w-3.5" /> Reply by email
              </a>
            </>
          ) : null
        }
      >
        {openMessage ? (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-2xl border border-line/10 bg-line/[0.02] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted">From</p>
                <p className="mt-1 font-medium text-ink">{openMessage.name}</p>
                <a href={`mailto:${openMessage.email}`} className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11.5px] text-accent hover:underline">
                  {openMessage.email} <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted">Received</p>
                <p className="mt-1 text-ink">{new Date(openMessage.createdAt).toLocaleString()}</p>
                <p className="mt-0.5 text-[11.5px] text-muted">{openMessage.isRead ? 'Marked as read' : 'Unread'}</p>
              </div>
            </div>
            <div>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted">Message</p>
              <p className="mt-2 whitespace-pre-wrap break-words rounded-2xl border border-line/10 bg-line/[0.02] p-4 text-[14px] leading-relaxed text-ink/90">
                {openMessage.message}
              </p>
            </div>
            {openMessage.userAgent ? (
              <p className="break-all font-mono text-[10px] leading-relaxed text-muted/70">User agent: {openMessage.userAgent}</p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete message?"
        message={
          <>
            The message from <span className="font-medium text-ink">{deleteTarget?.name}</span> (“{deleteTarget?.subject}”) will be permanently deleted. This cannot be undone.
          </>
        }
        confirmLabel="Delete message"
        destructive
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
