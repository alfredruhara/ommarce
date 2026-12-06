import { z } from 'zod';

export const createAccountSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['Super Admin', 'Admin', 'Manager']),
  active: z.boolean(),
  assignments: z.array(z.object({ branchId: z.string().min(1), canSend: z.boolean(), canReceive: z.boolean() })),
}).superRefine((data, ctx) => {
  if (data.role === 'Manager' && data.assignments.length === 0)
    ctx.addIssue({ code: 'custom', path: ['assignments'], message: 'Assign at least one branch for a Manager' });
});