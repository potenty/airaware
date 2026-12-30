"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { scopeLabel, useAppState } from "@/lib/state";
import CountrySearch from "./CountrySearch";
import { LangSwitch, useLang } from "@/lib/i18n";

const LINKS = [
  { href: "/", label: "Global", fr: "Monde" },
  { href: "/off-track", label: "Off track", fr: "Hors trajectoire" },
  { href: "/atlas", label: "Atlas", fr: "Atlas" },
  { href: "/country", label: "Regions", fr: "Pays" },
  { href: "/breathing", label: "Breathing", fr: "Fumées" },
  { href: "/equity", label: "Equity", fr: "Équité" },
  { href: "/allocate", label: "Allocate", fr: "Allocation" },
  { href: "/scenarios", label: "Scenarios", fr: "Scénarios" },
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
  useEffect(() => {
    api.meta().then((m) => setFresh(m.retrieved_latest.slice(0, 10)), () => setFresh(null));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu on navigation
  useEffect(() => setMenu(false), [path]);
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const home = path === "/";

  return (
    <header className={`fixed inset-x-0 top-0 z-40 ${home ? "" : "bg-bg/80 backdrop-blur-md rule-b"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-raise focus:px-3 focus:py-2">
        Skip to content
      </a>
      <nav aria-label="Primary" className="mx-auto flex h-14 max-w-[1600px] items-center gap-7 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="AirAware — home">
          <svg aria-hidden="true" viewBox="0 0 28 28" className="h-7 w-7">
            <circle cx="14" cy="14" r="13" fill="none" stroke="var(--hair)" strokeWidth="1" />
            <path d="M9 20c0-3 3-3.6 3-6.4S10 10 11.5 7" fill="none" stroke="var(--ember)" strokeWidth="1.8" strokeLinecap="round" className="transition-transform duration-500 group-hover:-translate-y-0.5" />
            <path d="M15.5 21c0-2.6 2.6-3.2 2.6-5.6s-1.6-3.2-.6-5.4" fill="none" stroke="var(--ember-hi)" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" className="transition-transform duration-700 group-hover:-translate-y-0.5" />
          </svg>
          <span className="font-display text-[20px] font-medium lowercase leading-none tracking-tight text-ink">
            air<span className="text-ember">·</span>aware
          </span>
          <span className="hidden border-l border-hair pl-2.5 text-[11px] leading-tight text-ink-3 2xl:block">household air<br />pollution atlas</span>
        </Link>
        <ul className="hidden items-center gap-5 text-[13px] lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href === "/country" && focus ? `/country/${focus}` : l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`transition-colors ${isActive(l.href) ? "text-ember-hi" : "text-ink-2 hover:text-ink"}`}
              >
                {lang === "fr" ? l.fr : l.label}
              </Link>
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
            <div className="tnum">{year} · {scopeLabel(scope)}</div>
            <div>{fresh ? <>Data retrieved {fresh}</> : "\u00a0"}</div>
          </div>
          <Link href="/evidence#methodology" className="hidden text-[12px] text-ink-2 underline decoration-hair underline-offset-4 hover:text-ink sm:inline">
            {lang === "fr" ? "Méthodologie" : "Methodology"}
          </Link>
          <LangSwitch />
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
                <Link href={l.href === "/country" && focus ? `/country/${focus}` : l.href} className={`block py-2 font-display text-xl lowercase ${isActive(l.href) ? "text-ember-hi" : "text-ink"}`}>
                  {lang === "fr" ? l.fr : l.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-3">{year} · {scopeLabel(scope)}{fresh ? ` · data retrieved ${fresh}` : ""}</p>
        </div>
      )}
    </header>
  );
}
