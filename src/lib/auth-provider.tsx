import { useCallback, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthContext, type AuthContextValue } from "./auth-context";

// Session restoration can include a token refresh and, in Lovable previews, a
// brokered storage read. Do not turn a slow restore into an apparent logout.
const AUTH_SESSION_TIMEOUT_MS = 30000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthContextValue["session"]>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let initialSessionLoaded = false;
    const finishInitialization = (nextSession: AuthContextValue["session"]) => {
      if (!mounted || initialSessionLoaded) return;
      initialSessionLoaded = true;
      setSession(nextSession);
      setLoading(false);
      window.clearTimeout(timeoutId);
    };
    const timeoutId = window.setTimeout(() => {
      if (!mounted || initialSessionLoaded) return;
      // Keep the provider alive for a late getSession() result. This prevents
      // a temporary network/storage delay from discarding a valid persisted
      // session and forcing the user to sign in again.
      console.warn("Supabase session initialization is taking longer than expected.");
      setLoading(false);
    }, AUTH_SESSION_TIMEOUT_MS);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      // INITIAL_SESSION is only a notification from Supabase. Let the
      // getSession() snapshot below decide the initial state so the callback
      // cannot race it with a transient null value.
      if (_event === "INITIAL_SESSION" && !initialSessionLoaded) return;
      initialSessionLoaded = true;
      setSession(nextSession);
      setLoading(false);
      window.clearTimeout(timeoutId);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        finishInitialization(data.session);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the Supabase session", error);
        finishInitialization(null);
      });

    return () => {
      mounted = false;
      window.clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session);
    setLoading(false);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setLoading(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, session, loading, signIn, updatePassword, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}
