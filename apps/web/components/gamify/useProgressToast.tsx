"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Gamification } from "@satdl/types";
import { diffProgress, levelFromXp } from "@satdl/shared";
import { browserApi } from "@/lib/supabase/client";
import { Icon } from "./Icon";

export interface ProgressToast { xp: number; badges: string[]; level: number | null; streak: number | null }

/**
 * Snapshots progress before an answer and diffs it after, so the "+XP" and
 * badge toasts always reflect what the server actually awarded (resubmitting a
 * solved question awards nothing, and the toast then simply doesn't appear).
 * Entirely best-effort: any failure leaves the answer flow untouched.
 */
export function useProgressToast() {
  const before = useRef<Gamification | null>(null);
  const [toast, setToast] = useState<ProgressToast | null>(null);

  const snapshot = useCallback(async () => {
    try { before.current = await browserApi().getGamification(); } catch { before.current = null; }
  }, []);
  useEffect(() => { void snapshot(); }, [snapshot]);

  const settle = useCallback(async () => {
    const b = before.current;
    if (!b) return;
    try {
      const a = await browserApi().getGamification();
      const d = diffProgress({ g: b, attempts: 0, accuracy: null }, { g: a, attempts: 0, accuracy: null });
      before.current = a;
      if (d.xp > 0 || d.newBadges.length) {
        setToast({ xp: d.xp, badges: d.newBadges.map((x) => x.name), level: d.levelUp ? levelFromXp(a.xp).level : null, streak: a.streak.current > b.streak.current ? a.streak.current : null });
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  return { toast, dismiss: () => setToast(null), snapshot, settle };
}

export function ProgressToastView({ toast, onClose }: { toast: ProgressToast | null; onClose: () => void }) {
  if (!toast) return null;
  return (
    <div role="status" aria-live="polite" className="anim-rise fixed inset-x-4 bottom-20 z-40 mx-auto max-w-sm rounded-2xl border border-indigo bg-surface p-4 shadow-lg md:bottom-6 md:left-auto md:right-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo text-white"><Icon name="bolt" /></span>
        <div className="min-w-0 flex-1 text-sm">
          {toast.xp > 0 ? <p className="text-base font-extrabold text-indigo-ink">+{toast.xp} XP</p> : null}
          {toast.level ? <p className="font-semibold">Level up! You are now level {toast.level}.</p> : null}
          {toast.streak ? <p className="text-pink-ink font-semibold">{toast.streak}-day streak</p> : null}
          {toast.badges.map((b) => <p key={b} className="font-semibold text-yellow-ink">Badge unlocked: {b}</p>)}
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-alt" aria-label="Dismiss"><Icon name="x" className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
