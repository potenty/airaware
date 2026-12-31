"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Site language. English is the default; French is chosen by the visitor (never by IP address)
// and remembered on this device. Technical terms follow WHO/UN official French where it exists
// (SDG 7.1.2: "utilisant principalement des carburants et technologies propres"); where WHO
// publishes no French term ("uncertainty interval", "modelled estimate") the English term is
// kept and glossed. See docs/DECISIONS.md.

export type Lang = "en" | "fr";

/** French is built but held until a native speaker has reviewed it. Set to true to release it:
 *  the EN · FR switch appears and saved choices take effect. While false the site is English-only. */
export const FRENCH_ENABLED = false;
const KEY = "airaware:lang";
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangS] = useState<Lang>("en");
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the visitor's saved choice after mount
    if (FRENCH_ENABLED && (saved === "fr" || saved === "en")) setLangS(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangS(l);
    localStorage.setItem(KEY, l);
  }, []);
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

/** Current language. Renders English until the calling component has mounted, so server HTML (always
 *  English) and the first client render match even inside Suspense boundaries that hydrate late. */
export function useLang() {
  const c = useContext(Ctx);
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount flag
  useEffect(() => setMounted(true), []);
  return mounted && FRENCH_ENABLED ? c : { ...c, lang: "en" as Lang };
}

/** Pick the string for the current language. */
export function useT() {
  const { lang } = useLang();
  return <T,>(en: T, fr: T): T => (lang === "fr" ? fr : en);
}

/** People count in words, in the given language ("95 millions", "1,93 milliard"). */
export function peopleIn(x: number | null | undefined, lang: Lang): string {
  if (x == null || !Number.isFinite(x)) return "—";
  if (lang === "en") {
    if (x >= 1e9) return `${(x / 1e9).toFixed(2)} billion`;
    if (x >= 1e7) return `${Math.round(x / 1e6)} million`;
    if (x >= 1e6) return `${(x / 1e6).toFixed(1)} million`;
    return (Math.round(x / 1e4) * 1e4).toLocaleString("en"); // below a million: nearest 10,000, no false precision
  }
  const nf = (v: number, d: number) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  if (x >= 1e9) { const v = x / 1e9; return `${nf(v, 2)} ${v >= 2 ? "milliards" : "milliard"}`; }
  if (x >= 1e7) return `${nf(Math.round(x / 1e6), 0)} millions`;
  if (x >= 1e6) { const v = x / 1e6; return `${nf(v, 1)} ${v >= 2 ? "millions" : "million"}`; }
  return nf(Math.round(x / 1e4) * 1e4, 0);
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  if (!FRENCH_ENABLED) return null;
  const b = (l: Lang, label: string, name: string) => (
    <button type="button" lang={l} aria-pressed={lang === l} aria-label={name} onClick={() => setLang(l)}
      className={lang === l ? "text-ink" : "text-ink-3 hover:text-ink-2"}>{label}</button>
  );
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] tracking-wide ${className}`} role="group" aria-label="Language / Langue">
      {b("en", "EN", "English")}<span aria-hidden className="text-ink-3">·</span>{b("fr", "FR", "Français")}
    </span>
  );
}
