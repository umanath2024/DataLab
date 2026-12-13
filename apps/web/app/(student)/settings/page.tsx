"use client";
import { useEffect, useState } from "react";
import { profileSchema } from "@satdl/validation";
import { useAuth } from "@/components/AuthProvider";
import { browserApi, supabaseBrowser } from "@/lib/supabase/client";
import type { ProfileSections } from "@satdl/types";
import { ProfileForm, SECTIONS } from "@/components/profile/ProfileSections";
import { PageBand } from "@/components/ui/PageBand";
import { ACCENT, Icon, type Accent } from "@/components/gamify/Icon";

const NAV: Record<string, { icon: string; accent: Accent }> = {
  account: { icon: "lock", accent: "indigo" },
  personal: { icon: "star", accent: "pink" },
  academic: { icon: "book", accent: "cyan" },
  goals: { icon: "target", accent: "lime" },
  learning: { icon: "magnifier", accent: "violet" },
  schedule: { icon: "calendar", accent: "yellow" },
  accessibility: { icon: "sun", accent: "cyan" },
  notifications: { icon: "bolt", accent: "pink" },
  privacy: { icon: "shield", accent: "indigo" },
};
const ROLE_NAME: Record<string, string> = { student: "Student", reviewer: "Reviewer", admin: "Administrator" };

export default function SettingsPage() {
  const { user, roles, signOut } = useAuth();
  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pw, setPw] = useState("");
  const [sections, setSections] = useState<ProfileSections | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [active, setActive] = useState("account");

  useEffect(() => {
    browserApi().getDashboard().then((d) => { setName(d.displayName ?? ""); setSavedName(d.displayName ?? ""); }).catch(() => {});
    browserApi().getProfileSections().then(setSections).catch(() => setLoadFailed(true));
  }, []);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const v = profileSchema.safeParse({ displayName: name });
    if (!v.success) return setMsg({ ok: false, text: v.error.issues[0]!.message });
    try {
      await browserApi().updateProfile(v.data.displayName);
      setSavedName(v.data.displayName);
      setMsg({ ok: true, text: "Name saved." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setMsg({ ok: false, text: "Use at least 8 characters." });
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
    setPw("");
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Password updated." });
  }

  const initials = (savedName || user?.email || "You").split(/[\s@.]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const items = [{ id: "account", title: "Account" }, ...SECTIONS.map((s) => ({ id: s.id, title: s.title }))];

  return (
    <div className="space-y-6">
      <PageBand accent="lime" compact titleId="acct-h" title={savedName || "Your account"} lead={user?.email ?? undefined}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#A3E635] font-display text-lg font-extrabold text-[#221C63]" aria-hidden>{initials}</span>
          {(roles.length ? roles : ["student"]).map((r) => (
            <span key={r} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">{ROLE_NAME[r] ?? r}</span>
          ))}
        </div>
      </PageBand>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:flex-col lg:self-start lg:overflow-visible">
          {items.map((it) => {
            const n = NAV[it.id] ?? NAV.account!, a = ACCENT[n.accent], on = active === it.id;
            return (
              <button key={it.id} type="button" onClick={() => { setActive(it.id); setMsg(null); }} aria-current={on ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-3 rounded-2xl px-2.5 text-left text-sm font-semibold transition ${on ? "bg-[#221C63] text-white shadow-card" : "text-ink hover:bg-surface"}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-xl ${a.fill} ${a.text}`}><Icon name={n.icon} className="h-4 w-4" strokeWidth={2.2} /></span>
                {it.title}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-4">
          {active === "account" ? (
            <>
              <section className="card overflow-hidden" aria-labelledby="account-h">
                <div className="border-b border-line px-5 py-4 sm:px-6">
                  <h2 id="account-h" className="text-xl font-bold">Account</h2>
                  <p className="mt-0.5 text-sm text-muted">Your name, sign-in email and password.</p>
                </div>
                <div className="divide-y divide-line">
                  <form onSubmit={saveName} className="grid gap-3 px-5 py-5 sm:px-6 md:grid-cols-[180px_minmax(0,1fr)_auto] md:items-center">
                    <label htmlFor="dn" className="text-sm font-semibold">Display name</label>
                    <input id="dn" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
                    <button className="btn-primary">Save name</button>
                  </form>
                  <div className="grid gap-1 px-5 py-5 sm:px-6 md:grid-cols-[180px_minmax(0,1fr)] md:items-center">
                    <p className="text-sm font-semibold">Email</p>
                    <p className="text-sm text-muted">{user?.email}</p>
                  </div>
                  <form onSubmit={changePassword} className="grid gap-3 px-5 py-5 sm:px-6 md:grid-cols-[180px_minmax(0,1fr)_auto] md:items-center">
                    <label htmlFor="npw" className="text-sm font-semibold">New password</label>
                    <input id="npw" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" />
                    <button className="btn-ghost">Update password</button>
                  </form>
                </div>
                {msg ? <p role="status" className={`border-t border-line px-5 py-3 text-sm font-medium sm:px-6 ${msg.ok ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{msg.text}</p> : null}
              </section>
              <section className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6" aria-labelledby="data-h">
                <div className="max-w-xl">
                  <h2 id="data-h" className="text-base font-bold">Your data</h2>
                  <p className="mt-0.5 text-sm text-muted">We store your email, name, practice activity and any profile details you choose to add. Your progress syncs across web, iPhone and Android. Download or delete it under Privacy.</p>
                </div>
                <button type="button" className="btn-ghost" onClick={() => setActive("privacy")}>Open privacy settings</button>
              </section>
              <button type="button" className="btn-ghost w-full sm:w-auto" onClick={signOut}>Log out</button>
            </>
          ) : sections ? (
            <ProfileForm initial={sections} onSaved={setSections} active={active} />
          ) : (
            <p className="card p-5 text-sm text-muted">{loadFailed ? "Your learning profile could not be loaded. Refresh the page to try again." : "Loading your learning profile…"}</p>
          )}
        </div>
      </div>
    </div>
  );
}
