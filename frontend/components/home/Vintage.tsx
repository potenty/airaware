"use client";

import type { Vintage } from "@/lib/types";
import { useLang } from "@/lib/i18n";

const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Data vintage shown beside headline figures: latest WHO year, publication date, lag. */
export default function VintageNote({ v, year, className = "", short = false }: { v: Vintage | undefined; year?: number; className?: string; short?: boolean }) {
  const fr = useLang().lang === "fr";
  if (!v) return null;
  if (short && fr) {
    return (
      <p className={`text-[12px] text-ink-3 ${className}`}>
        Estimations de l&rsquo;OMS pour <span className="tnum text-ink-2">{v.latest_year}</span>{v.who_published && <>, publiées en <span className="tnum">{new Date(`${v.who_published}T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" })}</span></>} · les données sur l&rsquo;énergie domestique ont environ deux ans de décalage, car elles sont modélisées à partir d&rsquo;enquêtes nationales
      </p>
    );
  }
  if (short) {
    return (
      <p className={`text-[12px] text-ink-3 ${className}`}>
        WHO estimates for <span className="tnum text-ink-2">{v.latest_year}</span>{v.who_published && <>, published <span className="tnum">{fmt(v.who_published).replace(/^\d+ /, "")}</span></>} · household energy data lag about two years, because they are modelled from national surveys
      </p>
    );
  }
  return (
    <p className={`text-[12.5px] leading-relaxed text-ink-3 ${className}`}>
      <span className="text-ink-2">Latest WHO estimates: <span className="tnum text-ink">{v.latest_year}</span></span>
      {v.who_published && <> · published by WHO <span className="tnum">{fmt(v.who_published)}</span>{v.lag_months_after_year_end != null && <>, {v.lag_months_after_year_end} months after that year ended</>}</>}
      {year != null && year !== v.latest_year && <> · showing <span className="tnum">{year}</span></>}
      {" "}· counted by <a href="/evidence#scope" className="underline decoration-[var(--hair)] underline-offset-2 hover:text-ink">primary reliance</a>. {v.note}
    </p>
  );
}
