import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { learningActivity, savedWord, searchHistory } from "@/lib/db/schema";
import type { LanguageCode } from "@/lib/types";

const languages: LanguageCode[] = ["en", "fr", "es", "tw", "ee"];

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return Response.json({ error: "Database is not configured." }, { status: 503 });
  const userId = session.user.id;
  const [favorites, history, activity] = await Promise.all([
    db.select({ word: savedWord.word, language: savedWord.language }).from(savedWord).where(eq(savedWord.userId, userId)),
    db.select({ word: searchHistory.word, language: searchHistory.language, searchedAt: searchHistory.searchedAt }).from(searchHistory).where(eq(searchHistory.userId, userId)).orderBy(searchHistory.searchedAt),
    db.select({ activityDate: learningActivity.activityDate }).from(learningActivity).where(eq(learningActivity.userId, userId)),
  ]);
  return Response.json({ favorites, history: history.map((item) => ({ ...item, timestamp: item.searchedAt.getTime() })), learningDates: [...new Set(activity.map((item) => item.activityDate))] });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return Response.json({ error: "Database is not configured." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid sync payload." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const userId = session.user.id;
  const favoriteItems = Array.isArray(data.favorites) ? data.favorites.filter((item): item is { word: string; language: LanguageCode } => Boolean(item) && typeof item === "object" && typeof (item as {word?: unknown}).word === "string" && (item as {word: string}).word.length <= 100 && languages.includes((item as {language: LanguageCode}).language)).slice(0, 500) : [];
  const historyItems = Array.isArray(data.history) ? data.history.filter((item): item is { word: string; language: LanguageCode; timestamp: number } => Boolean(item) && typeof item === "object" && typeof (item as {word?: unknown}).word === "string" && (item as {word: string}).word.length <= 100 && typeof (item as {timestamp?: unknown}).timestamp === "number" && Number.isFinite((item as {timestamp: number}).timestamp) && languages.includes((item as {language: LanguageCode}).language)).slice(0, 100) : [];
  const dates = Array.isArray(data.learningDates) ? data.learningDates.filter((date): date is string => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)).slice(0, 365) : [];
  await db.delete(savedWord).where(eq(savedWord.userId, userId));
  await db.delete(searchHistory).where(eq(searchHistory.userId, userId));
  await db.delete(learningActivity).where(eq(learningActivity.userId, userId));
  if (favoriteItems.length) await db.insert(savedWord).values(favoriteItems.map((item) => ({ id: randomUUID(), userId, word: item.word, language: item.language })));
  if (historyItems.length) await db.insert(searchHistory).values(historyItems.map((item) => ({ id: randomUUID(), userId, word: item.word, language: item.language, searchedAt: new Date(item.timestamp) })));
  if (dates.length) await db.insert(learningActivity).values(dates.map((activityDate) => ({ id: randomUUID(), userId, activityDate, activityType: "lookup" })));
  return Response.json({ ok: true });
}
