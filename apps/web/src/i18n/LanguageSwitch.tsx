/**
 * The language switch (ADR 0030): EN | ES on the welcome, a small menu in the toolbar's tools.
 * Choosing a language saves it and reloads the page (language.ts `switchLanguage`).
 */

import "./language.css";
import type { ReactNode } from "react";
import { MenuButton, MenuItem } from "../ui/Menu.tsx";
import { TEXT_LANG } from "./index.ts";
import { LANGUAGE_NAMES, LANGUAGES, switchLanguage } from "./language.ts";
import { xt } from "./strings.ts";

export function LanguageSwitch(props: { className?: string }): ReactNode {
  return (
    <div
      className={`lang-switch${props.className ? ` ${props.className}` : ""}`}
      role="radiogroup"
      aria-label={xt.language}
    >
      {LANGUAGES.map((lang) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled radio button, as the theme switch
        <button
          key={lang}
          type="button"
          role="radio"
          // `lang`: a screen reader says "Español" with a Spanish voice, "English" with an English one.
          lang={lang}
          aria-checked={lang === TEXT_LANG}
          // The name holds the visible letters as a word (WCAG 2.5.3, label in name): "ES, Español".
          aria-label={`${lang.toUpperCase()}, ${LANGUAGE_NAMES[lang]}`}
          title={xt.languageTitle(LANGUAGE_NAMES[lang])}
          className={lang === TEXT_LANG ? "on" : ""}
          onClick={() => {
            if (lang !== TEXT_LANG) switchLanguage(lang);
          }}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/**
 * The toolbar's form of the switch: one small button with the current language's letters,
 * opening a menu of the languages (the toolbar has little room, and a third language adds one
 * line to the menu, not one button to the toolbar).
 */
export function LanguageMenu(): ReactNode {
  const code = TEXT_LANG.toUpperCase();
  return (
    <MenuButton
      label={code}
      className="tool icon lang-button"
      // The name holds the visible letters as a word (WCAG 2.5.3): "Idioma: ES, Español".
      ariaLabel={`${xt.language}: ${code}, ${LANGUAGE_NAMES[TEXT_LANG]}`}
      title={xt.language}
      align="end"
      panelClassName="lang-menu"
    >
      {(close) =>
        LANGUAGES.map((lang) => (
          <MenuItem
            key={lang}
            title={xt.languageTitle(LANGUAGE_NAMES[lang])}
            onSelect={() => {
              close();
              if (lang !== TEXT_LANG) switchLanguage(lang);
            }}
          >
            <span className="lang-check" aria-hidden="true">
              {lang === TEXT_LANG ? "✓" : ""}
            </span>
            <span lang={lang}>{LANGUAGE_NAMES[lang]}</span>
          </MenuItem>
        ))
      }
    </MenuButton>
  );
}
