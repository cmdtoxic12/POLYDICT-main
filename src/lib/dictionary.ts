import type { DictionaryResult, LanguageCode, Definition } from "./types";
import { lookupLocal } from "./local-dictionary";

const languageLabels: Record<LanguageCode, string> = { en: "English", fr: "French", es: "Spanish", tw: "Twi", ee: "Ewe" };

/** Dictionary requests are routed through our Next.js API to avoid browser CORS failures. */
async function fetchDictionary(word: string, language: LanguageCode): Promise<DictionaryResult | null> {
  try {
    const params = new URLSearchParams({ word, language });
    const response = await fetch(`/api/dictionary?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const data = await response.json() as {
      word?: string;
      meanings?: Definition[];
      source?: string;
    };
    if (!Array.isArray(data.meanings) || !data.meanings.length) return null;
    return {
      word: data.word || word,
      meanings: data.meanings,
      source: data.source || "Wiktionary · CC BY-SA 4.0",
    };
  } catch {
    return null;
  }
}

async function translateText(text: string, from: LanguageCode, to: LanguageCode): Promise<string | null> {
  if (from === to) return text;
  // MyMemory does not provide reliable Twi/Ewe language codes. Do not silently
  // relabel those words as English; curated entries handle known local words.
  if (from === "tw" || from === "ee" || to === "tw" || to === "ee") return null;
  try {
    const params = new URLSearchParams({ word: text, language: from, target: to });
    const response = await fetch(`/api/dictionary?${params.toString()}`, {
      signal: AbortSignal.timeout(9000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const data = await response.json() as { translation?: string | null };
    return data.translation || null;
  } catch { return null; }
}

function findLocalInLanguage(word: string, sourceLang: LanguageCode) {
  const clean = word.trim().toLocaleLowerCase();
  const local = lookupLocal(clean);
  if (local) {
    const translatedHeadword = local.translations[sourceLang];
    // If a translation alias was searched, return the actual queried spelling.
    return { ...local, word, matchedAsTranslation: local.word.toLocaleLowerCase() !== clean && Boolean(translatedHeadword) };
  }
  return null;
}

export async function lookupWord(word: string, sourceLang: LanguageCode, targetLangs: LanguageCode[]): Promise<DictionaryResult | null> {
  const cleanWord = word.trim().replace(/\s+/g, " ");
  if (!cleanWord) return null;

  const local = findLocalInLanguage(cleanWord, sourceLang);
  if (local) {
    const translations: Partial<Record<LanguageCode, string>> = { ...local.translations };
    // Preserve the searched language as the source headword.
    if (sourceLang !== "en") translations[sourceLang] = cleanWord;
    for (const lang of targetLangs) {
      if (lang !== sourceLang && !translations[lang] && sourceLang === "en") {
        const translated = await translateText(cleanWord, sourceLang, lang);
        if (translated) translations[lang] = translated;
      }
    }
    return { word: cleanWord, phonetic: local.phonetic, meanings: local.meanings, translations: translations as Record<LanguageCode, string>, source: "PolyDict curated dictionary" };
  }

  // One same-origin backend endpoint handles Wiktionary lookup. This avoids
  // browser CORS failures and selects definitions from the requested language.
  const result = await fetchDictionary(cleanWord, sourceLang);

  if (result) {
    const translations: Partial<Record<LanguageCode, string>> = {};
    for (const lang of targetLangs) {
      if (lang === sourceLang) continue;
      const translated = await translateText(cleanWord, sourceLang, lang);
      if (translated) translations[lang] = translated;
    }
    result.translations = translations as Record<LanguageCode, string>;
    return result;
  }

  // For Twi/Ewe (and words missing from public dictionaries), return an
  // explicitly unverified entry so the AI tutor can explain cautiously.
  // This fixes the previous behaviour where non-English searches were rejected.
  const translations: Partial<Record<LanguageCode, string>> = {};
  if (sourceLang !== "en") translations.en = "Awaiting verified translation";
  return {
    word: cleanWord,
    meanings: [{ partOfSpeech: "unverified", definition: `No verified ${languageLabels[sourceLang]} dictionary definition is available for “${cleanWord}”. Ask PolyDict AI for a cautious explanation, or submit a correction if you know the meaning.` }],
    translations: translations as Record<LanguageCode, string>,
    source: "AI-assisted lookup · no verified dictionary entry",
  };
}

export function speakWord(text: string, lang: LanguageCode = "en", rate = 0.9) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const langMap: Record<LanguageCode, string> = { en: "en-US", fr: "fr-FR", es: "es-ES", tw: "en-GH", ee: "en-GH" };
  utterance.lang = langMap[lang] || "en-US";
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}
