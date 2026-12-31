"use client";

import Scatter from "@/components/charts/Scatter";
import { Caveat, Reveal } from "@/components/ui";
import { api } from "@/lib/api";
import { useAppState } from "@/lib/state";
import { useAsync } from "@/lib/useApi";

/** Moved from the home page: poverty against clean-cooking access. */
export default function PovertyScatter() {
  const { year } = useAppState();
  const ov = useAsync(() => api.overview(year), [year]);
  if (!ov.data) return null;
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
            <section aria-labelledby="pov-h" className="rule grid gap-12 py-20 lg:grid-cols-[1fr_1.4fr]">
              <Reveal>
                <p className="kicker">Poverty and access</p>
                <h2 id="pov-h" className="font-display mt-3 text-3xl font-light lowercase">poorer countries cook with dirtier fuels</h2>
                <p className="mt-4 text-ink-2">Each point is a country with a poverty survey in the past ten years ({ov.data.poverty_clean.length} countries). Survey years differ, so this shows association, not cause.</p>
                <Caveat className="mt-4">{ov.data.poverty_note} Countries without a recent survey are absent from this chart — not zero.</Caveat>
              </Reveal>
              <Reveal delay={100}>
                <Scatter ariaLabel="Poverty headcount against clean cooking access by country" hrefBase="/country/"
                  xLabel="% living on < $3.00/day" yLabel="% with clean cooking"
                  points={ov.data.poverty_clean.map((p) => ({ id: p.iso3, label: p.name, x: p.poverty, y: p.clean, note: `poverty survey ${p.poverty_year}`, r: p.people_without ? Math.max(3.5, Math.min(13, Math.sqrt(p.people_without / 1e6) * 1.1)) : 3.5 }))} />
                <p className="mt-2 text-[12px] text-ink-3">Point area ∝ people without clean cooking.</p>
              </Reveal>
            </section>

    </div>
  );
}
