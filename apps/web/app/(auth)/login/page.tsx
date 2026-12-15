"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signInSchema } from "@satdl/validation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { GoogleSignIn } from "@/components/auth/GoogleSignIn";

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(params.get("error"));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = signInSchema.safeParse({ email, password });
    if (!v.success) return setError(v.error.issues[0]!.message);
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword(v.data);
    setBusy(false);
    if (error) return setError(error.message === "Invalid login credentials" ? "Email or password is incorrect." : error.message);
    window.location.href = safeNext(params.get("next"));
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-bold">Welcome back</h1>
        <p className="text-sm text-muted">Log in to continue practicing.</p>
      </div>
      <GoogleSignIn next={safeNext(params.get("next"))} onError={setError} />
      {params.get("reset") ? <p className="rounded-lg bg-ok-bg px-3 py-2 text-sm text-ok">Password updated. Log in with your new password.</p> : null}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label className="label" htmlFor="password">Password</label>
          <Link href="/forgot-password" className="mb-1 text-xs text-primary underline">Forgot password?</Link>
        </div>
        <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      {error ? <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p> : null}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <p className="text-center text-sm text-muted">New here? <Link href="/signup" className="font-semibold text-primary underline">Create an account</Link></p>
    </form>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
