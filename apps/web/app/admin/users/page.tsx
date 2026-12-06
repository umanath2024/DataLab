"use client";
import { useState } from "react";
import type { AppRole } from "@satdl/types";
import { z } from "zod";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";

export default function UsersPage() {
  const { isAdmin } = useAuth();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("reviewer");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isAdmin) return <p className="card p-6 text-sm">Only administrators can manage roles.</p>;

  async function apply(grant: boolean) {
    if (!z.string().email().safeParse(email.trim()).success) return setMsg({ ok: false, text: "Enter a valid email." });
    try {
      await browserApi().adminSetRole(email.trim(), role, grant);
      setMsg({ ok: true, text: `${grant ? "Granted" : "Removed"} ${role} ${grant ? "to" : "from"} ${email.trim()}.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Team & roles</h1>
      <p className="text-sm text-muted">Everyone starts as a <strong>student</strong>. <strong>Reviewers</strong> can create and edit drafts and approve content. <strong>Administrators</strong> can also publish, archive and manage roles. The person must have signed up first. All changes are recorded in the audit log.</p>
      <div className="card space-y-3 p-5">
        <label className="block"><span className="label">Account email</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block"><span className="label">Role</span>
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as AppRole)}><option value="reviewer">Reviewer</option><option value="admin">Administrator</option></select>
        </label>
        <div className="flex gap-2"><button className="btn-primary" onClick={() => apply(true)}>Grant role</button><button className="btn-ghost" onClick={() => apply(false)}>Remove role</button></div>
        {msg ? <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{msg.text}</p> : null}
      </div>
    </div>
  );
}
