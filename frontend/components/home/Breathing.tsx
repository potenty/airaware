"use client";

import Link from "next/link";
import { Molecule } from "../Molecules";
import { Caveat, Reveal } from "../ui";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useApi";

/** Home-page condensation of /breathing: the five species, one line each. Descriptive, not scored. */
export default function Breathing() {
  const q = useAsync(() => api.chemistry(), []);
  const d = q.data;
  if (!d) return null; // the full page carries the error state; the home page simply omits the section

  return (
    <section aria-labelledby="breath-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <Reveal>
            <p className="kicker">What they&rsquo;re breathing</p>
            <h2 id="breath-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">five things in the smoke</h2>
            <p className="mt-4 max-w-xl text-ink-2">Burning wood, dung, crop residue, charcoal, coal or kerosene indoors releases a mixture of particles and gases. These are the principal ones, and what each does to the body.</p>
          </Reveal>
          <Caveat><span className="text-ink">Descriptive, not scored.</span> None of this feeds the priority rankings or allocations on this site.</Caveat>
        </div>
        <ol className="mt-12 grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-5" style={{ background: "var(--hair-2)" }}>
          {d.species.map((s, i) => (
            <Reveal as="li" key={s.id} delay={i * 80} className="group flex flex-col bg-[var(--bg)] p-6">
              <Molecule id={s.id} className="h-20 w-full text-ink-2 transition-colors duration-500 group-hover:text-ember-hi" />
              <p className="mt-4 font-mono text-[12px] text-ember">{s.formula}</p>
              <h3 className="mt-1 text-[15px] leading-snug text-ink">{s.name}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{s.home_line}</p>
            </Reveal>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[13px] text-ink-3">Every statement is cited on the full page, which also compares the fuels and sets out WHO&rsquo;s emission targets.</p>
          <Link href="/breathing" className="aa-btn">What you&rsquo;re actually breathing →</Link>
        </div>
      </div>
    </section>
  );
}
