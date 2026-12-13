"use client";
import { useAuth } from "@/components/AuthProvider";

/** Log out of Content Studio (signs out of the whole site). */
export function AdminSignOut({ className = "" }: { className?: string }) {
  const { signOut } = useAuth();
  return (
    <button type="button" onClick={() => void signOut()}
      className={`rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className}`}>
      Log out
    </button>
  );
}
