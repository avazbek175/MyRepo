import { Badge } from '@/components/ui';
import { CrudPage, type CrudField } from '@/components/admin/CrudPage';
import { formatDate } from '@/lib/utils';

const KIND_OPTIONS = [
  { value: 'PROJECT', label: 'Project' },
  { value: 'APPLICATION', label: 'Application' },
  { value: 'BLOG', label: 'Blog' },
];

const KIND_TONES: Record<string, 'accent' | 'info' | 'success'> = { PROJECT: 'accent', APPLICATION: 'info', BLOG: 'success' };

export function CategoriesPage() {
  const fields: CrudField[] = [
    { name: 'kind', label: 'Kind', type: 'select', options: KIND_OPTIONS, required: true, hint: 'Categories are scoped to one content type.' },
    { name: 'slug', label: 'Slug', type: 'text', required: true, placeholder: 'web-apps', hint: 'Lowercase letters, numbers and single hyphens.' },
    { name: 'name', label: 'Name (Uzbek)', type: 'text', required: true, placeholder: 'Veb-ilovalar' },
    { name: 'nameEn', label: 'Name (English)', type: 'text', optional: true, placeholder: 'Web apps' },
    { name: 'nameRu', label: 'Name (Russian)', type: 'text', optional: true, placeholder: 'Веб-приложения' },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'description', label: 'Description', type: 'textarea', optional: true, rows: 3, placeholder: 'Optional short description shown in listings.' },
  ];
  return (
    <CrudPage
      endpoint="categories"
      title="Categories"
      description="One category list per content type. Slugs are used in public filters and URLs."
      singular="Category"
      searchPlaceholder="Search categories…"
      filters={[{ key: 'kind', label: 'All kinds', options: KIND_OPTIONS }]}
      defaultValues={{ kind: 'PROJECT', slug: '', name: '', nameEn: '', nameRu: '', sortOrder: 0, description: '' }}
      fields={fields}
      columns={[
        {
          key: 'name',
          header: 'Category',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.name)}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted">/{String(item.slug)}</p>
            </div>
          ),
        },
        {
          key: 'kind',
          header: 'Kind',
          render: (item) => <Badge tone={KIND_TONES[String(item.kind)] ?? 'neutral'}>{KIND_OPTIONS.find((k) => k.value === item.kind)?.label ?? String(item.kind)}</Badge>,
        },
        {
          key: 'en',
          header: 'Translations',
          render: (item) => (
            <span className="text-xs text-muted">{[item.nameEn, item.nameRu].filter(Boolean).join(' · ') || '—'}</span>
          ),
        },
        { key: 'sortOrder', header: 'Order' },
      ]}
    />
  );
}

