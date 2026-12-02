import { NextRequest, NextResponse } from "next/server";
import type { LanguageCode } from "@/lib/types";

export const runtime = "nodejs";

const SUPPORTED_LANGUAGES = new Set<LanguageCode>(["en", "fr", "es", "tw", "ee"]);
const WIKTIONARY_API = "https://en.wiktionary.org/api/rest_v1/page/definition";
const USER_AGENT = "PolyDict/2.0 (multilingual dictionary lookup; https://polydict2.vercel.app)";

type WiktionaryDefinition = { definition?: string; examples?: string[] };
type WiktionaryGroup = {
  partOfSpeech?: string;
  language?: string;
  definitions?: WiktionaryDefinition[];
};
type WiktionaryResponse = Record<string, WiktionaryGroup[]>;

function cleanMarkup(value: string): string {
  return value
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<\/?(?:p|li|ol|ul|div|span|a|b|i|strong|em|small|sup|sub)[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWiktionary(title: string): Promise<WiktionaryResponse | null> {
  try {
    const response = await fetch(`${WIKTIONARY_API}/${encodeURIComponent(title)}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return null;
    return (await response.json()) as WiktionaryResponse;
  } catch {
    return null;
  }
}

async function findAlternativeTitles(word: string): Promise<string[]> {
  try {
    const url = new URL("https://en.wiktionary.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query", list: "search", srsearch: word, srlimit: "5", format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data?.query?.search ?? []).map((item: { title?: string }) => item.title).filter((title: unknown): title is string => typeof title === "string");
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const word = (request.nextUrl.searchParams.get("word") ?? "").trim().replace(/\s+/g, " ");
  const language = request.nextUrl.searchParams.get("language") as LanguageCode | null;

  if (!word || word.length > 100 || !language || !SUPPORTED_LANGUAGES.has(language)) {
    return NextResponse.json({ error: "A valid word and supported language are required." }, { status: 400 });
  }

  const target = request.nextUrl.searchParams.get("target") as LanguageCode | null;
  if (target) {
    if (!SUPPORTED_LANGUAGES.has(target) || language === "tw" || language === "ee" || target === "tw" || target === "ee") {
      return NextResponse.json({ error: "Translation is unavailable for this language pair." }, { status: 400 });
    }
    try {
      const translationUrl = new URL("https://api.mymemory.translated.net/get");
      translationUrl.search = new URLSearchParams({ q: word, langpair: `${language}|${target}` }).toString();
      const translationResponse = await fetch(translationUrl, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(7000),
        });
      if (!translationResponse.ok) return NextResponse.json({ translation: null });
      const translationData = await translationResponse.json();
      const translation = translationData.responseStatus === 200 ? translationData.responseData?.translatedText : null;
      return NextResponse.json({ translation: typeof translation === "string" ? translation : null });
    } catch {
      return NextResponse.json({ translation: null });
    }
  }

  const titles = [word, word.toLocaleLowerCase()];
  let data: WiktionaryResponse | null = null;
  let matchedTitle = word;

  for (const title of [...new Set(titles)]) {
    data = await fetchWiktionary(title);
    if (data?.[language]?.length) {
      matchedTitle = title;
      break;
    }
    data = null;
  }

  // Search can find the correctly accented Wiktionary page when the learner
  // enters an unaccented spelling (for example, "etudiant" -> "étudiant").
  if (!data) {
    const alternatives = await findAlternativeTitles(word);
    for (const title of alternatives) {
      const candidate = await fetchWiktionary(title);
      if (candidate?.[language]?.length) {
        data = candidate;
        matchedTitle = title;
        break;
      }
    }
  }

  if (!data) return NextResponse.json({ error: "No entry found for this word in the selected language." }, { status: 404 });

  const groups = data[language] ?? [];
  const meanings = groups.flatMap((group) => (group.definitions ?? []).map((item) => ({
    partOfSpeech: group.partOfSpeech || "unknown",
    definition: cleanMarkup(item.definition ?? ""),
    example: item.examples?.[0] ? cleanMarkup(item.examples[0]) : undefined,
  })).filter((item) => item.definition));

  if (!meanings.length) return NextResponse.json({ error: "The entry has no usable definitions." }, { status: 404 });

  return NextResponse.json({
    word: matchedTitle,
    meanings: meanings.slice(0, 10),
    source: "Wiktionary · CC BY-SA 4.0",
    sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(matchedTitle)}`,
  }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
