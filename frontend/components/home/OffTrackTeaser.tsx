"use client";

import Link from "next/link";
import { EvidenceTag, Reveal } from "../ui";
import { api } from "@/lib/api";
import { people } from "@/lib/format";
import { useAsync } from "@/lib/useApi";

/** Home: the sharpest result of the off-track analysis, with a link to the full page. */
export default function OffTrackTeaser() {
  const q = useAsync(() => api.offTrack(), []);
  const d = q.data;
  if (!d) return null; // the full page carries the error state
  const nd = d.no_date;
  const names = (dir: string) => nd.countries.filter((c) => c.direction === dir).map((c) => c.name).join(", ");
  return (
    <section aria-labelledby="ot-h" className="rule">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-10 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <Reveal>
          <p className="kicker">Who is not on a path</p>
          <h2 id="ot-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">
            {nd.count} countries are not moving toward clean cooking at all
          </h2>
          <p className="mt-5 max-w-2xl text-ink-2">
            Their own 2000–2024 trend is falling ({names("negative")}) or flat ({names("flat")}), so at the current rate
            there is no projected date for universal access. They hold <span className="tnum text-ink">{people(nd.people_without_2024)}</span> people
            without clean cooking. Across all {d.countries_projected} countries not yet near universal access,{" "}
            {d.off_2030.primary} miss the 2030 target at their current rate. <EvidenceTag e="derived" />
          </p>
        </Reveal>
        <Reveal delay={80}>
          <Link href="/off-track" className="aa-btn">See every trajectory →</Link>
        </Reveal>
      </div>
    </section>
  );
}
