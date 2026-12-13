"use client";
import { useEffect, useState } from "react";
import { profileSchema } from "@satdl/validation";
import { useAuth } from "@/components/AuthProvider";
import { browserApi, supabaseBrowser } from "@/lib/supabase/client";
import type { ProfileSections } from "@satdl/types";
import { ProfileForm } from "@/components/profile/ProfileSections";

export default function SettingsPage() {
  const { user, roles, signOut } = useAuth();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pw, setPw] = useState("");
  const [sections, setSections] = useState<ProfileSections | null>(null);

  useEffect(() => {
    browserApi().getDashboard().then((d) => setName(d.displayName ?? "")).catch(() => {});
    browserApi().getProfileSections().then(setSections).catch(() => setSections(null));
  }, []);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const v = profileSchema.safeParse({ displayName: name });
    if (!v.success) return setMsg({ ok: false, text: v.error.issues[0]!.message });
    try {
      await browserApi().updateProfile(v.data.displayName);
      setMsg({ ok: true, text: "Profile saved." });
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

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-extrabold">Account settings</h1>
      {msg ? <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{msg.text}</p> : null}
      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Profile</h2>
        <p className="text-sm text-muted">Signed in as <strong className="text-ink">{user?.email}</strong> · Role: {roles.join(", ") || "student"}</p>
        <form onSubmit={saveName} className="flex gap-2">
          <label htmlFor="dn" className="sr-only">Display name</label>
          <input id="dn" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Display name" />
          <button className="btn-primary">Save</button>
        </form>
      </section>
      <section className="space-y-3" aria-labelledby="learning-profile-h">
        <h2 id="learning-profile-h" className="text-lg font-bold">Learning profile</h2>
        {sections ? <ProfileForm initial={sections} onSaved={setSections} /> : <p className="text-sm text-muted">Your learning profile could not be loaded right now.</p>}
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Change password</h2>
        <form onSubmit={changePassword} className="flex gap-2">
          <label htmlFor="npw" className="sr-only">New password</label>
          <input id="npw" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" />
          <button className="btn-primary">Update</button>
        </form>
      </section>
      <section className="card space-y-2 p-5">
        <h2 className="font-bold">Privacy</h2>
        <p className="text-sm text-muted">SAT DataLab stores your email, display name, your practice activity (answers, time spent, bookmarks), and any optional learning profile details you choose to fill in. You can download all of it or request deletion from the Privacy tab in your learning profile. Your progress syncs across web, iPhone and Android when you sign in with the same account.</p>
      </section>
      <button className="btn-ghost w-full" onClick={signOut}>Log out</button>
    </div>
  );
}
