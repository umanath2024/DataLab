"use client";

import { useMemo, useState } from "react";
import type { ProfileSections } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";

type Kind = "text" | "number" | "date" | "select" | "bool" | "multi";
interface FieldDef { key: string; label: string; kind: Kind; options?: [string, string][]; hint?: string }
export interface SectionDef { id: string; title: string; intro: string; fields: FieldDef[] }

export const SECTIONS: SectionDef[] = [
  { id: "personal", title: "Personal", intro: "Only what we need. Your age is kept as a range.", fields: [
    { key: "ageRange", label: "Age range", kind: "select", options: [["", "Choose"], ["14_15", "14–15"], ["16_17", "16–17"], ["18_plus", "18 or older"], ["prefer_not", "Prefer not to say"]], hint: "SAT DataLab is for students aged 14 and over." },
    { key: "country", label: "Country", kind: "text" },
    { key: "stateRegion", label: "State or region", kind: "text" },
    { key: "timeZone", label: "Time zone", kind: "text", hint: "For example America/New_York. Used to time your daily challenge." },
    { key: "language", label: "Language", kind: "select", options: [["en", "English"], ["es", "Español"]] },
  ]},
  { id: "academic", title: "Academic", intro: "All optional.", fields: [
    { key: "gradeLevel", label: "Grade", kind: "select", options: [["", "Choose"], ["9", "9"], ["10", "10"], ["11", "11"], ["12", "12"], ["college", "College"], ["not_in_school", "Not in school"], ["prefer_not", "Prefer not to say"]] },
    { key: "schoolYear", label: "School year", kind: "text", hint: "For example 2026–27" },
    { key: "graduationYear", label: "Graduation year", kind: "number" },
    { key: "schoolName", label: "School name", kind: "text", hint: "Optional." },
    { key: "mathCourse", label: "Math course", kind: "text" },
    { key: "englishCourse", label: "English course", kind: "text" },
    { key: "academicLevel", label: "Course level", kind: "select", options: [["", "Choose"], ["standard", "Standard"], ["honors", "Honors"], ["ap", "AP"], ["ib", "IB"], ["other", "Other"], ["prefer_not", "Prefer not to say"]] },
    { key: "priorSatExperience", label: "Have you taken the SAT before?", kind: "select", options: [["none", "No"], ["once", "Once"], ["twice_or_more", "Twice or more"], ["prefer_not", "Prefer not to say"]] },
  ]},
  { id: "goals", title: "Goals", intro: "Helps us choose what to suggest first.", fields: [
    { key: "goals", label: "What are you working on?", kind: "multi", options: [["improve_data_reading", "Reading data better"], ["prepare_for_sat", "Preparing for the SAT"], ["build_confidence", "Building confidence"], ["learn_for_school", "Schoolwork"], ["other", "Something else"]] },
    { key: "targetTestDate", label: "Test date (optional)", kind: "date" },
    { key: "targetScore", label: "Target score (optional)", kind: "number", hint: "400–1600" },
  ]},
  { id: "learning", title: "Learning", intro: "How you like to learn.", fields: [
    { key: "preferences", label: "Preferences", kind: "multi", options: [["visual_examples", "Pictures and charts first"], ["step_by_step", "Step by step"], ["short_practice", "Short practice sessions"], ["timed_practice", "Timed practice"], ["explanations_first", "Read the explanation first"], ["practice_first", "Try first, then read"]] },
  ]},
  { id: "schedule", title: "Study schedule", intro: "A rough plan. Nothing is enforced.", fields: [
    { key: "weeklyMinutes", label: "Minutes per week", kind: "number", hint: "0–1200" },
    { key: "studyDays", label: "Days you study", kind: "multi", options: [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]] },
    { key: "preferredTime", label: "Usual time", kind: "select", options: [["flexible", "Flexible"], ["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]] },
  ]},
  { id: "accessibility", title: "Display and accessibility", intro: "Saved to your account. Some options are not applied to every screen yet.", fields: [
    { key: "fontSize", label: "Text size", kind: "select", options: [["default", "Default"], ["large", "Large"], ["xlarge", "Extra large"]] },
    { key: "highContrast", label: "High contrast", kind: "bool" },
    { key: "reduceMotion", label: "Reduce motion", kind: "bool" },
    { key: "soundEffects", label: "Sound effects", kind: "bool" },
    { key: "haptics", label: "Vibration feedback", kind: "bool" },
    { key: "chartDescriptions", label: "Describe charts in words", kind: "bool" },
    { key: "preferredVisualization", label: "Preferred chart style", kind: "select", options: [["auto", "Automatic"], ["table", "Table"], ["bar", "Bar"], ["line", "Line"]] },
  ]},
  { id: "notifications", title: "Notifications", intro: "All off until you turn them on.", fields: [
    { key: "practiceReminders", label: "Practice reminders", kind: "bool" },
    { key: "weeklySummary", label: "Weekly summary", kind: "bool" },
    { key: "newContent", label: "New questions", kind: "bool" },
    { key: "channelEmail", label: "Send by email", kind: "bool" },
    { key: "channelPush", label: "Send to this device", kind: "bool" },
  ]},
  { id: "privacy", title: "Privacy", intro: "You control what, if anything, is shared.", fields: [
    { key: "guardianEmail", label: "Parent or guardian email (optional)", kind: "text", hint: "You do not need a guardian to use SAT DataLab." },
    { key: "guardianInvolvement", label: "Guardian updates", kind: "select", options: [["none", "None"], ["weekly_summary", "Weekly summary"]] },
    { key: "guardianConsentConfirmed", label: "My guardian has agreed to these updates", kind: "bool" },
    { key: "analyticsOptIn", label: "Help improve SAT DataLab with anonymous usage data", kind: "bool" },
    { key: "marketingOptIn", label: "Product news by email", kind: "bool" },
  ]},
];


function valuesFrom(section: Record<string, unknown> | null, def: SectionDef): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of def.fields) {
    const v = section?.[f.key];
    out[f.key] = v ?? (f.kind === "bool" ? false : f.kind === "multi" ? [] : "");
  }
  return out;
}

