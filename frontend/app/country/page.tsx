"use client";

import Link from "next/link";
import { useMemo } from "react";
import CountrySearch from "@/components/CountrySearch";
import GlobalPicture from "@/components/global/GlobalPicture";
import { ErrorState, Loading, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useApi";

export default function CountryIndex() {
  const c = useAsync(() => api.countries(), []);
  const groups = useMemo(() => {
    const g: Record<string, { iso3: string; name: string; has: boolean }[]> = {};
    (c.data ?? []).forEach((x) => (g[x.who_region ?? "Not classified by WHO"] ??= []).push({ iso3: x.iso3, name: x.name, has: x.has_estimate }));
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
  }, [c.data]);
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Countries &amp; regions" title="choose a country">
        Each profile explains the country&rsquo;s clean-cooking context from the data: access and its trend, urban–rural differences, fuel mix, vulnerability,
        neighbours, priority under each strategy and every data limitation. Profiles are national — the underlying data have no subnational resolution.
      </PageHeader>
      <div className="flex flex-wrap items-center gap-6"><div className="w-full max-w-xl"><CountrySearch size="md" /></div><a href="#global" className="aa-btn">The global picture ↓</a></div>
      {c.loading && <Loading />}
      {c.error && <ErrorState error={c.error} />}
      <div className="mt-14 grid gap-10 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map(([region, list]) => (
          <section key={region} aria-labelledby={`r-${region}`}>
            <h2 id={`r-${region}`} className="kicker mb-3">{region}</h2>
            <ul className="columns-2 gap-4 text-[13px]">
              {list.map((x) => (
                <li key={x.iso3} className="break-inside-avoid py-0.5">
                  <Link href={`/country/${x.iso3}`} className={x.has ? "text-ink-2 hover:text-ember-hi" : "text-ink-3 hover:text-ink-2"}>{x.name}{!x.has && <span className="sr-only"> (no WHO estimate)</span>}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="-mx-5 sm:-mx-10"><GlobalPicture /></div>
    </div>
  );
}
