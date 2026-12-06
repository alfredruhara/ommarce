import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-context';
import { canOpenPath, type AccessRole, type Assignment } from './access';

type Access = { role: AccessRole | null; assignments: Assignment[]; loading: boolean; error: string; refresh: () => void; canOpen: (path: string) => boolean };
const holder = globalThis as typeof globalThis & { __ommarceAccessContext?: ReturnType<typeof createContext<Access | null>> };
const Context = holder.__ommarceAccessContext ?? (holder.__ommarceAccessContext = createContext<Access | null>(null));

const previewAccess: Access = {
  role: null,
  assignments: [],
  loading: false,
  error: '',
  refresh: () => {},
  canOpen: () => true,
};

export function AccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user ? (
    <AccountAccessProvider key={user.id}>{children}</AccountAccessProvider>
  ) : (
    <Context.Provider value={previewAccess}>{children}</Context.Provider>
  );
}

function AccountAccessProvider({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState({ ...previewAccess, loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    setAccess(current => ({ ...current, loading: true }));
    void Promise.all([
      supabase.rpc('ommarce_role'),
      supabase.from('user_branch_assignments').select('branch_id,can_send,can_receive'),
    ]).then(([roleResult, assignmentResult]) => {
      if (roleResult.error || assignmentResult.error) throw new Error('Access check failed');
      if (!alive) return;
      const role = roleResult.data;
      setAccess(role ? {
        ...previewAccess,
        role,
        assignments: assignmentResult.data.map(row => ({
          branchId: row.branch_id,
          canSend: row.can_send,
          canReceive: row.can_receive,
        })),
        canOpen: path => canOpenPath(role, path),
      } : previewAccess);
    }).catch(() => {
      if (alive) setAccess({ ...previewAccess, error: 'Could not verify your workspace access.' });
    });
    return () => { alive = false; };
  }, [version]);
  return (
    <Context.Provider value={{ ...access, refresh: () => setVersion(v => v + 1) }}>
      {children}
    </Context.Provider>
  );
}
export function useAccess() {
  const value = useContext(Context);
  if (!value) throw new Error('Access provider missing');
  return value;
}
