import { Badge } from '@/components/ui';
import { CrudPage, type CrudField } from '@/components/admin/CrudPage';
import { SOCIAL_ICON_KEYS } from '@portfolio/shared';

const LOCATION_OPTIONS = [
  { value: 'HEADER', label: 'Header' },
  { value: 'FOOTER', label: 'Footer' },
];

const ICON_OPTIONS = SOCIAL_ICON_KEYS.map((icon) => ({ value: icon, label: icon.charAt(0).toUpperCase() + icon.slice(1) }));

export function NavigationPage() {
  const fields: CrudField[] = [
    { name: 'label', label: 'Label (Uzbek)', type: 'text', required: true, placeholder: 'Loyihalar' },
    { name: 'labelEn', label: 'Label (English)', type: 'text', optional: true, placeholder: 'Projects' },
    { name: 'labelRu', label: 'Label (Russian)', type: 'text', optional: true, placeholder: 'Проекты' },
    { name: 'url', label: 'URL', type: 'text', required: true, placeholder: '/projects', hint: 'A site path (/projects), full https:// URL or anchor (#contact).', wide: true },
    { name: 'location', label: 'Location', type: 'select', options: LOCATION_OPTIONS, required: true },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible', type: 'checkbox', hint: 'Hidden links stay saved but are not rendered.' },
    { name: 'openInNewTab', label: 'Open in new tab', type: 'checkbox', hint: 'Use for external links.' },
  ];
  return (
    <CrudPage
      endpoint="navigation"
      title="Navigation"
      description="Header and footer link menus. Reorder with sort order; hidden links are excluded from the public site."
      singular="Link"
      searchPlaceholder="Search links…"
      limit={50}
      filters={[{ key: 'location', label: 'All locations', options: LOCATION_OPTIONS }]}
      defaultValues={{ label: '', labelEn: '', labelRu: '', url: '/', location: 'HEADER', sortOrder: 0, isActive: true, openInNewTab: false }}
      fields={fields}
      columns={[
        {
          key: 'label',
          header: 'Link',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.label)}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted">{String(item.url)}</p>
            </div>
          ),
        },
        {
          key: 'labelEn',
          header: 'Translations',
          render: (item) => <span className="text-xs text-muted">{[item.labelEn, item.labelRu].filter(Boolean).join(' · ') || '—'}</span>,
        },
        {
          key: 'location',
          header: 'Location',
          render: (item) => <Badge tone={item.location === 'HEADER' ? 'accent' : 'info'}>{String(item.location)}</Badge>,
        },
        { key: 'sortOrder', header: 'Order' },
        {
          key: 'isActive',
          header: 'Status',
          render: (item) => (item.isActive ? <Badge tone="success">Visible</Badge> : <Badge tone="warn">Hidden</Badge>),
        },
      ]}
    />
  );
}

export function SocialLinksPage() {
  const fields: CrudField[] = [
    { name: 'label', label: 'Label', type: 'text', required: true, placeholder: 'GitHub' },
    { name: 'icon', label: 'Icon', type: 'select', options: ICON_OPTIONS, required: true },
    { name: 'url', label: 'Profile URL', type: 'url', required: true, placeholder: 'https://github.com/username', wide: true },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible', type: 'checkbox', hint: 'Shown in the footer and on the contact page.' },
  ];
  return (
    <CrudPage
      endpoint="social-links"
      title="Social links"
      description="External profiles shown in the footer and on the contact page, with platform-specific icons."
      singular="Social link"
      searchPlaceholder="Search social links…"
      limit={50}
      defaultValues={{ label: '', icon: 'link', url: '', sortOrder: 0, isActive: true }}
      fields={fields}
      columns={[
        {
          key: 'label',
          header: 'Profile',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.label)}</p>
              <p className="mt-0.5 max-w-[300px] truncate font-mono text-[10.5px] text-muted">{String(item.url)}</p>
            </div>
          ),
        },
        {
          key: 'icon',
          header: 'Icon',
          render: (item) => <Badge>{String(item.icon)}</Badge>,
        },
        { key: 'sortOrder', header: 'Order' },
        {
          key: 'isActive',
          header: 'Status',
          render: (item) => (item.isActive ? <Badge tone="success">Visible</Badge> : <Badge tone="warn">Hidden</Badge>),
        },
      ]}
    />
  );
}
