import Link from "next/link";

/** Home-page pointer to /at-home, the page for households and communities. WHO's points only. */
export default function AtHome() {
  const steps: [string, string][] = [
    ["Check your fuels", "Pick what you cook, light and heat with, and see what WHO says about each."],
    ["One kitchen, simulated", "WHO's model of a kitchen: change the smoke, add a chimney, open the room up."],
    ["Two countries, side by side", "Where you live next to where your family is from."],
    ["Pass it on", "A plain message for a family group, a community meeting or a local leader."],
  ];
  return (
    <section aria-labelledby="home-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <p className="kicker">At home</p>
        <h2 id="home-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">what a household can do</h2>
        <p className="mt-5 max-w-2xl text-ink-2">
          WHO&rsquo;s advice to families is mostly about what is burned, not how it is burned. Women and children, who spend the most time near the hearth, breathe the most smoke.
        </p>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([h, d], i) => (
            <li key={h} className="border-t border-[var(--hair)] pt-4">
              <p className="tnum text-[13px] text-ink-3">{i + 1}</p>
              <p className="mt-1 text-[17px] text-ink">{h}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{d}</p>
            </li>
          ))}
        </ol>
        <Link href="/at-home" className="aa-btn mt-10 inline-flex">Check your home →</Link>
      </div>
    </section>
  );
}
