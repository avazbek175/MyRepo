import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, Pagination, Toggle } from './ui';

describe('Modal', () => {
  it('renders an accessible dialog and closes on Escape', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Edit project" description="Project details" footer={<button type="button">Save</button>}>
        <p>Body content</p>
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog', { name: 'Edit project' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Body content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('closes when the close button is clicked', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Delete file">
        <p>Body</p>
      </Modal>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when closed', () => {
    render(
      <Modal open={false} onClose={() => undefined} title="Hidden">
        <p>Body</p>
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ConfirmDialog', () => {
  it('invokes confirm and cancel callbacks', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete project?"
        message="This cannot be undone."
        confirmLabel="Delete project"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Delete project' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toggle', () => {
  it('exposes switch semantics and reports the next value', () => {
    const onChange = vi.fn();
    render(<Toggle id="featured" checked={false} onChange={onChange} label="Featured" description="Show on the home page" />);
    const toggle = screen.getByRole('switch', { name: 'Featured' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('Field', () => {
  it('associates the label and shows errors with alert role', () => {
    render(
      <Field label="Slug" htmlFor="slug" error="Slug is required" required>
        <input id="slug" />
      </Field>,
    );
    expect(screen.getByLabelText(/Slug/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Slug is required');
  });
});

describe('Pagination', () => {
  it('renders nothing for a single page', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onPage={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('disables Prev on the first page and navigates with Next', () => {
    const onPage = vi.fn();
    render(<Pagination page={1} totalPages={3} total={25} onPage={onPage} />);
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPage).toHaveBeenCalledWith(2);
    expect(screen.getByText(/1 \/ 3/)).toHaveTextContent('25 total');
  });
});

describe('feedback primitives', () => {
  it('renders badges, empty states and inline errors', () => {
    render(
      <div>
        <Badge tone="success">Published</Badge>
        <EmptyState title="Nothing here" text="Add your first entry" />
        <InlineError>Server unreachable</InlineError>
      </div>,
    );
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Server unreachable');
  });
});