export function SkillsPage() {
  const fields: CrudField[] = [
    { name: 'name', label: 'Skill name', type: 'text', required: true, placeholder: 'TypeScript' },
    { name: 'category', label: 'Category', type: 'text', required: true, placeholder: 'Languages', hint: 'Skills are grouped by this label.' },
    { name: 'level', label: 'Level (0–100)', type: 'number', required: true },
    { name: 'icon', label: 'Icon / short label', type: 'text', optional: true, placeholder: 'TS', hint: 'Optional short code shown before the skill name.' },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible on the website', type: 'checkbox', hint: 'Hide a skill without deleting it.' },
  ];
  return (
    <CrudPage
      endpoint="skills"
      title="Skills"
      description="Skills are grouped by category and rendered with progress bars on the homepage and About page."
      singular="Skill"
      searchPlaceholder="Search skills…"
      defaultValues={{ name: '', category: '', level: 80, icon: '', sortOrder: 0, isActive: true }}
      fields={fields}
      columns={[
        { key: 'name', header: 'Skill', render: (item) => <span className="font-medium text-ink">{String(item.name)}</span> },
        { key: 'category', header: 'Category' },
        {
          key: 'level',
          header: 'Level',
          render: (item) => (
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-line/[0.08]">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Number(item.level) || 0)}%` }} />
              </div>
              <span className="font-mono text-[11px] text-muted">{String(item.level)}%</span>
            </div>
          ),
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

export function ExperiencePage() {
  const fields: CrudField[] = [
    { name: 'company', label: 'Company', type: 'text', required: true, placeholder: 'Acme Studio' },
    { name: 'role', label: 'Role (Uzbek)', type: 'text', required: true, placeholder: 'Senior Full-Stack Developer' },
    { name: 'roleEn', label: 'Role (English)', type: 'text', optional: true },
    { name: 'roleRu', label: 'Role (Russian)', type: 'text', optional: true },
    { name: 'companyUrl', label: 'Company website', type: 'url', optional: true, placeholder: 'https://…' },
    { name: 'location', label: 'Location', type: 'text', optional: true, placeholder: 'Toshkent / Remote' },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date', optional: true, hint: 'Leave empty when this is your current role.' },
    { name: 'isCurrent', label: 'Current position', type: 'checkbox' },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible on the website', type: 'checkbox' },
    { name: 'description', label: 'Description (Uzbek)', type: 'textarea', required: true, rows: 4, wide: true },
    { name: 'descriptionEn', label: 'Description (English)', type: 'textarea', optional: true, rows: 3, wide: true },
    { name: 'descriptionRu', label: 'Description (Russian)', type: 'textarea', optional: true, rows: 3, wide: true },
    { name: 'highlights', label: 'Highlights', type: 'tags', optional: true, wide: true, placeholder: 'One achievement per line', hint: 'Each line becomes a bullet point on the timeline.' },
  ];
  return (
    <CrudPage
      endpoint="experience"
      title="Experience"
      description="Your career timeline. Entries appear on the homepage and the About page."
      singular="Experience"
      searchPlaceholder="Search companies or roles…"
      defaultValues={{
        company: '',
        role: '',
        roleEn: '',
        roleRu: '',
        companyUrl: '',
        location: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        description: '',
        descriptionEn: '',
        descriptionRu: '',
        highlights: '',
        sortOrder: 0,
        isActive: true,
      }}
      fields={fields}
      columns={[
        {
          key: 'role',
          header: 'Role',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.role)}</p>
              <p className="mt-0.5 text-xs text-accent">{String(item.company)}</p>
            </div>
          ),
        },
        {
          key: 'dates',
          header: 'Period',
          render: (item) => (
            <span className="font-mono text-[11px] text-muted">
              {formatDate(item.startDate as string)} — {item.isCurrent || !item.endDate ? 'Present' : formatDate(item.endDate as string)}
            </span>
          ),
        },
        { key: 'location', header: 'Location' },
        {
          key: 'isActive',
          header: 'Status',
          render: (item) => (item.isActive ? <Badge tone="success">Visible</Badge> : <Badge tone="warn">Hidden</Badge>),
        },
      ]}
    />
  );
}

export function EducationPage() {
  const fields: CrudField[] = [
    { name: 'institution', label: 'Institution', type: 'text', required: true, placeholder: 'University name' },
    { name: 'degree', label: 'Degree (Uzbek)', type: 'text', required: true, placeholder: 'Bakalavr' },
    { name: 'degreeEn', label: 'Degree (English)', type: 'text', optional: true, placeholder: 'BSc' },
    { name: 'degreeRu', label: 'Degree (Russian)', type: 'text', optional: true },
    { name: 'fieldOfStudy', label: 'Field of study', type: 'text', optional: true, placeholder: 'Computer Science' },
    { name: 'location', label: 'Location', type: 'text', optional: true },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date', optional: true },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible on the website', type: 'checkbox' },
    { name: 'description', label: 'Description', type: 'textarea', optional: true, rows: 3, wide: true },
  ];
  return (
    <CrudPage
      endpoint="education"
      title="Education"
      description="Academic background shown on the About page."
      singular="Education"
      searchPlaceholder="Search institutions…"
      defaultValues={{
        institution: '',
        degree: '',
        degreeEn: '',
        degreeRu: '',
        fieldOfStudy: '',
        location: '',
        startDate: '',
        endDate: '',
        description: '',
        sortOrder: 0,
        isActive: true,
      }}
      fields={fields}
      columns={[
        {
          key: 'institution',
          header: 'Institution',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.institution)}</p>
              <p className="mt-0.5 text-xs text-accent">{[item.degree, item.fieldOfStudy].filter(Boolean).join(' · ')}</p>
            </div>
          ),
        },
        {
          key: 'dates',
          header: 'Period',
          render: (item) => (
            <span className="font-mono text-[11px] text-muted">
              {formatDate(item.startDate as string)} — {item.endDate ? formatDate(item.endDate as string) : 'Present'}
            </span>
          ),
        },
        { key: 'location', header: 'Location' },
        {
          key: 'isActive',
          header: 'Status',
          render: (item) => (item.isActive ? <Badge tone="success">Visible</Badge> : <Badge tone="warn">Hidden</Badge>),
        },
      ]}
    />
  );
}

export function CertificatesPage() {
  const fields: CrudField[] = [
    { name: 'title', label: 'Certificate title', type: 'text', required: true, placeholder: 'AWS Certified Developer' },
    { name: 'issuer', label: 'Issuer', type: 'text', required: true, placeholder: 'Amazon Web Services' },
    { name: 'issueDate', label: 'Issue date', type: 'date', required: true },
    { name: 'expiryDate', label: 'Expiry date', type: 'date', optional: true },
    { name: 'credentialId', label: 'Credential ID', type: 'text', optional: true },
    { name: 'credentialUrl', label: 'Verification URL', type: 'url', optional: true, placeholder: 'https://…' },
    { name: 'imageUrl', label: 'Certificate image URL', type: 'text', optional: true, placeholder: '/api/v1/media/… or https://…', hint: 'Upload an image in Media, then paste its URL here.' },
    { name: 'sortOrder', label: 'Sort order', type: 'number' },
    { name: 'isActive', label: 'Visible on the website', type: 'checkbox' },
  ];
  return (
    <CrudPage
      endpoint="certificates"
      title="Certificates"
      description="Professional certificates and credentials displayed on the About page."
      singular="Certificate"
      searchPlaceholder="Search certificates…"
      defaultValues={{
        title: '',
        issuer: '',
        issueDate: '',
        expiryDate: '',
        credentialId: '',
        credentialUrl: '',
        imageUrl: '',
        sortOrder: 0,
        isActive: true,
      }}
      fields={fields}
      columns={[
        {
          key: 'title',
          header: 'Certificate',
          render: (item) => (
            <div>
              <p className="font-medium text-ink">{String(item.title)}</p>
              <p className="mt-0.5 text-xs text-accent">{String(item.issuer)}</p>
            </div>
          ),
        },
        { key: 'credentialId', header: 'Credential ID' },
        { key: 'issueDate', header: 'Issued', render: (item) => <span className="font-mono text-[11px] text-muted">{formatDate(item.issueDate as string)}</span> },
        {
          key: 'isActive',
          header: 'Status',
          render: (item) => (item.isActive ? <Badge tone="success">Visible</Badge> : <Badge tone="warn">Hidden</Badge>),
        },
      ]}
    />
  );
}
