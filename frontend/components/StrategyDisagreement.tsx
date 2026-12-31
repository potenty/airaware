"use client";

import Link from "next/link";
import { EvidenceTag } from "./ui";
import { api } from "@/lib/api";
import type { FeasVsEquity } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const names = (xs: { name: string }[]) => xs.map((x) => x.name).join(", ");

/** "Same budget, different people reached": overlap of the feasibility-first and equity-first top-N lists at three fixed cutoffs. */
export default function StrategyDisagreement({ compact = false }: { compact?: boolean }) {
  const d = useAsync(() => api.feasVsEquity(), []).data as FeasVsEquity | null;
  if (!d) return null;
  const h = d.cutoffs.find((c) => c.n === d.headline_n)!;
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const lead = (
    <>
      Feasibility-first and equity-first are both defensible ways to decide who goes first. Their top {h.n} lists share{" "}
      <span className="tnum text-ink">{h.both} of {h.n}</span> countries. Feasibility-first starts with {names(d.first_three.feasibility)}; equity-first with{" "}
      {names(d.first_three.equity)}. <EvidenceTag e="derived" />
    </>
  );
  if (compact) {
    return (
      <div className="mt-4 text-ink-2">
        <p className="text-ink">Same budget, different people reached.</p>
        <p className="mt-2 text-[14px] leading-relaxed">{lead}</p>
        <p className="mt-2 text-[12px] text-ink-3">
          Shared at top 10, 15, 20: {d.cutoffs.map((c) => c.both).join(", ")}. <Link className={a} href="/equity#disagree">How this was counted</Link>
        </p>
      </div>
    );
  }
  return (
    <div id="disagree" className="mb-12 grid scroll-mt-24 gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-light lowercase leading-tight text-ink">same budget, different people reached</p>
        <p className="mt-4 max-w-2xl text-ink-2">{lead}</p>
        <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-ink-3">
          Neither list is the right one. Easiest-first reaches people where delivery already works; equity-first reaches people where exposure,
          vulnerability and access disadvantage overlap. The choice between them is a decision about who is reached first, and it should be made openly.
        </p>
      </div>
      <div>
        <table className="w-full text-[14px]">
          <caption className="mb-2 text-left text-[12px] text-ink-3">Countries in both top-N lists, {d.year}, among {d.eligible} eligible countries</caption>
          <thead className="text-left text-[12px] text-ink-3"><tr><th className="py-1 font-normal">Top N</th><th className="py-1 text-right font-normal">In both</th><th className="py-1 text-right font-normal">Only feasibility-first</th><th className="py-1 text-right font-normal">Only equity-first</th></tr></thead>
          <tbody>
            {d.cutoffs.map((c) => (
              <tr key={c.n} className={`border-t border-[var(--hair-2)] ${c.n === d.headline_n ? "text-ink" : "text-ink-2"}`}>
                <td className="tnum py-1.5">{c.n}{c.n === d.headline_n ? " (headline)" : ""}</td>
                <td className="tnum py-1.5 text-right">{c.both}</td>
                <td className="tnum py-1.5 text-right">{c.only_feasibility}</td>
                <td className="tnum py-1.5 text-right">{c.only_equity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
          {d.cutoff_rule}{d.first_shared_n != null && <> The two lists first share a country at top {d.first_shared_n} of {d.eligible}.</>} Default illustrative weights.
        </p>
      </div>
    </div>
  );
}
