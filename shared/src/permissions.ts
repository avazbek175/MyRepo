import type { AdminRole } from './constants';

export const PERMISSIONS = [
  'dashboard.view',
  'content.read',
  'content.write',
  'content.delete',
  'media.upload',
  'media.delete',
  'messages.manage',
  'analytics.view',
  'settings.manage',
  'users.manage',
  'audit.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const EDITOR_PERMISSIONS: Permission[] = [
  'dashboard.view',
  'content.read',
  'content.write',
  'content.delete',
  'media.upload',
  'media.delete',
  'messages.manage',
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...EDITOR_PERMISSIONS,
  'analytics.view',
  'settings.manage',
  'audit.view',
];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  EDITOR: EDITOR_PERMISSIONS,
  ADMIN: ADMIN_PERMISSIONS,
  SUPER_ADMIN: [...ADMIN_PERMISSIONS, 'users.manage'],
};

export function roleHasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
