# Decisions log (flagged for review)

Judgement calls made while building overnight without sign-off. Each one can be reversed. ⚑ marks the ones most worth a look.

## Data & science
1. ⚑ **Canonical WHO series.** WHO's clean-fuel share (2000–2024) drives all scoring. The fuel-type series is an older vintage (to 2023) that can disagree by up to ~33 pp, so it is used only for descriptive fuel mixes, with a visible note. Deficit = 100 − clean share, with the interval inverted.
2. ⚑ **People counts** = deficit × World Bank/UN population, not WHO's own population-count series (older vintage).
3. ⚑ **Eligibility floor 10% deficit.** At 5%, feasibility-first picked near-universal-access countries. At 20%, China (~170m people) drops out. 10% keeps 89 countries and ~98% of people without clean cooking. The floor can be adjusted in the UI.
4. ⚑ **Pillars and weights.** Five pillars, each the mean of its normalised indicators to avoid double counting: exposure, reach, vulnerability, access-disadvantage, readiness. Equity-first weights are exposure .35, vulnerability .40, access .25. These are **illustrative**, labelled as such everywhere, and not validated.
5. **HAP death rate is context only**, never scored: it is modeled largely from the same fuel data, so scoring it would double-count exposure.
6. **"Pace of progress"** (share of the 10-year-earlier deficit closed) stands in as an outcome-based access signal. It is undefined if the earlier deficit was under 5%. It is *not* programme coverage, which is shown as unavailable.
7. **Look-backs:** WHO clean-fuel exact year; fuel types 1 year; WDI 2 years; UHC 3; poverty 10. The year actually used is shown on hover and in profiles.
8. **Missing data:** the default is to renormalise over available pillars, with the country flagged incomplete and given a score range (missing pillars at 0 and at 1). "Exclude" is an option.
9. **No cost data**, so allocation uses abstract units. An optional people-per-unit assumption caps allocations at need.
10. **Home dot visual built bottom-up** from country data, because WHO's global fuel-type aggregate (31% polluting) does not reconcile with its clean-fuel aggregate (~25%). The dots now show 254/1000, consistent with the headline.
11. Antarctica was removed from boundaries. Somaliland, N. Cyprus and Siachen remain unmatched, shown hatched as "not separately reported".
12. **Subnational DHS data not integrated.** Everything is national, and the pages say so.

## Product & design
13. ⚑ **Top nav, not a sidebar.** The visual-direction spec (slim top nav, full-bleed hero) overrides the product spec's sidebar.
14. **Custom SVG charts, not Plotly**, to meet the no-cards, drawn-forms visual direction and keep every number as real text.
15. **Globe projection** for MapLibre with no basemap tiles, so the only things drawn are boundaries and data.
16. Embedded maps have **wheel zoom off** to avoid trapping page scroll. The full-screen atlas has it on, and +/− buttons work everywhere.
17. Colour palettes were validated numerically (dataviz validator) on the dark surface. `--severe` was lightened from #e0664b to #e8705a so it reaches ≥4.5:1 on the brightest glow-plus-tint surface. `npm run contrast` checks 51 pairs; the lowest is 4.99:1.
18. Lit particles are 1–5px dots and cannot be bounded per pixel. Contrast is checked on the coverage-weighted average, and the `.halo` text-shadow is the mitigation.
19. Data is fetched client-side from the API, with no server-side data fetching, so the backend stays the single source of truth.
20. Related-tools descriptions (OnStove, Energy Access Explorer, WHO HHE DB, SDG7/MTF) were first written from knowledge. On 2026-12-28 they were checked against each project's own pages (with the owner's go-ahead) and corrected; each entry now links its sources. Corrections: EAE has no named "demand/supply indices" (it uses multi-criteria analysis, is mostly electricity data, and lists clean cooking as a use case); the WHO Household Energy Database is the survey compilation, separate from WHO's modeled GHO estimates; OnStove's "fine resolution" was unquantified and was removed; the unverified "annual" for Tracking SDG7 was removed. The WHO model citation in the source registry was replaced with the paper WHO itself cites (Stoner et al., JRSS C 2020 / arXiv:1901.02791).

## Environment
21. Next dev runs on **port 3210** because port 3000 was already in use by a process I didn't start; I left that process alone.
22. Frontend tests use Node's built-in test runner (`node --test`, Node 22 type-stripping), so no new test dependencies were added. `allowImportingTsExtensions` is enabled for that, which is safe because of `noEmit`.
23. The MapLibre worker is copied into `public/` (Turbopack can't bundle it). The copy is gitignored and also excluded from lint.

## Not done / next
- Playwright end-to-end tests (not added, to avoid downloading browser binaries without asking).
- prefers-reduced-motion was verified in code paths (no pinning, static single particle frame, CSS overrides), not by toggling the OS setting.
- DHS subnational integration, cost data, and expert review of weights and thresholds.
