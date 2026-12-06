"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { AppRole } from "@satdl/types";
import { browserApi, supabaseBrowser } from "@/lib/supabase/client";

interface AuthState {
  user: User | null;
  roles: AppRole[];
  loading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState>({
  user: null, roles: [], loading: true, isStaff: false, isAdmin: false, signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sb = supabaseBrowser();
    const load = async (u: User | null) => {
      setUser(u);
      setRoles(u ? await browserApi().myRoles().catch(() => []) : []);
      setLoading(false);
    };
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => load(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthState = {
    user, roles, loading,
    isStaff: roles.includes("admin") || roles.includes("reviewer"),
    isAdmin: roles.includes("admin"),
    signOut: async () => {
      await supabaseBrowser().auth.signOut();
      window.location.href = "/";
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
