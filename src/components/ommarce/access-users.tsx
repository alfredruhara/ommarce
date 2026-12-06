import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Plus, Pencil, ShieldCheck, UsersRound, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { listAccessUsers, saveAccessUser, createAccessUser } from '@/lib/access.functions';
import { createAccountSchema } from '@/lib/access-account';
import { Input } from '@/components/ui/input';
import { accessRoles, type AccessRole, type Assignment } from '@/lib/access';
import { useAccess } from '@/lib/access-context';
import { useOmmarce } from '@/lib/ommarce-context';
import { userFacingError } from '@/lib/user-facing-error';
import { defaultBranchName } from '@/lib/ommarce-data';
import { Dialog, Select } from './shared';

type Account = Awaited<ReturnType<typeof listAccessUsers>>[number];
type AccessUsersProps = { embedded?: boolean; openAdd?: boolean; onAddOpened?: () => void };

export function AccessUsers(props: AccessUsersProps) {
  const { role } = useAccess();
  if (role === 'Super Admin' || role === 'Admin') return <LiveAccessUsers {...props} />;
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-semibold">Users & Access</h1>
      <p className="text-sm text-muted-foreground">Sign in with an administrator account to manage users.</p>
    </section>
  );
}

function LiveAccessUsers({ openAdd = false, onAddOpened }: AccessUsersProps) {
  const list = useServerFn(listAccessUsers);
  const save = useServerFn(saveAccessUser);
  const create = useServerFn(createAccessUser);
  const { branches, notify } = useOmmarce();
  const { role: accessRole, refresh } = useAccess();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState<Account | null>(null);
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AccessRole>('Manager');
  const [active, setActive] = useState(true);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const roleOptions = accessRole === 'Admin' ? (['Manager'] as const) : accessRoles;
  const canManageAccount = (account: Account) => accessRole === 'Super Admin' || account.role === 'Manager';
  const assignableBranches = branches.filter((branch) => branch.active);
  const defaultManagerAssignments = () => {
    const branchName = defaultBranchName(assignableBranches);
    const branch = assignableBranches.find((item) => item.name === branchName);
    return branch ? [{ branchId: branch.id, canSend: true, canReceive: true }] : [];
  };
  const load = () => list().then(setAccounts).catch(() => setError('Could not load accounts'));
  useEffect(() => { void load(); }, []);
  const edit = (account: Account) => { if (!canManageAccount(account)) return; setCreating(false); setSelected(account); setRole(account.role === 'Manager' || accessRole === 'Super Admin' ? (account.role ?? 'Manager') : 'Manager'); setActive(account.role ? account.active : true); setAssignments(account.assignments); setError(''); };
  const openCreate = () => { setSelected(null); setCreating(true); setEmail(''); setPassword(''); setRole('Manager'); setActive(true); setAssignments(defaultManagerAssignments()); setError(''); };
  const close = () => { if (busy) return; setSelected(null); setCreating(false); setPassword(''); setError(''); };
  useEffect(() => { if (openAdd) { openCreate(); onAddOpened?.(); } }, [openAdd]);
  const submit = async () => {
    if (!selected && !creating) return;
    if (role === 'Manager' && !assignments.length) { setError('Assign at least one branch for a Manager'); return; }
    if (creating) {
      const result = createAccountSchema.safeParse({ email, password, role, active, assignments });
      if (!result.success) { setError(result.error.issues[0]?.message ?? 'Check account details'); return; }
    }
    setBusy(true); setError('');
    try {
      if (accessRole === 'Admin' && role !== 'Manager') { setError('Subadmins can only create Manager accounts.'); return; }
      if (creating) await create({ data: { email, password, role, active, assignments: role === 'Manager' ? assignments : [] } });
      else if (selected) await save({ data: { userId: selected.id, role, active, assignments: role === 'Manager' ? assignments : [] } });
      setPassword(''); await load(); refresh(); setSelected(null); setCreating(false); notify(creating ? 'Account created' : 'Access updated');
    }
    catch (e) { console.error('Could not save access account', e); setError(userFacingError(e, 'Could not save access. Please try again.')); }
    finally { setBusy(false); }
  };
  return <section className="space-y-6">
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Users & Access</h1><Button variant="ghost" size="icon" aria-label="Create account" title="Create account" onClick={openCreate}><Plus className="size-4"/></Button></div>
    {error && !selected && !creating && <p role="alert" className="text-destructive text-sm">{error}</p>}
    <label className="flex items-center gap-2 rounded-full bg-card px-4 py-2"><Search className="size-4 text-muted-foreground" /><Input aria-label="Search accounts" placeholder="Search accounts" value={search} onChange={e => setSearch(e.currentTarget.value)} className="border-0 bg-transparent shadow-none" /></label><div className="space-y-2">{accounts.filter(a => `${a.email} ${a.role}`.toLowerCase().includes(search.toLowerCase())).map(a => <div key={a.id} className="flex items-center justify-between gap-3 rounded-lg bg-card px-4 py-4"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-primary"><UsersRound className="size-4" /></span><div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{a.email}</p><p className="text-xs text-muted-foreground">{a.role ?? 'No access'} · {a.active ? 'Active' : 'Inactive'}{a.role === 'Manager' ? ` · ${a.assignments.map(s => branches.find(b => b.id === s.branchId)?.name).filter(Boolean).join(', ')}` : ''}</p></div>{canManageAccount(a) && <Button size="icon" variant="ghost" aria-label={`Edit access for ${a.email}`} title="Edit access" onClick={() => edit(a)}><Pencil className="size-4"/></Button>}</div>)}</div>
    {(selected || creating) && <Dialog title={creating ? "Create account" : "Edit access"} description={selected?.email} onClose={close} compact autoHeight footer={<Button loading={busy} loadingText="Saving…" onClick={() => void submit()}>{creating ? 'Create account' : 'Save access'}</Button>}><div className="space-y-5">{creating && <><label className="block space-y-1 text-sm">Email<Input type="email" autoComplete="off" value={email} onChange={e => setEmail(e.currentTarget.value)} /></label><label className="block space-y-1 text-sm">Password<Input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.currentTarget.value)} /></label></>}<label className="block space-y-2 text-sm"><span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />Role</span><Select value={role} options={[...roleOptions]} onChange={v => setRole(v as AccessRole)}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={e => setActive(e.currentTarget.checked)}/>Active</label>{role === 'Manager' && assignableBranches.map(b => { const a = assignments.find(s => s.branchId === b.id); return <div key={b.id} className="space-y-3 rounded-lg bg-muted/30 p-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(a)} onChange={e => { const checked=e.currentTarget.checked; setAssignments(current => checked ? [...current,{branchId:b.id,canSend:true,canReceive:true}] : current.filter(s => s.branchId !== b.id)); }}/>{b.name}</label>{a && <div className="ml-6 flex flex-wrap gap-4 text-xs">{(['canSend','canReceive'] as const).map(key => <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={a[key]} onChange={e => { const checked=e.currentTarget.checked; setAssignments(current => current.map(s => s.branchId === b.id ? {...s,[key]:checked} : s)); }}/>{key === 'canSend' ? 'Send stock' : 'Receive stock'}</label>)}</div>}</div>; })}{error && <p role="alert" className="text-destructive text-sm">{error}</p>}</div></Dialog>}
  </section>;
}
