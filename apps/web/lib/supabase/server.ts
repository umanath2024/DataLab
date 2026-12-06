import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { AppRole } from "@satdl/types";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // called from a Server Component — the proxy refreshes the session instead
        }
      },
    },
  });
}

/** Server-side identity + roles, verified against Supabase Auth (not just the cookie). */
export async function getSessionInfo(): Promise<{ userId: string | null; email: string | null; roles: AppRole[] }> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { userId: null, email: null, roles: [] };
  const { data: roles } = await sb.rpc("get_my_roles");
  return { userId: data.user.id, email: data.user.email ?? null, roles: (roles as AppRole[]) ?? [] };
}
