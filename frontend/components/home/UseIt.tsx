import Link from "next/link";

/** Product information: how to take AirAware's numbers somewhere else. */
export default function UseIt() {
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const items: [string, React.ReactNode][] = [
    ["A link for every country", <>Each country has a stable address, such as <Link className={`${a} font-mono text-[13px]`} href="/country/NGA">/country/NGA</Link>, that can go straight into a note or a message.</>],
    ["CSV export", <>The <Link className={a} href="/atlas">atlas</Link> layers and the <Link className={a} href="/allocate">allocation</Link>, <Link className={a} href="/scenarios">scenario</Link> and <Link className={a} href="/equity">equity</Link> results download as CSV.</>],
    ["No login", <>Everything on the site is open. Nothing to sign up for.</>],
  ];
  return (
    <section aria-label="Using AirAware" className="rule">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-10 md:grid-cols-[12rem_1fr]">
        <p className="kicker pt-1">Taking it with you</p>
        <ul className="grid gap-6 sm:grid-cols-3">
          {items.map(([h, body]) => (
            <li key={h} className="border-t border-[var(--hair)] pt-4">
              <p className="text-[15px] text-ink">{h}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
