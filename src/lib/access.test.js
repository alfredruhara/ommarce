import { test, expect } from 'bun:test';
import { accessRoles, canOpenPath, canManageLocation } from './access';
import { createAccountSchema } from './access-account';
test('Exactly the three requested roles are available', () => expect([...accessRoles]).toEqual(['Super Admin','Admin','Manager']));
test('Only Super Admin can access Settings and User Management', () => {
  for (const path of ['/settings','/users']) {
    expect(canOpenPath('Super Admin',path)).toBe(true);
    expect(canOpenPath('Admin',path)).toBe(false);
    expect(canOpenPath('Manager',path)).toBe(false);
  }
});
test('Admin sees basic sales but not financial reports or payments', () => {
  expect(canOpenPath('Admin','/sales')).toBe(true);
  expect(canOpenPath('Admin','/reports')).toBe(false);
  expect(canOpenPath('Admin','/payments')).toBe(false);
});
test('Manager can manage only assigned branches', () => {
  const assignments = [{branchId:'BR-EAST',location:'East Market Store',canSend:true,canReceive:false}];
  expect(canManageLocation('Manager',assignments,'East Market Store')).toBe(true);
  expect(canManageLocation('Manager',assignments,'Main Branch')).toBe(false);
});
test('Super Admin and Admin can manage inventory across all branches', () => {
  expect(canManageLocation('Super Admin',[],'North Point')).toBe(true);
  expect(canManageLocation('Admin',[],'North Point')).toBe(true);
});
test('Unassigned users fail closed', () => expect(canOpenPath(null,'/')).toBe(false));
test('A new Manager account requires an assigned branch', () => {
  const account = { email: 'manager@example.com', password: 'example-password', role: 'Manager', active: true, assignments: [] };
  expect(createAccountSchema.safeParse(account).success).toBe(false);
  expect(createAccountSchema.safeParse({ ...account, assignments: [{ branchId: 'BR-EAST', canSend: false, canReceive: true }] }).success).toBe(true);
});
test('Admin account creation does not require a branch assignment', () => {
  expect(createAccountSchema.safeParse({ email: 'admin@example.com', password: 'example-password', role: 'Admin', active: true, assignments: [] }).success).toBe(true);
});
test('Account creation rejects roles outside the requested three', () => {
  expect(createAccountSchema.safeParse({ email: 'user@example.com', password: 'example-password', role: 'Owner', active: true, assignments: [] }).success).toBe(false);
});