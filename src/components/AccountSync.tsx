"use client";
import { useEffect, useRef } from "react";
import { authClient } from "@/lib/auth-client";
import { useAppStore } from "@/lib/store";
import type { LanguageCode, SearchHistoryItem } from "@/lib/types";

export default function AccountSync() {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const readyUser = useRef<string | null>(null);
  const { favorites, history, learningDates, sourceLang } = useAppStore();

  // First sign-in: merge browser data with the account's saved data.
  useEffect(() => {
    if (!userId) { readyUser.current = null; return; }
    if (readyUser.current === userId) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/account/sync");
        if (!response.ok) return;
        const cloud = await response.json() as { favorites: Array<{word:string;language:string}>; history: Array<{word:string;language:string;timestamp:number}>; learningDates: string[] };
        if (cancelled) return;
        const local = useAppStore.getState();
        const mergedFavorites = [...new Set([...cloud.favorites.map((item) => item.word), ...local.favorites])];
        const cloudHistory: SearchHistoryItem[] = cloud.history.map((item) => ({ word: item.word, language: item.language as LanguageCode, timestamp: item.timestamp }));
        const mergedHistory = [...new Map([...cloudHistory, ...local.history].map((item) => [`${item.word}:${item.language}`, item])).values()].sort((a,b) => b.timestamp-a.timestamp).slice(0,100);
        const mergedDates = [...new Set([...cloud.learningDates, ...local.learningDates])].slice(0,365);
        readyUser.current = userId;
        useAppStore.setState({ favorites: mergedFavorites, history: mergedHistory, learningDates: mergedDates });
      } catch (error) { console.warn("PolyDict cloud sync is temporarily unavailable:", error); }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  // Persist subsequent local changes to the signed-in account.
  useEffect(() => {
    if (!userId || readyUser.current !== userId) return;
    const timer = window.setTimeout(() => {
      void fetch("/api/account/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorites: favorites.map((word) => ({ word, language: sourceLang })), history, learningDates }),
      }).catch((error) => console.warn("PolyDict cloud sync failed:", error));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [userId, favorites, history, learningDates, sourceLang]);
  return null;
}
