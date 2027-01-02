"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Language dropdown in the top bar: machine translation by Google Translate's website widget.
 *
 * - Nothing is sent to Google until a reader picks a language other than English: the script loads
 *   only then, and the choice is kept in Google's own `googtrans` cookie so it survives page changes.
 * - Translations are machine-made and unreviewed, so a notice stays on screen while one is active,
 *   with a one-click way back to English.
 * - Order: English, then the official languages the site's own ranking covers (/api/languages: French,
 *   Arabic, Portuguese, Spanish), then the main languages of the largest countries outside them
 *   (China, Bangladesh, Ethiopia, India, Pakistan, East Africa, Nigeria, Indonesia, Myanmar,
 *   Afghanistan). Names are written in their own language. See docs/DECISIONS.md, item 70.
 */
const LANGS: { code: string; name: string; en: string }[] = [
  { code: "en", name: "English", en: "English" },
  { code: "fr", name: "Français", en: "French" },
  { code: "ar", name: "العربية", en: "Arabic" },
  { code: "pt", name: "Português", en: "Portuguese" },
  { code: "es", name: "Español", en: "Spanish" },
  { code: "zh-CN", name: "中文", en: "Chinese" },
  { code: "bn", name: "বাংলা", en: "Bengali" },
  { code: "am", name: "አማርኛ", en: "Amharic" },
  { code: "hi", name: "हिन्दी", en: "Hindi" },
  { code: "ur", name: "اردو", en: "Urdu" },
  { code: "sw", name: "Kiswahili", en: "Swahili" },
  { code: "ha", name: "Hausa", en: "Hausa" },
  { code: "id", name: "Bahasa Indonesia", en: "Indonesian" },
  { code: "my", name: "မြန်မာ", en: "Burmese" },
  { code: "ps", name: "پښتو", en: "Pashto" },
];

const COOKIE = "googtrans";

function readChoice(): string {
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([^;]+)/);
  const code = m ? decodeURIComponent(m[1]) : "en";
  return LANGS.some((l) => l.code === code) ? code : "en";
}

function writeChoice(code: string) {
  const host = location.hostname;
  const domains = ["", `; domain=${host}`, `; domain=.${host}`];
  if (code === "en") {
    domains.forEach((d) => { document.cookie = `${COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${d}`; });
  } else {
    document.cookie = `${COOKIE}=/en/${code}; path=/; max-age=31536000`;
  }
}

/**
 * Google rewrites text nodes in place; when React later removes or moves one of them it throws and
 * the page goes blank. This well-known guard lets those calls pass quietly. It is installed only
 * while a translation is active.
 */
function guardDomForTranslation() {
  const w = window as unknown as { __aaGuard?: boolean };
  if (w.__aaGuard) return;
  w.__aaGuard = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return node;
    return insert.call(this, node, ref) as T;
  };
}

function loadGoogle() {
  if (document.getElementById("gt-script")) return;
  const w = window as unknown as { googleTranslateElementInit?: () => void; google?: { translate: { TranslateElement: new (o: object, id: string) => unknown } } };
  w.googleTranslateElementInit = () => {
    if (!w.google) return;
    new w.google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: LANGS.map((l) => l.code).join(","), autoDisplay: false }, "gt-el");
  };
  const s = document.createElement("script");
  s.id = "gt-script";
  s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  s.async = true;
  document.body.appendChild(s);
}

export default function Translate({ className = "" }: { className?: string }) {
  const [lang, setLang] = useState("en");

  useEffect(() => {
    const code = readChoice();
    if (code !== "en") {
      guardDomForTranslation();
      loadGoogle();
      // reading a cookie is an external store: sync once on mount
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLang(code);
    }
  }, []);

  const choose = (code: string) => {
    if (code === lang) return;
    writeChoice(code);
    location.reload();
  };

  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];
  return (
    <>
      <label className={`notranslate relative inline-flex items-center gap-1.5 text-[12px] text-ink-2 ${className}`} translate="no">
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        <span className="sr-only">Language</span>
        <select value={lang} onChange={(e) => choose(e.target.value)} aria-label="Language (machine translation)"
          className="max-w-[7.5rem] cursor-pointer appearance-none bg-transparent pr-4 text-ink-2 outline-none hover:text-ink focus-visible:ring-1 focus-visible:ring-[var(--ember)]">
          {LANGS.map((l) => <option key={l.code} value={l.code} className="bg-[#1b1512] text-ink">{l.name}{l.code !== "en" ? ` · ${l.en}` : ""}</option>)}
        </select>
        <svg aria-hidden viewBox="0 0 10 6" className="pointer-events-none absolute right-0 h-1.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M1 1l4 4 4-4" /></svg>
      </label>
      {lang !== "en" && createPortal(
        <div className="notranslate fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#1b1512]/95 px-4 py-2 text-[12px] text-ink-2 shadow-lg ring-1 ring-[var(--hair)]" translate="no" role="status">
          <span>{current.name}: machine translation by Google, not reviewed. Check any figure against the English page.</span>
          <button type="button" className="text-ink underline underline-offset-4 hover:text-ember-hi" onClick={() => choose("en")}>English</button>
        </div>,
        document.body,
      )}
      <div id="gt-el" className="hidden" aria-hidden />
    </>
  );
}
