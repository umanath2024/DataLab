import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { clearUserCache } from "./data";

interface AuthCtx { session: Session | null; ready: boolean; signOut: () => Promise<void> }
const Ctx = createContext<AuthCtx>({ session: null, ready: false, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <Ctx.Provider value={{ session, ready, signOut: async () => { await supabase.auth.signOut(); await clearUserCache(); } }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
export const cacheKey = (session: Session | null, name: string) => (session ? `satdl:${session.user.id}:${name}` : null);
