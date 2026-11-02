/**
 * Permission catalogue. Codes are "resource:action". The database table `permissions` is seeded from this
 * list (services/api CLI `seed`), and a test asserts that the two stay identical.
 */
export type PermissionScope = 'TENANT' | 'PLATFORM';

export interface PermissionDef {
  readonly code: string;
  readonly description: string;
  readonly scope: PermissionScope;
}

export const PERMISSIONS = [
  { code: 'tenant:read', description: 'View the restaurant profile and settings', scope: 'TENANT' },
  {
    code: 'tenant:update',
    description: 'Edit the restaurant profile and settings',
    scope: 'TENANT',
  },
  { code: 'branches:read', description: 'View branches', scope: 'TENANT' },
  { code: 'branches:manage', description: 'Create, edit and deactivate branches', scope: 'TENANT' },
  { code: 'staff:read', description: 'View staff members and their roles', scope: 'TENANT' },
  { code: 'staff:manage', description: 'Add, edit and remove staff members', scope: 'TENANT' },
  { code: 'roles:read', description: 'View roles and their permissions', scope: 'TENANT' },
  { code: 'roles:manage', description: 'Change the permissions of roles', scope: 'TENANT' },
  { code: 'audit:read', description: 'View the audit log of the restaurant', scope: 'TENANT' },
  { code: 'platform:tenants_read', description: 'View all restaurants', scope: 'PLATFORM' },
  {
    code: 'platform:tenants_manage',
    description: 'Create, suspend and reactivate restaurants',
    scope: 'PLATFORM',
  },
  { code: 'platform:audit_read', description: 'View the platform audit log', scope: 'PLATFORM' },
  { code: 'platform:staff_manage', description: 'Manage platform staff', scope: 'PLATFORM' },
] as const satisfies readonly PermissionDef[];

export type PermissionCode = (typeof PERMISSIONS)[number]['code'];

export const TENANT_PERMISSION_CODES: readonly PermissionCode[] = PERMISSIONS.filter(
  (p) => p.scope === 'TENANT',
).map((p) => p.code);

export const PLATFORM_ROLES = ['SUPER_ADMIN', 'SUPPORT', 'BILLING'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

/** What each platform role may do. Super Admin can do everything. */
export const PLATFORM_ROLE_PERMISSIONS: Record<PlatformRole, readonly PermissionCode[]> = {
  SUPER_ADMIN: [
    'platform:tenants_read',
    'platform:tenants_manage',
    'platform:audit_read',
    'platform:staff_manage',
  ],
  SUPPORT: ['platform:tenants_read'],
  BILLING: ['platform:tenants_read'],
};

export interface DefaultRoleDef {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly PermissionCode[];
}

/** Roles created for every new restaurant. Owner is immutable and always holds every tenant permission. */
export const DEFAULT_ROLES: readonly DefaultRoleDef[] = [
  {
    code: 'OWNER',
    name: 'Owner',
    description: 'Full control of the restaurant',
    permissions: TENANT_PERMISSION_CODES,
  },
  {
    code: 'MANAGER',
    name: 'Manager',
    description: 'Runs the restaurant day to day',
    permissions: [
      'tenant:read',
      'branches:read',
      'branches:manage',
      'staff:read',
      'staff:manage',
      'roles:read',
      'audit:read',
    ],
  },
  {
    code: 'STAFF',
    name: 'Staff',
    description: 'Basic access for team members',
    permissions: ['tenant:read', 'branches:read'],
  },
];

export const OWNER_ROLE_CODE = 'OWNER';
