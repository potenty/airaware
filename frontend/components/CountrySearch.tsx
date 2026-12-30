"use client";

import { useLang } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { CountryRef } from "@/lib/types";

function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Accessible typeahead (WAI-ARIA combobox). Enter / click goes to the country's page. */
export default function CountrySearch({
  size = "md",
  placeholder,
  onPick,
  autoFocus,
  label,
}: {
  size?: "hero" | "md" | "sm";
  placeholder?: string;
  onPick?: (c: CountryRef) => void;
  autoFocus?: boolean;
  label?: string;
}) {
  const router = useRouter();
  const fr = useLang().lang === "fr";
  placeholder ??= fr ? "Rechercher un pays" : "Search a country";
  label ??= placeholder;
  const [all, setAll] = useState<CountryRef[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.countries().then(setAll, (e: Error) => setErr(e.message));
  }, []);

  const results = useMemo(() => {
    if (!all || !q.trim()) return [];
    const n = norm(q.trim());
    const scored = all
      .map((c) => {
        const nm = norm(c.name);
        const s = nm.startsWith(n) ? 0 : nm.split(/[\s-]/).some((w) => w.startsWith(n)) ? 1 : nm.includes(n) ? 2 : c.iso3.toLowerCase() === n ? 0 : 9;
        return { c, s };
      })
      .filter((x) => x.s < 9)
      .sort((a, b) => a.s - b.s || a.c.name.localeCompare(b.c.name));
    return scored.slice(0, 8).map((x) => x.c);
  }, [all, q]);

  const pick = (c: CountryRef) => {
    setOpen(false);
    setQ("");
    if (onPick) onPick(c);
    else router.push(`/country/${c.iso3}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      if (results[active]) {
        e.preventDefault();
        pick(results[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const big = size === "hero";
  return (
    <div className="relative w-full">
      <label htmlFor={`${id}-in`} className="sr-only">{label}</label>
      <div className={`flex items-center gap-3 ${big ? "border-b-2 border-ember/70 pb-2 focus-within:border-ember-hi" : "border-b border-hair focus-within:border-ember"}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className={big ? "h-7 w-7 shrink-0 text-ember" : "h-4 w-4 shrink-0 text-ink-3"} fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          id={`${id}-in`}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${id}-opt-${results[active].iso3}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          value={q}
          placeholder={placeholder}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
          className={`w-full bg-transparent text-ink placeholder:text-ink-3 outline-none ${big ? "font-display py-2 text-2xl sm:text-4xl" : size === "sm" ? "py-1 text-sm" : "py-2 text-base"}`}
        />
      </div>
      {err && <p className="mt-2 text-sm text-severe" role="alert">Search unavailable: {err}</p>}
      {open && results.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className={`absolute left-0 right-0 z-50 mt-2 overflow-hidden bg-raise/95 backdrop-blur ${big ? "text-lg" : "text-sm"}`}
          style={{ boxShadow: "0 0 0 1px var(--hair)" }}
        >
          {results.map((c, i) => (
            <li
              key={c.iso3}
              id={`${id}-opt-${c.iso3}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-4 px-4 py-2.5 ${i === active ? "bg-ember/15 text-ink" : "text-ink-2"}`}
            >
              <span>{c.name}</span>
              <span className="kicker shrink-0">{c.has_estimate ? c.who_region ?? c.iso3 : "no WHO estimate"}</span>
            </li>
          ))}
        </ul>
      )}
      {open && q.trim() && all && results.length === 0 && (
        <p className="absolute mt-2 text-sm text-ink-3" role="status">No country matches “{q}”.</p>
      )}
    </div>
  );
}