export function ProfileForm({ initial, onSaved, active }: { initial: ProfileSections; onSaved: (s: ProfileSections) => void; active: string }) {
  const api = useMemo(() => browserApi(), []);
  const [values, setValues] = useState<Record<string, Record<string, unknown>>>(() =>
    Object.fromEntries(SECTIONS.map((d) => [d.id, valuesFrom((initial as unknown as Record<string, Record<string, unknown> | null>)[d.id] ?? null, d)])));
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const def = SECTIONS.find((s) => s.id === active) ?? SECTIONS[0]!;
  const [shownFor, setShownFor] = useState(active);
  if (shownFor !== active) { setShownFor(active); setStatus(null); }

  function set(section: string, key: string, v: unknown) {
    setValues((all) => ({ ...all, [section]: { ...all[section], [key]: v } }));
  }

  async function save() {
    setBusy(true);
    setStatus(null);
    try {
      const payload = { ...values[def.id] };
      const next = await api.saveProfileSection(def.id, payload);
      onSaved(next);
      setStatus({ ok: true, text: `${def.title} saved.` });
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message.replace(/^.*?: /, "") : "Could not save. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  const wide = (f: FieldDef) => f.kind === "multi" || f.kind === "bool" || Boolean(f.hint && f.hint.length > 60);
  return (
    <div className="space-y-4">
      <form className="card overflow-hidden" onSubmit={(e) => { e.preventDefault(); void save(); }} aria-labelledby={`sec-${def.id}`}>
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h2 id={`sec-${def.id}`} className="text-xl font-bold">{def.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{def.intro}</p>
        </div>
        <div className="grid gap-x-5 gap-y-4 px-5 py-5 sm:px-6 md:grid-cols-2">
          {def.fields.map((f) => (
            <div key={f.key} className={wide(f) ? "md:col-span-2" : ""}>
              <FieldInput sectionId={def.id} f={f} value={values[def.id]?.[f.key]} onChange={(v) => set(def.id, f.key, v)} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-alt/60 px-5 py-3 sm:px-6">
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : `Save ${def.title.toLowerCase()}`}</button>
          {status ? <p role="status" className={`text-sm font-medium ${status.ok ? "text-ok" : "text-bad"}`}>{status.text}</p> : null}
        </div>
      </form>
      {def.id === "privacy" ? <AccountActions deletionRequested={initial.deletionRequested} /> : null}
    </div>
  );
}

function FieldInput({ sectionId, f, value, onChange }: { sectionId: string; f: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = `${sectionId}-${f.key}`;
  const hint = f.hint ? <p id={`${id}-hint`} className="text-xs text-muted">{f.hint}</p> : null;
  if (f.kind === "bool") {
    return (
      <div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input id={id} type="checkbox" className="h-5 w-5" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} aria-describedby={f.hint ? `${id}-hint` : undefined} />
          {f.label}
        </label>
        {hint}
      </div>
    );
  }
  if (f.kind === "multi") {
    const arr = (value as string[]) ?? [];
    return (
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{f.label}</legend>
        <div className="flex flex-wrap gap-2">
          {(f.options ?? []).map(([v, l]) => {
            const on = arr.includes(v);
            return (
              <label key={v} className={`chip cursor-pointer ${on ? "border-primary" : ""}`}>
                <input type="checkbox" className="mr-1" checked={on} onChange={() => onChange(on ? arr.filter((x) => x !== v) : [...arr, v])} />
                {l}
              </label>
            );
          })}
        </div>
        {hint}
      </fieldset>
    );
  }
  if (f.kind === "select") {
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium">{f.label}</label>
        <select id={id} className="input" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} aria-describedby={f.hint ? `${id}-hint` : undefined}>
          {(f.options ?? []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {hint}
      </div>
    );
  }
  const type = f.kind === "number" ? "number" : f.kind === "date" ? "date" : "text";
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{f.label}</label>
      <input id={id} type={type} className="input" value={value === null || value === undefined ? "" : String(value)}
        onChange={(e) => onChange(e.target.value)} aria-describedby={f.hint ? `${id}-hint` : undefined} />
      {hint}
    </div>
  );
}

function AccountActions({ deletionRequested }: { deletionRequested: boolean }) {
  const api = useMemo(() => browserApi(), []);
  const [msg, setMsg] = useState<string | null>(null);
  const [requested, setRequested] = useState(deletionRequested);

  async function exportData() {
    try {
      const data = await api.exportLearningData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "satdl-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
      setMsg("Your data file has been downloaded.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not export your data.");
    }
  }

  async function requestDeletion() {
    if (!confirm("Request deletion of your account and data? Our team will process it. This cannot be undone.")) return;
    try {
      await api.requestAccountDeletion();
      setRequested(true);
      setMsg("Deletion requested. Our team will confirm once it is done.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not send the request.");
    }
  }

  return (
    <section className="card space-y-3 p-5" aria-labelledby="acct-h">
      <h3 id="acct-h" className="font-bold">Your data</h3>
      <div className="flex flex-wrap gap-3">
        <button className="btn-ghost" onClick={exportData}>Download my data</button>
        <button className="btn-ghost" onClick={requestDeletion} disabled={requested}>{requested ? "Deletion requested" : "Request account deletion"}</button>
      </div>
      {msg ? <p role="status" className="text-sm text-muted">{msg}</p> : null}
    </section>
  );
}

