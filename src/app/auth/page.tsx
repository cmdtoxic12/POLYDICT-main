"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Eye, EyeOff, ArrowLeft, Mail, LockKeyhole, UserRound, Chrome, LoaderCircle, CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(""); const [error, setError] = useState("");
  const router = useRouter();
  const callbackURL = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("callbackURL") || "/" : "/";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (mode === "register" && password !== confirm) { setError("Your passwords do not match."); return; }
    if (mode !== "forgot" && password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    setBusy(true);
    try {
      if (mode === "register") {
        const result = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL });
        if (result.error) throw new Error(result.error.message || "Registration failed.");
        setNotice("Account created. Check your inbox for an email verification link before signing in."); setMode("login");
      } else if (mode === "forgot") {
        const result = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: `${window.location.origin}/auth/reset-password` });
        if (result.error) throw new Error(result.error.message || "Could not request password reset.");
        setNotice("If an account exists for this email, a password reset link will be sent.");
      } else {
        const result = await authClient.signIn.email({ email: email.trim(), password, callbackURL });
        if (result.error) throw new Error(result.error.message || "Unable to sign in.");
        router.replace(callbackURL); router.refresh();
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    setBusy(true); setError("");
    const result = await authClient.signIn.social({ provider: "google", callbackURL });
    if (result.error) { setError(result.error.message || "Google sign-in is unavailable. Check the OAuth configuration."); setBusy(false); }
  }

  const title = mode === "register" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back";
  return <main className="flex min-h-[100dvh] items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-100 via-zinc-50 to-white px-4 py-10 dark:from-emerald-950/50 dark:via-zinc-950 dark:to-zinc-950">
    <div className="w-full max-w-md">
      <Link href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 hover:text-emerald-700 dark:text-zinc-300"><ArrowLeft className="h-4 w-4" /> Back to PolyDict</Link>
      <section className="rounded-[2rem] border border-white/80 bg-white/90 p-6 shadow-2xl shadow-emerald-950/10 backdrop-blur-xl sm:p-8 dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mb-7 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-700 text-white shadow-lg shadow-emerald-900/20"><BookOpen className="h-7 w-7" /></span><p className="mt-3 text-xs font-bold uppercase tracking-[.2em] text-emerald-700 dark:text-emerald-400">PolyDict account</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">{title}</h1><p className="mt-2 text-sm text-zinc-500">Save words, track your learning and continue anywhere.</p></div>
        {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
        {notice && <p role="status" className="mb-4 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</p>}
        {mode !== "forgot" && <>{process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true" && <button type="button" onClick={googleSignIn} disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"><Chrome className="h-4 w-4" />Continue with Google</button>}<div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" /><span className="text-xs font-medium text-zinc-400">{process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true" ? "OR CONTINUE WITH EMAIL" : "SIGN IN WITH EMAIL"}</span><span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" /></div></>}
        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Full name<div className="relative mt-1.5"><UserRound className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" /><input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /></div></label>}
          <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Email address<div className="relative mt-1.5"><Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" /><input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /></div></label>
          {mode !== "forgot" && <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Password<div className="relative mt-1.5"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" /><input required type={showPassword ? "text" : "password"} minLength={8} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-12 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 rounded-lg p-1 text-zinc-400" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></label>}
          {mode === "register" && <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">Confirm password<input required type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Enter password again" className="mt-1.5 min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white" /></label>}
          {mode === "login" && <div className="-mt-1 text-right"><button type="button" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">Forgot password?</button></div>}
          <button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:opacity-60">{busy && <LoaderCircle className="h-4 w-4 animate-spin" />}{mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}</button>
        </form>
        <p className="mt-6 text-center text-sm text-zinc-500">{mode === "register" ? "Already have an account?" : mode === "forgot" ? "Remembered your password?" : "New to PolyDict?"} <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); setNotice(""); }} className="font-bold text-emerald-700 hover:underline dark:text-emerald-400">{mode === "register" || mode === "forgot" ? "Sign in" : "Create account"}</button></p>
        <p className="mt-5 text-center text-[11px] leading-5 text-zinc-400">By continuing, you agree to use PolyDict responsibly. Your account data is stored securely.</p>
      </section>
      <p className="mt-5 text-center text-xs text-zinc-400">PolyDict · Words connect us</p>
    </div>
  </main>;
}
