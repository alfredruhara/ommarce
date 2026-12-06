import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { createAccountSchema } from './access-account';

export const listAccessUsers = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: role, error } = await context.supabase.rpc('ommarce_role');
  if (error || !['Super Admin', 'Admin'].includes(String(role))) throw new Error('Account management access required');
  const { data, error: usersError } = await context.supabase.rpc('ommarce_access_users');
  if (usersError) {
    console.error('Could not load access accounts', usersError);
    throw new Error('Could not load accounts. Please try again.');
  }
  return (data ?? []).map(account => {
    const assignments = Array.isArray(account.assignments) ? account.assignments : [];
    return {
      id: account.id,
      email: account.email ?? '',
      name: account.name ?? account.email ?? '',
      role: account.role ?? null,
      active: account.active ?? false,
      assignments: assignments.flatMap(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
        const item = value as { branchId?: unknown; canSend?: unknown; canReceive?: unknown };
        return typeof item.branchId === 'string'
          ? [{ branchId: item.branchId, canSend: Boolean(item.canSend), canReceive: Boolean(item.canReceive) }]
          : [];
      }),
    };
  });
});

export const saveAccessUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), role: z.enum(['Super Admin','Admin','Manager']), active: z.boolean(), assignments: z.array(z.object({ branchId: z.string(), canSend: z.boolean(), canReceive: z.boolean() })) }))
  .handler(async ({ context, data }) => {
    const { data: callerRole, error: roleError } = await context.supabase.rpc('ommarce_role');
    if (roleError || !['Super Admin', 'Admin'].includes(String(callerRole))) {
      throw new Error('Account management access required');
    }
    if (callerRole === 'Admin' && data.role !== 'Manager') {
      throw new Error('Subadmins can only manage Manager accounts.');
    }
    const { error } = await context.supabase.rpc('ommarce_set_access', { target: data.userId, new_role: data.role, is_active: data.active, assignments: data.assignments });
    if (error) {
      console.error('Could not update access', error);
      throw new Error('Could not update access. Please try again.');
    }
    return { ok: true };
  });

export const createAccessUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(createAccountSchema)
  .handler(async ({ context, data }) => {
    const { data: callerRole, error: roleError } = await context.supabase.rpc('ommarce_role');
    if (roleError || !['Super Admin', 'Admin'].includes(String(callerRole))) {
      if (roleError) console.error('Could not verify account-management role', roleError);
      throw new Error('You do not have permission to create accounts.');
    }
    if (callerRole === 'Admin' && data.role !== 'Manager') {
      throw new Error('Subadmins can only create Manager accounts.');
    }
    if (data.role === 'Manager') {
      const { data: branches, error } = await context.supabase.from('branches').select('id').in('id', data.assignments.map(a => a.branchId));
      if (error || data.assignments.some(a => !branches?.some(b => b.id === a.branchId))) throw new Error('Choose valid branches');
    }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({ email: data.email, password: data.password, email_confirm: true });
    if (error || !created.user) throw new Error('Could not create account. Check the email is not already registered and the password meets your sign-in requirements.');
    const { error: accessError } = await context.supabase.rpc('ommarce_set_access', { target: created.user.id, new_role: data.role, is_active: data.active, assignments: data.role === 'Manager' ? data.assignments : [] });
    if (accessError) {
      console.error('Could not save new account access', accessError);
      const { error: cleanupError } = await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      if (cleanupError) {
        console.error('Could not clean up account after access assignment failure', cleanupError);
        throw new Error('The account could not be completed. Please contact an administrator.');
      }
      throw new Error('Account was not saved. Please check the branch assignments and try again.');
    }
    return { id: created.user.id };
  });
