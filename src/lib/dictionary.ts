import type { DictionaryResult, LanguageCode, Definition } from "./types";
import { lookupLocal } from "./local-dictionary";

interface DictionaryApiDefinition { definition: string; example?: string; synonyms?: string[] }
interface DictionaryApiMeaning { partOfSpeech?: string; definitions?: DictionaryApiDefinition[]; synonyms?: string[] }
interface DictionaryApiPhonetic { text?: string; audio?: string }
interface DictionaryApiEntry { word: string; phonetic?: string; phonetics?: DictionaryApiPhonetic[]; meanings?: DictionaryApiMeaning[]; license?: { name?: string; url?: string } }

interface WiktApiSense { glosses?: string[]; examples?: Array<{ text?: string }> }
interface WiktApiSound { ipa?: string; audio?: string }
interface WiktApiEntry { word?: string; lang_code?: string; pos?: string; senses?: WiktApiSense[]; sounds?: WiktApiSound[] }
interface WiktApiResponse { word?: string; entries?: WiktApiEntry[] }

const apiLanguage: Partial<Record<LanguageCode, "en" | "fr" | "es">> = { en: "en", fr: "fr", es: "es" };
const languageLabels: Record<LanguageCode, string> = { en: "English", fr: "French", es: "Spanish", tw: "Twi", ee: "Ewe" };

/** First provider: Free Dictionary API. Strongest coverage is English; other languages vary. */
async function fetchFreeDictionary(word: string, language: "en" | "fr" | "es"): Promise<DictionaryResult | null> {
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/${language}/${encodeURIComponent(word)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.length) return null;
    const entry = data[0] as DictionaryApiEntry;
    const meanings: Definition[] = [];
    for (const meaning of entry.meanings ?? []) {
      for (const definition of meaning.definitions ?? []) {
        if (!definition.definition) continue;
        meanings.push({
          partOfSpeech: meaning.partOfSpeech || "unknown",
          definition: definition.definition,
          example: definition.example,
          synonyms: (definition.synonyms ?? meaning.synonyms ?? []).slice(0, 5),
        });
      }
    }
    if (!meanings.length) return null;
    return {
      word: entry.word || word,
      phonetic: entry.phonetic || entry.phonetics?.find((item) => item.text)?.text,
      audio: entry.phonetics?.find((item) => item.audio)?.audio,
      meanings: meanings.slice(0, 8),
      source: `Free Dictionary API · Wiktionary data (${entry.license?.name || "CC BY-SA"})`,
    };
  } catch { return null; }
}

/** Second provider: WiktApi, a structured multilingual Wiktionary data API. */
async function fetchWiktApi(word: string, language: LanguageCode): Promise<DictionaryResult | null> {
  try {
    // The English Wiktionary edition provides English glosses for words in many languages.
    const url = `https://api.wiktapi.dev/v1/en/word/${encodeURIComponent(word)}?lang=${encodeURIComponent(language)}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as WiktApiResponse;
    const entries = (data.entries ?? []).filter((entry) => !entry.lang_code || entry.lang_code === language);
    const meanings: Definition[] = [];
    for (const entry of entries) {
      for (const sense of entry.senses ?? []) {
        for (const gloss of sense.glosses ?? []) {
          const cleanGloss = gloss.replace(/\s+/g, " ").trim();
          if (!cleanGloss) continue;
          meanings.push({
            partOfSpeech: entry.pos || "unknown",
            definition: cleanGloss,
            example: sense.examples?.find((example) => example.text)?.text,
          });
        }
      }
    }
    if (!meanings.length) return null;
    const sound = entries.flatMap((entry) => entry.sounds ?? []).find((item) => item.ipa || item.audio);
    return {
      word: data.word || word,
      phonetic: sound?.ipa,
      audio: sound?.audio,
      meanings: meanings.slice(0, 10),
      source: "WiktApi · Wiktionary (CC BY-SA 4.0)",
    };
  } catch { return null; }
}

async function translateText(text: string, from: LanguageCode, to: LanguageCode): Promise<string | null> {
  if (from === to) return text;
  // MyMemory does not provide reliable Twi/Ewe language codes. Do not silently
  // relabel those words as English; curated entries handle known local words.
  if (from === "tw" || from === "ee" || to === "tw" || to === "ee") return null;
  try {
    const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) return null;
    const data = await response.json();
    return data.responseStatus === 200 ? (data.responseData?.translatedText || null) : null;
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

  // Try independent dictionary providers in order. A timeout or missing entry
  // from one provider must not prevent the next provider from being queried.
  const dictionaryLanguage = apiLanguage[sourceLang];
  const providers: Array<() => Promise<DictionaryResult | null>> = [];
  if (dictionaryLanguage) providers.push(() => fetchFreeDictionary(cleanWord, dictionaryLanguage));
  providers.push(() => fetchWiktApi(cleanWord, sourceLang));

  let result: DictionaryResult | null = null;
  for (const provider of providers) {
    result = await provider();
    if (result) break;
  }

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
