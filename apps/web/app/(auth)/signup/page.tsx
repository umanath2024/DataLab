"use client";
import Link from "next/link";
import { useState } from "react";
import { signUpSchema } from "@satdl/validation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { GoogleSignIn } from "@/components/auth/GoogleSignIn";

export default function SignupPage() {
  const [form, setForm] = useState({ displayName: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = signUpSchema.safeParse(form);
    if (!v.success) return setError(v.error.issues[0]!.message);
    setBusy(true);
    setError(null);
    const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: v.data.email,
      password: v.data.password,
      options: { data: { display_name: v.data.displayName }, emailRedirectTo: `${site}/auth/callback?next=/dashboard` },
    });
    setBusy(false);
    if (error) return setError(error.message);
    if (data.session) window.location.href = "/dashboard";
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-bold">Check your email</h1>
        <p className="text-sm text-muted">We sent a confirmation link to <strong className="text-ink">{form.email}</strong>. Open it on this device to finish creating your account.</p>
        <Link href="/login" className="btn-ghost">Back to log in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-bold">Create your account</h1>
        <p className="text-sm text-muted">We only ask for what we need: a name to greet you, an email and a password.</p>
      </div>
      <GoogleSignIn onError={setError} />
      <div>
        <label className="label" htmlFor="name">First name or nickname</label>
        <input id="name" autoComplete="nickname" className="input" maxLength={60} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <p className="mt-1 text-xs text-muted">At least 8 characters.</p>
      </div>
      {error ? <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p> : null}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      <p className="text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-semibold text-primary underline">Log in</Link></p>
    </form>
  );
}
