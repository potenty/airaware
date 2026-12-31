const WHO_HAP = "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health";
const WHO_GL = "https://www.who.int/publications/i/item/9789241548885";

/**
 * What a household can do, in plain words, limited to what WHO's household air pollution fact
 * sheet (Dec 2025) and its 2014 household fuel combustion guidelines actually say. Tips those
 * sources do not make (cooking outdoors, drying wood, pot lids) are deliberately absent.
 */
export default function AtHome() {
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const items: [string, React.ReactNode][] = [
    [
      "The fuel matters most",
      <>WHO counts these as clean where they are used: solar, electricity, biogas, LPG, natural gas and alcohol fuels, and biomass stoves that meet its emission targets. Wood, crop waste, charcoal, dung and coal burned on open fires or in inefficient stoves are not.</>,
    ],
    [
      "Not kerosene, not raw coal",
      <>WHO recommends against burning unprocessed coal at home and discourages kerosene. Kerosene lamps expose a family to very high levels of fine particles, and children swallowing kerosene by accident is the leading cause of childhood poisoning.</>,
    ],
    [
      "Light and heat count too",
      <>The smoke is not only from the cooking fire. WHO&rsquo;s advice covers every household use of fuel: cooking, heating and lighting.</>,
    ],
    [
      "Who sits closest to the fire",
      <>Women and children breathe the most smoke, because they spend the most time near the hearth. They also carry much of the work of gathering fuel.</>,
    ],
    [
      "Ventilation is part of it",
      <>Smoke builds up most in poorly ventilated homes. WHO lists better ventilation and housing design among its strategies, alongside financial support and campaigns for clean fuels; its guidance centres on the switch to clean fuels.</>,
    ],
  ];
  return (
    <section aria-labelledby="home-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <p className="kicker">At home</p>
        <h2 id="home-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">what a household can do</h2>
        <p className="mt-5 max-w-2xl text-ink-2">
          WHO&rsquo;s advice to families is mostly about what is burned, not how it is burned. These are the points it makes, in plain words.
        </p>
        <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([h, body]) => (
            <li key={h} className="border-t border-[var(--hair)] pt-4">
              <p className="text-[17px] text-ink">{h}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
          <li className="border-t border-[var(--hair)] pt-4">
            <p className="text-[17px] text-ink">Your country</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              To see which fuels are most common where you or your family live, <a href="#hero-h" className={a}>look up your country</a> at the top of the page.
            </p>
          </li>
        </ul>
        <p className="mt-10 max-w-3xl text-[13px] text-ink-3">
          Sources: WHO, <a className={a} href={WHO_HAP} target="_blank" rel="noreferrer">Household air pollution fact sheet</a> (December 2025), and WHO,{" "}
          <a className={a} href={WHO_GL} target="_blank" rel="noreferrer">Guidelines for indoor air quality: household fuel combustion</a> (2014). Tips such as cooking
          outdoors or drying wood are not listed because these sources do not make them, and AirAware repeats only what its sources say. This is general guidance, not
          medical advice for a particular home.
        </p>
      </div>
    </section>
  );
}
