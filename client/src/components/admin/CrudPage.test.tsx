import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { buildPayload, CrudPage, type CrudField } from './CrudPage';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ can: () => true }),
}));

const FIELDS: CrudField[] = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'category', label: 'Category', type: 'text' },
  { name: 'level', label: 'Level', type: 'number' },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

const ROW = { id: 'skill-1', name: 'React', category: 'Frontend', level: 90, isActive: true };

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <CrudPage
        endpoint="skills"
        title="Skills"
        singular="Skill"
        defaultValues={{ name: '', category: '', level: 0, isActive: true }}
        fields={FIELDS}
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'category', header: 'Category' },
        ]}
      />
    </QueryClientProvider>,
  );
}

describe('buildPayload', () => {
  it('normalises numbers, checkboxes, tags and optional empty strings', () => {
    const fields: CrudField[] = [
      { name: 'title', label: 'Title', type: 'text' },
      { name: 'subtitle', label: 'Subtitle', type: 'text', optional: true },
      { name: 'level', label: 'Level', type: 'number' },
      { name: 'published', label: 'Published', type: 'checkbox' },
      { name: 'tags', label: 'Tags', type: 'tags' },
      { name: 'date', label: 'Date', type: 'date' },
    ];

    expect(
      buildPayload(fields, {
        title: '  Hello  ',
        subtitle: '   ',
        level: '42',
        published: true,
        tags: 'one, two\nthree',
        date: '',
      }),
    ).toEqual({
      title: 'Hello',
      subtitle: null,
      level: 42,
      published: true,
      tags: ['one', 'two', 'three'],
      date: null,
    });
  });

  it('turns empty numbers into null instead of zero', () => {
    const fields: CrudField[] = [{ name: 'sortOrder', label: 'Order', type: 'number' }];
    expect(buildPayload(fields, { sortOrder: '' })).toEqual({ sortOrder: null });
  });
});

describe('CrudPage', () => {
  beforeEach(() => {
    vi.spyOn(api, 'get').mockResolvedValue({
      items: [ROW],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    } as never);
    vi.spyOn(api, 'post').mockResolvedValue({ id: 'skill-2' } as never);
    vi.spyOn(api, 'put').mockResolvedValue({ ...ROW } as never);
    vi.spyOn(api, 'delete').mockResolvedValue({ ok: true } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders rows returned by the API', async () => {
    renderPage();
    expect(await screen.findByText('React')).toBeInTheDocument();
    expect(screen.getByText('Frontend')).toBeInTheDocument();
  });

  it('creates an entry through the modal form', async () => {
    renderPage();
    await screen.findByText('React');

    fireEvent.click(screen.getByRole('button', { name: /add skill/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Name/), { target: { value: '  Node.js  ' } });
    fireEvent.change(within(dialog).getByLabelText(/Category/), { target: { value: 'Backend' } });
    fireEvent.change(within(dialog).getByLabelText(/Level/), { target: { value: '85' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /create skill/i }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      '/admin/skills',
      { name: 'Node.js', category: 'Backend', level: 85, isActive: true },
      { auth: true },
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('edits an existing entry with prefilled values', async () => {
    renderPage();
    await screen.findByText('React');

    fireEvent.click(screen.getByRole('button', { name: 'Edit Skill' }));
    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText(/Name/);
    expect(nameInput).toHaveValue('React');

    fireEvent.change(nameInput, { target: { value: 'React 19' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(
      '/admin/skills/skill-1',
      { name: 'React 19', category: 'Frontend', level: 90, isActive: true },
      { auth: true },
    );
  });

  it('asks for confirmation before deleting', async () => {
    renderPage();
    await screen.findByText('React');

    fireEvent.click(screen.getByRole('button', { name: 'Delete Skill' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete skill?' });
    expect(api.delete).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete skill' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/admin/skills/skill-1', { auth: true }));
  });

  it('keeps the dialog open and shows server validation errors', async () => {
    vi.spyOn(api, 'post').mockRejectedValueOnce(
      new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', { name: ['A skill with this name already exists'] }),
    );
    renderPage();
    await screen.findByText('React');

    fireEvent.click(screen.getByRole('button', { name: /add skill/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Name/), { target: { value: 'React' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /create skill/i }));

    expect(await within(dialog).findByText('A skill with this name already exists')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
