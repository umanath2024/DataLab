"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuth } from "@/components/AuthProvider";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z" },
  { href: "/learn", label: "Learn", icon: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" },
  { href: "/adaptive", label: "Adaptive", icon: "M3 17l6-6 4 4 8-8M15 7h6v6" },
  { href: "/review", label: "Review", icon: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" },
  { href: "/settings", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" },
];

/** Screens where a question is on screen: the top bar gets out of the way. */
const FOCUS_PREFIXES = ["/q/", "/adaptive", "/review-queue", "/diagnostic"];

/**
 * On question screens the top bar slides up out of view and comes back when the pointer
 * reaches the top edge, when the page is scrolled up, when it receives keyboard focus,
 * or when the small "Menu" tab is pressed. Elsewhere it stays put as before.
 */
function useAutoHideBar(focus: boolean) {
  const [shown, setShown] = useState(!focus);
  const timer = useRef<number | undefined>(undefined);
  const barRef = useRef<HTMLElement>(null);
  const reveal = useCallback(() => { window.clearTimeout(timer.current); setShown(true); }, []);
  const hideSoon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!barRef.current?.contains(document.activeElement) && !barRef.current?.matches(":hover")) setShown(false);
    }, 250);
  }, []);
  useEffect(() => { setShown(!focus); }, [focus]);
  useEffect(() => {
    if (!focus) return;
    let lastY = window.scrollY;
    // Only the very top edge reveals the bar, so links near the top of the page stay clickable.
    const onMove = (e: MouseEvent) => { if (e.clientY <= 6) reveal(); else if (e.clientY > 80) hideSoon(); };
    // Scroll-to-reveal only on touch screens, where there is no pointer to bring the bar back.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const onScroll = () => {
      if (!touch) return;
      const y = window.scrollY;
      if (y < lastY - 8) reveal(); else if (y > lastY + 8) hideSoon();
      lastY = y;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("scroll", onScroll); window.clearTimeout(timer.current); };
  }, [focus, reveal, hideSoon]);
  return { shown, reveal, hideSoon, barRef };
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { isStaff, signOut } = useAuth();
  const focus = FOCUS_PREFIXES.some((p) => path.startsWith(p));
  const bar = useAutoHideBar(focus);
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      {focus && !bar.shown ? (
        <button type="button" onClick={bar.reveal} aria-label="Show navigation"
          className="fixed left-1/2 top-0 z-40 -translate-x-1/2 rounded-b-lg border border-t-0 border-line bg-surface px-3 py-0.5 text-[11px] font-semibold text-muted shadow-sm hover:text-ink">
          Menu ▾
        </button>
      ) : null}
      <header ref={bar.barRef} onFocus={bar.reveal} onMouseEnter={bar.reveal} onMouseLeave={focus ? bar.hideSoon : undefined} onBlur={focus ? bar.hideSoon : undefined}
        data-autohide={focus ? (bar.shown ? "shown" : "hidden") : undefined}
        className={focus
          ? `fixed inset-x-0 top-0 z-40 border-b border-line bg-bg/95 backdrop-blur transition-transform duration-200 motion-reduce:transition-none ${bar.shown ? "translate-y-0 shadow-md" : "-translate-y-full"}`
          : "sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur"}>
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5 sm:px-6">
          <Link href="/dashboard" aria-label="Dashboard"><Logo /></Link>
          <nav className="ml-4 hidden gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={path.startsWith(n.href) ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${path.startsWith(n.href) ? "bg-surface-alt text-primary" : "text-muted hover:text-ink"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {isStaff ? <Link href="/admin" className="btn-ghost hidden text-xs sm:inline-flex">Content Studio →</Link> : null}
            <ThemeToggle />
            <button className="btn-ghost hidden text-xs sm:inline-flex" onClick={signOut}>Log out</button>
          </div>
        </div>
      </header>
      <main id="main" className={`mx-auto max-w-7xl px-4 sm:px-6 ${focus ? "pb-6 pt-10" : "py-6"}`}>{children}</main>
      {/* phone tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface md:hidden" aria-label="Main">
        {NAV.map((n) => {
          const on = path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? "text-primary" : "text-muted"}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={n.icon} /></svg>
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
