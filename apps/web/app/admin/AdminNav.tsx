"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/admin", label: "Overview", exact: true },
    { href: "/admin/questions", label: "Questions" },
    { href: "/admin/questions/new", label: "New question", exact: true },
    { href: "/admin/import", label: "Import from image" },
    ...(isAdmin ? [{ href: "/admin/usage", label: "Usage & users" }, { href: "/admin/content", label: "Launch content" }, { href: "/admin/users", label: "Team & roles" }, { href: "/admin/analytics", label: "Analytics & algorithm" }] : []),
  ];
  return (
    <nav className="flex gap-1 overflow-x-auto px-2 pb-3 lg:flex-col lg:pb-0" aria-label="Content Studio">
      {items.map((i) => {
        const on = i.exact ? path === i.href : path.startsWith(i.href) && !(i.href === "/admin/questions" && path === "/admin/questions/new");
        return (
          <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-2.5 text-sm font-medium ${on ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
