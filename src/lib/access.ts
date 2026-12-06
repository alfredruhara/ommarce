export const accessRoles = ['Super Admin', 'Admin', 'Manager'] as const;
export type AccessRole = typeof accessRoles[number];
export type Assignment = { branchId: string; location?: string; canSend: boolean; canReceive: boolean };
export function canOpenPath(role: AccessRole | null, path: string) {
  if (!role) return false;
  if (path === '/settings') return role === 'Super Admin';
  if (path === '/users') return role === 'Super Admin' || role === 'Admin';
  if (path === '/reports' || path === '/payments' || path === '/customers') return role !== 'Admin';
  return true;
}
export function canManageLocation(role: AccessRole | null, assignments: Assignment[], location: string) {
  return role === 'Super Admin' || role === 'Admin' || (role === 'Manager' && assignments.some(a => a.location === location));
}
