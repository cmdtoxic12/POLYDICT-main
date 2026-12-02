import type { LanguageCode } from "@/lib/types";

export const maxDuration = 30;

const languageNames: Record<LanguageCode, string> = {
  en: "English",
  fr: "French",
  es: "Spanish",
  tw: "Twi",
  ee: "Ewe",
};

interface InteractionResponse {
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Gemini is not configured on the server.", code: "not_configured" },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request must contain valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const { word, definition, sourceLang } = body as Record<string, unknown>;
  const supportedLanguages = Object.keys(languageNames) as LanguageCode[];
  if (
    typeof word !== "string" || word.trim().length === 0 || word.length > 100 ||
    typeof definition !== "string" || definition.length > 2000 ||
    typeof sourceLang !== "string" || !supportedLanguages.includes(sourceLang as LanguageCode)
  ) {
    return Response.json({ error: "Invalid word, definition, or language." }, { status: 400 });
  }

  const prompt = `You are a careful multilingual lexicographer and language teacher. The learner can search English, French, Spanish, Twi, or Ewe. Explain the searched word in its ORIGINAL source language and then provide a clear English explanation. Give accurate detail without inventing unsupported facts. If dictionary evidence says no verified entry is available, explicitly label your explanation as an AI-assisted interpretation, state uncertainty, and do not claim it is dictionary-verified. For Twi and Ewe, preserve all diacritics and special characters; never invent a translation, dialect, etymology, or cultural context. If you cannot confidently interpret the word, say so and ask for a sentence or regional context.

Word: ${JSON.stringify(word.trim())}
Source language: ${languageNames[sourceLang as LanguageCode]}
Dictionary evidence (may be unavailable or unverified): ${JSON.stringify(definition.trim().slice(0, 2000))}

Return these sections using exactly these labels:
Simple meaning: explain it in plain language in 1-2 sentences.
Detailed meaning: explain the main sense in the source language and provide an English explanation in 3-5 sentences. Clearly label uncertainty. Mention alternate or figurative usage only when relevant.
Usage notes: give one practical grammar, register, or usage tip.
Examples:
- Give three natural example sentences in the source language when confident; otherwise say examples require confirmation from a fluent speaker.
Related words: list up to three useful synonyms or related words, or write None.`;

  const attempts = [
    { model: "gemini-3.8-flash" },
    { model: "gemini-3.5-flash-lite" },
  ];

  for (const [index, attempt] of attempts.entries()) {
    const { model } = attempt;
    let response: Response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({ model, input: prompt, store: false }),
        signal: AbortSignal.timeout(12_000),
      });
    } catch (error) {
      console.error(`Gemini request failed for ${model} on attempt ${index + 1}`, error);
      if (index < attempts.length - 1) continue;
      return Response.json(
        { error: "Gemini is temporarily unavailable.", code: "network_error" },
        { status: 502 }
      );
    }

    if (!response.ok) {
      const providerError = (await response.text()).slice(0, 1500);
      console.error(`Gemini request failed for ${model} on attempt ${index + 1}`, response.status, providerError);
      if ((response.status === 429 || response.status === 503) && index < attempts.length - 1) continue;
      return Response.json(
        {
          error: "Gemini could not generate an explanation.",
          code: "provider_error",
          providerStatus: response.status,
        },
        { status: 502 }
      );
    }

    let interaction: InteractionResponse;
    try { interaction = await response.json() as InteractionResponse; }
    catch { return Response.json({ error: "Gemini returned an unreadable explanation.", code: "provider_error" }, { status: 502 }); }
    const text = interaction.steps
      ?.filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("\n")
      .trim();

    if (!text) {
      return Response.json({ error: "Gemini returned an empty explanation.", code: "provider_error" }, { status: 502 });
    }

    return Response.json({ text, model });
  }

  return Response.json(
    { error: "Gemini is temporarily unavailable.", code: "provider_error", providerStatus: 503 },
    { status: 502 }
  );
}
