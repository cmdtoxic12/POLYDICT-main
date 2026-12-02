"use client";
import Link from "next/link";
import { useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function AccountControls() {
  const { data: session, isPending } = authClient.useSession();
  const [busy, setBusy] = useState(false);
  if (isPending) return <span className="h-10 w-10 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />;
  if (!session) return <Link href="/auth" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"><UserRound className="h-4 w-4" /><span className="hidden sm:inline">Sign in</span></Link>;
  return <button type="button" disabled={busy} onClick={async () => { setBusy(true); await authClient.signOut(); setBusy(false); window.location.reload(); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"><UserRound className="h-4 w-4" /><span className="hidden max-w-24 truncate sm:inline">{session.user.name || "Account"}</span><LogOut className="h-4 w-4" /></button>;
}
