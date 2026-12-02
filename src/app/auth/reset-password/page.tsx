"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password.length < 8 || password !== confirm) { setError(password !== confirm ? "Passwords do not match." : "Use at least 8 characters."); return; }
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) { setError("This password reset link is invalid or incomplete. Request a new one."); return; }
    setBusy(true);
    const result = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (result.error) setError(result.error.message || "Unable to reset password.");
    else { setSuccess(true); setTimeout(() => router.replace("/auth"), 1800); }
  }
  return <main className="flex min-h-[100dvh] items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950"><section className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-7 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"><Link href="/auth" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-500"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link><h1 className="text-2xl font-bold text-zinc-950 dark:text-white">Set a new password</h1><p className="mt-2 text-sm text-zinc-500">Choose a new password for your PolyDict account.</p>{error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}{success ? <p className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4" />Password updated. Redirecting to sign in…</p> : <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-semibold">New password<div className="relative mt-1.5"><LockKeyhole className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400" /><input required minLength={8} type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-11 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /><button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-3.5 text-zinc-400">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></label><label className="block text-sm font-semibold">Confirm new password<input required type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /></label><button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 font-bold text-white disabled:opacity-60">{busy && <LoaderCircle className="h-4 w-4 animate-spin" />}Update password</button></form>}</section></main>;
}
