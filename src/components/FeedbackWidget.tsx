"use client";

import { useState, type FormEvent } from "react";
import { LifeBuoy, X, Send, LoaderCircle, CheckCircle2 } from "lucide-react";
import type { LanguageCode } from "@/lib/types";

export default function FeedbackWidget({ word, language }: { word?: string; language?: LanguageCode }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("suggestion");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, email, subject, message, word, language, website }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to submit feedback.");
      setNotice({ ok: true, text: result.message || "Thank you for helping improve PolyDict." });
      setSubject(""); setMessage(""); setCategory("suggestion");
    } catch (error) { setNotice({ ok: false, text: error instanceof Error ? error.message : "Please try again." }); }
    finally { setBusy(false); }
  }

  return <>
    <button type="button" onClick={() => { setOpen(true); setNotice(null); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50 dark:border-emerald-900 dark:bg-zinc-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40">
      <LifeBuoy className="h-4 w-4" /> Support & feedback
    </button>
    {open && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-zinc-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-5 flex items-start justify-between gap-4"><div><span className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700 dark:text-emerald-400">We are listening</span><h2 id="feedback-title" className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white">Help us improve PolyDict</h2><p className="mt-1 text-sm text-zinc-500">Report an issue, suggest a word or share an idea.</p></div><button onClick={() => setOpen(false)} className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Close feedback"><X className="h-5 w-5" /></button></div>
        {notice && <div role="status" className={`mb-4 flex gap-2 rounded-xl border p-3 text-sm ${notice.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"}`}>{notice.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}{notice.text}</div>}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Feedback type<select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-normal dark:border-zinc-700 dark:bg-zinc-900"><option value="suggestion">General suggestion</option><option value="incorrect-definition">Incorrect definition</option><option value="incorrect-translation">Incorrect translation</option><option value="new-word">Suggest a new word</option><option value="bug-report">Report a bug</option><option value="other">Other</option></select></label>
          <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Your email<input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1.5 min-h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white" /></label>
          <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Subject<input required minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="A short summary" className="mt-1.5 min-h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white" /></label>
          <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Details<textarea required minLength={10} maxLength={4000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us what happened or what you would like to see..." className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white" /></label>
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden="true" />
          <button disabled={busy} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white shadow-lg shadow-emerald-900/15 hover:bg-emerald-800 disabled:opacity-60">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{busy ? "Sending..." : "Submit feedback"}</button>
          <p className="text-center text-xs text-zinc-500">Your message is handled securely and used to improve PolyDict.</p>
        </form>
      </div>
    </div>}
  </>;
}
