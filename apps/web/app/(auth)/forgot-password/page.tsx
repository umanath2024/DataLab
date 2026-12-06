"use client";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!z.string().email().safeParse(email.trim()).success) return setError("Enter a valid email address.");
    setBusy(true);
    const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${site}/auth/callback?next=/reset-password` });
    setBusy(false);
    // Always show the same message so the form can't be used to discover accounts.
    if (error && !/rate/i.test(error.message)) console.warn(error.message);
    if (error && /rate/i.test(error.message)) return setError("Too many requests. Please wait a minute and try again.");
    setSent(true);
  }

  return sent ? (
    <div className="space-y-3 text-center">
      <h1 className="text-2xl font-bold">Check your email</h1>
      <p className="text-sm text-muted">If an account exists for that address, a reset link is on its way.</p>
      <Link href="/login" className="btn-ghost">Back to log in</Link>
    </div>
  ) : (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <h1 className="text-2xl font-bold">Reset your password</h1>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {error ? <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p> : null}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      <p className="text-center text-sm"><Link href="/login" className="text-primary underline">Back to log in</Link></p>
    </form>
  );
}
