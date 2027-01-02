"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { scopeLabel, useAppState } from "@/lib/state";
import CountrySearch from "./CountrySearch";
import { LangSwitch, useLang } from "@/lib/i18n";
import Translate from "./Translate";

type L = { href: string; label: string; fr: string };
/** Five groups. Pages that were top-level before are kept, one click down, under the group they belong to. */
const LINKS: (L & { sub?: L[] })[] = [
  { href: "/off-track", label: "Off track", fr: "Hors trajectoire" },
  { href: "/atlas", label: "Atlas", fr: "Atlas", sub: [
    { href: "/atlas", label: "Atlas: the globe, 30 layers", fr: "Atlas : le globe, 30 couches" },
    { href: "/country", label: "Countries & regions, the global picture", fr: "Pays et régions, vue mondiale" },
  ] },
  { href: "/at-home", label: "At home", fr: "À la maison", sub: [
    { href: "/at-home", label: "What a household can do", fr: "Ce qu’un foyer peut faire" },
    { href: "/breathing", label: "What’s in the smoke", fr: "Dans la fumée" },
  ] },
  { href: "/allocate", label: "Allocate", fr: "Allocation", sub: [
    { href: "/allocate", label: "Allocation engine", fr: "Moteur d’allocation" },
    { href: "/equity", label: "Who gets overlooked (equity)", fr: "Qui est oublié (équité)" },
    { href: "/scenarios", label: "Compare scenarios", fr: "Comparer des scénarios" },
  ] },
  { href: "/evidence", label: "Evidence", fr: "Méthodes" },
];

