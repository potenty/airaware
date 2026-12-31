"use client";

import LineChart from "@/components/charts/LineChart";
import { BarList } from "@/components/charts/Bars";
import { Caveat, Reveal } from "@/components/ui";
import { api } from "@/lib/api";
import { pct } from "@/lib/format";
import { useAppState } from "@/lib/state";
import { useAsync } from "@/lib/useApi";

/** Secondary finding, kept directly under the off-track finding: the share falls while the number rises. */
export default function RisingNumbers() {
  const { year } = useAppState();
  const ov = useAsync(() => api.overview(year), [year]);
  const rising = ov.data?.alerts.find((a) => a.id === "rising_numbers");
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
        {ov.data && (
          <section aria-labelledby="trend-h" className="rule grid gap-12 py-20 lg:grid-cols-[1fr_1.3fr]">
            <Reveal>
              <p className="kicker">Change over time</p>
              <h2 id="trend-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">the share falls. in {rising?.count ?? "many"} countries the number rises.</h2>
              {rising && <p className="mt-5 text-ink-2">{rising.body}</p>}
              <p className="mt-4 text-[13px] text-ink-3">Rule: {rising?.rule}</p>
            </Reveal>
            <Reveal delay={120}>
              <LineChart
                ariaLabel="People without clean cooking worldwide, 2000 to 2024"
                series={[{ id: "pw", label: "people without", color: "var(--ember)", points: ov.data.time_series.series.map((s) => ({ year: s.year, value: s.people_without / 1e9 })) }]}
                yFormat={(v) => `${v.toFixed(1)} bn`} yMin={0} band={false} height={240}
              />
              <Caveat className="mt-2">{ov.data.time_series.note} Constant set of {ov.data.time_series.countries} countries.</Caveat>
              {rising && (
                <div className="mt-10">
                  <p className="mb-4 text-sm text-ink-2">Largest increases, {year - 10}–{year} (million people)</p>
                  <BarList ariaLabel="Countries with the largest increase in people without clean cooking"
                    rows={rising.countries.slice(0, 8).map((c) => ({ id: c.iso3, label: c.name, value: (c.value ?? 0) / 1e6, display: `+${((c.value ?? 0) / 1e6).toFixed(1)} m`, sub: `share ${pct(c.deficit_prev as number)} → ${pct(c.deficit_total as number)}`, href: `/country/${c.iso3}` }))} />
                </div>
              )}
            </Reveal>
          </section>
        )}
    </div>
  );
}
