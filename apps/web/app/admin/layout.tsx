import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionInfo } from "@/lib/supabase/server";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { AdminNav } from "./AdminNav";
import { AdminSignOut } from "@/components/admin/AdminSignOut";

export const dynamic = "force-dynamic";

/**
 * Content Studio shell. Role is verified on the SERVER on every request
 * (second check after proxy.ts; every admin RPC checks a third time).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSessionInfo();
  if (!s.userId) redirect("/login?next=/admin");
  const isStaff = s.roles.includes("admin") || s.roles.includes("reviewer");
  if (!isStaff) {
    return (
      <main id="main" className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">Content Studio is for staff</h1>
          <p className="mt-2 text-sm text-muted">Your account ({s.email}) doesn&apos;t have reviewer or administrator access. Ask an administrator to grant it.</p>
          <Link href="/dashboard" className="btn-primary mt-5">Back to learning</Link>
        </div>
      </main>
    );
  }
  const isAdmin = s.roles.includes("admin");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-white/10 bg-brand-ink text-white lg:min-h-screen lg:border-b-0">
        <div className="flex items-center justify-between gap-2 px-4 py-4 lg:block">
          <Link href="/admin" className="[&_span]:!text-white"><Logo suffix="Studio" /></Link>
          <div className="flex items-center gap-2 lg:hidden"><ThemeToggle /><AdminSignOut /></div>
        </div>
        <AdminNav isAdmin={isAdmin} />
        <div className="hidden px-4 py-6 text-xs text-white/60 lg:block">
          <p className="truncate">{s.email}</p>
          <p className="mt-0.5 font-semibold uppercase tracking-wider text-brand-amber">{isAdmin ? "Administrator" : "Reviewer"}</p>
          <Link href="/dashboard" className="mt-3 inline-block underline">← Student app</Link>
          <div className="mt-4"><AdminSignOut /></div>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="hidden justify-end px-6 pt-4 lg:flex"><ThemeToggle /></div>
        <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:pt-2">{children}</main>
      </div>
    </div>
  );
}
