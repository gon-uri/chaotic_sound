/**
 * Which language the app speaks (ADR 0030). Pure rules first, then the small parts that read
 * the browser. The order of preference:
 * 1. the address flag `?lang=es` or `?lang=en` (for tests and for links to a class);
 * 2. the choice saved in this browser by the language switch;
 * 3. the browser's own languages (`navigator.languages`): Spanish if the first one we know
 *    is Spanish;
 * 4. English.
 */

/** Every language the app has, English first (the source of every text). */
export const LANGUAGES = ["en", "es"] as const;
/** The union type "en" | "es", derived from the list (as in theme.ts). */
export type Lang = (typeof LANGUAGES)[number];

/** Each language's name in its own language, for the switch's tooltip. */
export const LANGUAGE_NAMES: Readonly<Record<Lang, string>> = { en: "English", es: "Español" };

const STORAGE_KEY = "chaotic-sound:lang";

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGUAGES as readonly string[]).includes(v);
}

/** "es-AR" → "es", "EN" → "en", "fr" → null (a language the app does not have). */
export function baseLanguage(tag: string): Lang | null {
  const base = tag.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isLang(base) ? base : null;
}

/**
 * The rule, as a pure function (tested in test/i18n.test.ts): the flag, else the saved
 * choice, else the first browser language the app has, else English.
 */
export function chooseLanguage(
  flag: string | null,
  saved: string | null,
  browser: readonly string[],
): Lang {
  if (flag !== null && isLang(flag)) return flag;
  if (saved !== null && isLang(saved)) return saved;
  for (const tag of browser) {
    const lang = baseLanguage(tag);
    if (lang !== null) return lang;
  }
  return "en";
}

/** The `lang` flag of the page address, if any. */
function addressFlag(): string | null {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("lang");
  } catch {
    return null;
  }
}

function savedLanguage(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null; // storage can be unavailable (private mode)
  }
}

/**
 * The language of this page. Outside a browser page (the tests run in Node, which also has
 * a `navigator`) it is always English, so the tests never depend on the machine's locale.
 */
export function detectLanguage(): Lang {
  if (typeof document === "undefined") return "en";
  const nav = globalThis.navigator;
  const browser = nav?.languages?.length ? nav.languages : [nav?.language ?? ""];
  return chooseLanguage(addressFlag(), savedLanguage(), browser);
}

/**
 * Switch the language: save the choice and reload the page. The texts are module constants,
 * built once when the app starts (see i18n/index.ts), so a reload is the simple, honest way
 * to change them all. The `lang` flag is removed from the address first, or it would win
 * over the choice just saved. The patch survives: the editor saves it as you work.
 */
export function switchLanguage(lang: Lang): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, lang);
  } catch {
    // without storage the flag below still switches this page
  }
  const url = new URL(globalThis.location.href);
  url.searchParams.delete("lang");
  // Without storage (private mode), carry the choice in the address instead.
  if (savedLanguage() !== lang) url.searchParams.set("lang", lang);
  globalThis.location.replace(url.toString());
}