export default function TopNav() {
  const path = usePathname();
  const { lang } = useLang();
  const app = useAppState();
  // Persisted state can arrive before this Suspense boundary hydrates; render the
  // server defaults until mounted so the hydrated markup matches.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount flag
  useEffect(() => setMounted(true), []);
  const year = mounted ? app.year : 2024;
  const scope = mounted ? app.scope : { type: "all" as const, values: [] };
  const focus = mounted ? app.focus : null;
  const [fresh, setFresh] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as HTMLElement).closest("[data-navgroup]")) setOpen(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  useEffect(() => {
    api.meta().then((m) => {
      const d = m.vintage?.who_published;
      setFresh(d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : null);
    }, () => setFresh(null));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu on navigation
  useEffect(() => { setMenu(false); setOpen(null); }, [path]);
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const groupActive = (l: L & { sub?: L[] }) => isActive(l.href) || !!l.sub?.some((x) => isActive(x.href));
  const hrefOf = (l: L) => (l.href === "/country" && focus ? `/country/${focus}` : l.href);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const home = path === "/" && !scrolled;

  return (
    <header className={`fixed inset-x-0 top-0 z-40 ${home ? "" : "bg-bg/80 backdrop-blur-md rule-b"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-raise focus:px-3 focus:py-2">
        Skip to content
      </a>
      <nav aria-label="Primary" className="mx-auto flex h-14 max-w-[1600px] items-center gap-7 px-4 sm:px-6">
        <Link href="/" className="notranslate group flex shrink-0 items-center gap-2.5" aria-label="Hearth — home" translate="no">
          <svg aria-hidden="true" viewBox="0 0 28 28" className="h-7 w-7">
            <circle cx="14" cy="14" r="13" fill="none" stroke="var(--hair)" strokeWidth="1" />
            <path d="M9 20c0-3 3-3.6 3-6.4S10 10 11.5 7" fill="none" stroke="var(--ember)" strokeWidth="1.8" strokeLinecap="round" className="transition-transform duration-500 group-hover:-translate-y-0.5" />
            <path d="M15.5 21c0-2.6 2.6-3.2 2.6-5.6s-1.6-3.2-.6-5.4" fill="none" stroke="var(--ember-hi)" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" className="transition-transform duration-700 group-hover:-translate-y-0.5" />
          </svg>
          <span className="font-display text-[20px] font-medium lowercase leading-none tracking-tight text-ink">
            hearth
          </span>
          <span className="hidden border-l border-hair pl-2.5 text-[11px] leading-tight text-ink-3 2xl:block">household air<br />pollution atlas</span>
        </Link>
        <ul className="hidden items-center gap-5 text-[13px] lg:flex">
          {LINKS.map((l) => (
            <li key={l.href} className="relative" data-navgroup>
              {l.sub ? (
                <button type="button" aria-expanded={open === l.href} aria-haspopup="true" onClick={() => setOpen(open === l.href ? null : l.href)}
                  className={`flex items-center gap-1 transition-colors ${groupActive(l) ? "text-ember-hi" : "text-ink-2 hover:text-ink"}`}>
                  {lang === "fr" ? l.fr : l.label}
                  <svg aria-hidden viewBox="0 0 10 6" className={`h-2 w-2.5 transition-transform ${open === l.href ? "rotate-180" : ""}`}><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                </button>
              ) : (
                <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
                  className={`transition-colors ${groupActive(l) ? "text-ember-hi" : "text-ink-2 hover:text-ink"}`}>
                  {lang === "fr" ? l.fr : l.label}
                </Link>
              )}
              {l.sub && open === l.href && (
                <ul className="absolute left-0 top-full z-50 min-w-[17rem] pt-3">
                  <li className="rounded-md bg-raise p-2 ring-1 ring-[var(--hair)]">
                    <ul>
                      {l.sub.map((x) => (
                        <li key={x.href}>
                          <Link href={hrefOf(x)} aria-current={isActive(x.href) ? "page" : undefined}
                            className={`block rounded px-3 py-1.5 ${isActive(x.href) ? "text-ember-hi" : "text-ink-2 hover:bg-[var(--hair-2)] hover:text-ink"}`}>
                            {lang === "fr" ? x.fr : x.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                </ul>
              )}
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-5">
          {!home && (
            <div className="hidden w-56 md:block">
              <CountrySearch size="sm" />
            </div>
          )}
          <div className="hidden text-right text-[11px] leading-tight text-ink-3 xl:block" title="Selected year and scope are shared across pages">
            <div className="tnum">{year} data · {scopeLabel(scope)}</div>
            <div>{fresh ? <>WHO, published {fresh}</> : "\u00a0"}</div>
          </div>
          <Link href="/evidence#methodology" className="hidden text-[12px] text-ink-2 underline decoration-hair underline-offset-4 hover:text-ink sm:inline">
            {lang === "fr" ? "Méthodologie" : "Methodology"}
          </Link>
          <LangSwitch />
          <Translate />
          <button
            className="text-ink-2 lg:hidden"
            aria-expanded={menu}
            aria-controls="mobile-menu"
            onClick={() => setMenu((m) => !m)}
          >
            <span className="sr-only">Menu</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5">
              {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </nav>
      {menu && (
        <div id="mobile-menu" className="bg-bg/95 px-4 pb-6 backdrop-blur lg:hidden">
          <div className="mb-4"><CountrySearch size="md" /></div>
          <ul className="space-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={`block py-2 font-display text-xl lowercase ${isActive(l.href) ? "text-ember-hi" : "text-ink"}`}>
                  {lang === "fr" ? l.fr : l.label}
                </Link>
                {l.sub && (
                  <ul className="mb-2 ml-4 space-y-0.5">
                    {l.sub.filter((x) => x.href !== l.href).map((x) => (
                      <li key={x.href}><Link href={hrefOf(x)} className={`block py-1 text-[15px] ${isActive(x.href) ? "text-ember-hi" : "text-ink-2"}`}>{lang === "fr" ? x.fr : x.label}</Link></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-3">{year} data · {scopeLabel(scope)}{fresh ? ` · WHO, published ${fresh}` : ""}</p>
        </div>
      )}
    </header>
  );
}
