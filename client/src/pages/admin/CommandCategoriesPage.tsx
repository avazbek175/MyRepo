import { Badge } from '@/components/ui';
import { CrudPage, type CrudField } from '@/components/admin/CrudPage';

export function CommandCategoriesPage() {
  const fields: CrudField[] = [
    { name: 'slug', label: 'Slug', type: 'text', required: true, placeholder: 'windows-cmd' },
    { name: 'name', label: 'Name (Uzbek)', type: 'text', required: true, placeholder: 'Windows CMD' },
    { name: 'nameEn', label: 'Name (English)', type: 'text', optional: true },
    { name: 'nameRu', label: 'Name (Russian)', type: 'text', optional: true },
    { name: 'description', label: 'Description', type: 'textarea', optional: true, rows: 2, wide: true },
    { name: 'icon', label: 'Icon key', type: 'text', optional: true, hint: 'Optional short identifier, e.g. terminal.' },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Active', type: 'checkbox', hint: 'Inactive categories are hidden from the public library.' },
  ];

  return (
    <CrudPage
      endpoint="command-categories"
      title="Command categories"
      description="Platform groups used by the public command library filters (Windows CMD, PowerShell, Linux, Git, Docker, …)."
      singular="Category"
      searchPlaceholder="Search categories…"
      limit={50}
      defaultValues={{ slug: '', name: '', nameEn: '', nameRu: '', description: '', icon: '', sortOrder: 0, isActive: true }}
      fields={fields}
      columns={[
        {
          key: 'name',
          header: 'Category',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.name)}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted">{String(item.slug)}</p>
            </div>
          ),
        },
        {
          key: 'commandCount',
          header: 'Commands',
          render: (item) => <span className="font-mono text-xs text-muted">{String(item.commandCount ?? 0)}</span>,
        },
        { key: 'sortOrder', header: 'Order', className: 'w-20' },
        {
          key: 'isActive',
          header: 'Visibility',
          render: (item) => <Badge tone={item.isActive ? 'success' : 'neutral'}>{item.isActive ? 'Active' : 'Hidden'}</Badge>,
        },
      ]}
    />
  );
}

export default CommandCategoriesPage;
