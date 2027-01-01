import type { UserRole } from '@/types/enums';

export type Permission =
  | 'marketplace:trade'
  | 'support:open'
  | 'admin:moderate'
  | 'admin:operations';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  STUDENT: ['marketplace:trade', 'support:open'],
  MODERATOR: ['marketplace:trade', 'support:open', 'admin:moderate'],
  ADMIN: ['admin:moderate', 'admin:operations'],
};

export function hasPermission(
  role: UserRole | null | undefined,
  permission: Permission,
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const isAdminRole = (role: UserRole | null | undefined): boolean =>
  hasPermission(role, 'admin:operations');

export const canModerateListings = (
  role: UserRole | null | undefined,
): boolean => hasPermission(role, 'admin:moderate');

/**
 * Guests (no role) can browse & VietQR guest-checkout; authenticated
 * STUDENT/MODERATOR can trade; ADMIN operates the platform only.
 */
export const canTradeOnMarketplace = (
  role: UserRole | null | undefined,
): boolean => (!role ? true : hasPermission(role, 'marketplace:trade'));

export function getRoleLabel(role: UserRole | string | undefined): string {
  if (role === 'ADMIN') return 'Quản trị viên';
  if (role === 'MODERATOR') return 'Kiểm duyệt viên';
  return 'Sinh viên';
}

export function getDefaultLandingPath(role: UserRole | string | undefined): string {
  return role === 'ADMIN' ? '/admin' : '/';
}
