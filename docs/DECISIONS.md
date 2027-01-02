# Decisions log (flagged for review)

Judgement calls made while building overnight without sign-off. Each one can be reversed. ⚑ marks the ones most worth a look.

## Data & science
1. ⚑ **Canonical WHO series.** WHO's clean-fuel share (2000–2024) drives all scoring. The fuel-type series is an older vintage (to 2023) that can disagree by up to ~33 pp, so it is used only for descriptive fuel mixes, with a visible note. Deficit = 100 − clean share, with the interval inverted.
2. ⚑ **People counts** = deficit × World Bank/UN population, not WHO's own population-count series (older vintage).
3. ⚑ **Eligibility floor 10% deficit.** At 5%, feasibility-first picked near-universal-access countries. At 20%, China (141M people in 2024, at exactly a 10% deficit) drops out. 10% keeps 89 countries and ~98% of people without clean cooking. The floor can be adjusted in the UI.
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

## Added 2026-12-28
24. **Interval label.** "95% interval" became "WHO uncertainty interval" everywhere. Stoner et al. (arXiv:1901.02791) report 95% intervals for the model's own 1990–2017 output, but WHO's API and indicator page give low/high values with no stated level, and the 2000–2024 series post-dates the paper. WHO itself writes "[UI 70-77]". Explained at `/evidence#uncertainty`.
25. **Dot map (home, "every dot is real").** One dot per 100,000 people without clean cooking (deficit × UN population), rounded per country, so countries under 50,000 get none. Placed uniformly by area inside Natural Earth borders with a fixed seed, so dots are a visual unit, not locations. Colour: WHO fuel-type mix of polluting fuels (older vintage, descriptive). Wood, dung and crop residue cannot be split because WHO publishes them as one "biomass" category. Built in the backend (`analytics/dots.py`, `/api/dots`) and drawn as one MapLibre GPU circle layer (19,900 points; see item 37 for the dot that was once lost). On the flat map, selection dims the base layer with a constant opacity and draws the chosen country in a filtered second layer; measured fly-to: Nigeria 60 fps, worst frame 18 ms; Indonesia 59 fps, one 50 ms frame. The earlier per-dot opacity expression caused a 283 ms stall.
26. **How it works (home).** Schematic with six invented countries, labelled illustrative. After reviewing wellprint.onrender.com it was rebuilt as three panels always visible side by side (stacked on phones) instead of a 4-viewport pinned sequence, so it reads in seconds. The drawing uses a compact viewBox (labels about 13px at phone width), and the numbers live in the captions. Panel 3 switches itself from equal weights to "most exposed first" when it scrolls into view (instantly under reduced motion), and a toggle switches it back.
27. **/breathing page and nav entry "Breathing".** Sourced, descriptive emissions reference (`hearth/chemistry.py`, `/api/chemistry`), not scored. The WHO 2014 guideline text was read from its full-text PDF. Matrix cells are "fuel-specific source", "general to combustion" or "not verified", never inferred. Unverifiable items are listed on the page: a charcoal CO comparison, crop-residue-specific emissions, benzene from kerosene, formaldehyde cancer sites. IARC Group 1 status is cited to IARC's own Monograph volumes: 100F (2012) for benzene, formaldehyde and benzo[a]pyrene, with Volume 100 reviewing the agents classified Group 1; 120 (2018) for benzene; 95 (2010) and 100E (2012) for household coal. Benzene also cites the NTP 15th Report on Carcinogens ("known to be a human carcinogen"). The NTP formaldehyde and PAH profiles could not be text-extracted, so they are not cited. A test forbids encyclopaedia sources.
28. Kerosene wording follows WHO exactly: household use is **"discouraged"** (a *conditional* recommendation), not "recommended against". Unprocessed coal is a *strong* "should not be used".
29. wellprint.onrender.com (the owner's site) was reviewed after the owner confirmed it. Changes taken from it: all three how-it-works panels visible at once with short headings; the dot map switched from a globe to a flat full-frame view so every dot is visible at once, with the headline placed over the near-empty North Atlantic.

30. **Home "five things in the smoke".** A condensed /breathing section sits between the dot map and how-it-works. It shows the five species with their drawings and one plain line each (`home_line` in `chemistry.py`, from the same cited claims), the "descriptive, not scored" notice, and a link to /breathing. The /breathing page is unchanged.
31. **Data vintage.** Checked 2026-12-28 against WHO's GHO API: the latest year is still **2024**; there is no 2025 estimate. Every record is stamped by WHO 2026-05-08 (17 months after 2024 ended), and a fresh download matched our cache exactly. WHO's indicator page narrative still quotes 2023 and says releases are annual. The vintage is computed from the raw file (`analytics/vintage.py`, in `/api/overview` and `/api/meta`) and shown beside the hero figure, the dot-map headline and the global headline number, with the note that household energy estimates lag about two years because they are modelled from national surveys and censuses.

32. **How it works: scroll steps restored.** At the owner's request the desktop version is again pinned and scroll-driven (signals → ranking → budget → objective switch, one step per scroll). Phones and reduced-motion users get the three static panels (`HowItWorksPanels.tsx`), because pinning is off there and the panels stay legible at 390px.

33. **Logo and Atlas polish.** The wordmark was 15px in a 48px bar and got lost beside the display type, so it is now 20px with a two-wisp mark, in a 56px bar, with a "household air pollution atlas" descriptor on very wide screens. Atlas changes:
    - flat mercator framed in the clear space between the panels, instead of a small globe;
    - the active layer named as a title over the map;
    - search fits the country's bounds, framing the largest part of countries that cross the antimeridian;
    - a remembered selection no longer opens the panel unless the link carries `?focus=`;
    - the layer description folds under "About this layer", while coverage, source and caveats stay visible;
    - a shorter map box on phones.

34. **Atlas back on a globe, framed properly.** At the owner's request the atlas is a globe again, built differently from the first version:
    - it is sized to fill the free space between the panels, measuring MapLibre's on-screen radius (drawn in perspective, about 18% smaller than the textbook formula) instead of assuming it;
    - a faint ocean makes it read as a sphere;
    - on wide screens the legend sits in a right-hand column under the selection panel;
    - search flies to the country using `cameraForBounds` with a fallback, because `fitBounds` throws on a globe when the padding is tight. Measured: Indonesia fly-to 60 fps, slowest frame 17 ms.
35. **Home "1,000 dots" redrawn on canvas.** The 1,000 SVG circles with per-circle colour transitions dropped to 46–50 fps, with 11–12 frames over 33 ms, when the dots lit; hiding the WebGL smoke made no difference. The same visual is now drawn on a single canvas, tweened in JavaScript, and the loop runs only while a transition is in progress. The colour now spreads outward from the centre. Measured: every transition 60 fps, slowest frame 18 ms, none over 33 ms.

36. **Dot map opens closer in and invites interaction.**
    - The home dot map now opens framed on West Africa to South-East Asia, where most dots are, with the headline over the near-empty Atlantic.
    - A pulsing hint reads "Drag to explore, use + / − to zoom, or click any country".
    - Clicking a country now selects it, as search does. Measured: Nigeria fly-to 60 fps, slowest frame 18 ms.
    - The headline and legend overlays let clicks through to the map, except on the search box and the "How it is made" link.

37. **Zero-dot countries, a lost dot, and zoom on the dot map.**
    - **Zero-dot countries:** they now appear in the dot data instead of being left out. For the USA, Russia, the UK, France, Germany and Japan, WHO's central estimate is 100% clean, but each interval reaches well below that (USA 85–100%). Their panel says the central estimate means no dots and gives the top of WHO's range in people (USA about 51 m, Russia about 19 m, derived), and states that dots use the central estimate only. Countries with no WHO estimate say "missing data, not zero".
    - **Lost dot:** found while testing. Kiribati's one dot was silently never drawn, because its atolls straddle the antimeridian and rejection sampling across a near-global bounding box never landed. Sampling is now done part by part, weighted by area, with a guaranteed-inside fallback point for slivers. The total is 19,900 dots (it showed 19,899), and drawn = reported = sum of countries, which a test now checks. Dot positions in multi-part countries changed as a result; they were always a visual unit.
    - **Zoom:** the home dot map zooms with Ctrl/⌘ + scroll and pinch (MapLibre cooperative gestures), so plain scrolling still scrolls the page.

38. **Deployment, first version (Render Blueprint; superseded by item 40).** Two free web services: `hearth-api` (FastAPI) and `hearth` (Next.js, which proxies `/api`). `HEARTH_API` is a literal public URL, because `fromService` host references resolve to an internal name. The API reads only committed `backend/data/processed/`. The data vintage moved from a runtime read of the gitignored raw GHO download into `processed/vintage.json`, written by the pipeline. A rebuild from the same raw files left every other processed file byte-identical except `manifest.json`, which now carries the "WHO states no confidence level" wording that `build.py` already had. A sleeping backend shows "We couldn't reach the data", and the client retries for about 90 s with backoff. Gateway errors and Render's body-less 404 count as unreachable, never as "not found". The proxy timeout is 120 s, so a cold start can complete.

39. **Requirements split by role.** `requirements.txt` is what the API needs at runtime (fastapi, uvicorn, pydantic, numpy, pandas, pyarrow, shapely), because hosts install that file. `requirements-pipeline.txt` adds geopandas, pyogrio and requests, which only `hearth.pipeline` and `hearth.ingest` import. `requirements-dev.txt` adds pytest and httpx. scipy was removed because nothing in the repo imports it. Verified two ways:
    - the API served all 17 endpoints with imports of pyogrio, scipy, geopandas and requests blocked;
    - a fresh venv built from `requirements.txt` alone also served all 17. That venv's site-packages is 288 MB on macOS arm64; Linux wheels differ in size.

40. **Deployment on Vercel services (`vercel.json`).** This replaces item 38. One origin serves both services:
    - `/api/*` goes to the FastAPI service in `backend/`, and everything else to Next.js in `frontend/`.
    - Vercel passes the path through intact (vercel.com/docs/services/routing: `/api/users` reaches the service as `/api/users`), so the FastAPI routes stay under `/api`.

    Changes from Vercel's suggested config:
    - Added `"entrypoint": "hearth.api.app:app"`. Vercel only auto-detects `app` in `app.py`, `main.py` and similar files at the service root or in `src/` or `app/`, and ours lives in `hearth/api/app.py`.
    - Dropped the Python `buildCommand` (`pip install -r requirements.txt`). Vercel installs `requirements.txt` itself.
    - The Next build command is plain `npm run build`, so the `prebuild` step that copies the MapLibre worker still runs and Vercel's install is not repeated.

    Other changes:
    - Removed the Next `/api` rewrite and `HEARTH_API` from production. Only `next dev` keeps a rewrite, to `127.0.0.1:8000`.
    - Deleted `render.yaml`. Its frontend depended on that rewrite.
    - Python is pinned to 3.12 in `backend/.python-version`. That is Vercel's default and the version every dependency was tested on, so a change to the default cannot silently change it.
    - `/api/health` reports whether each committed processed file is present and returns 503 if any is missing. One request after deploy shows whether the data shipped in the function bundle.
    - The client-side retry and the "We couldn't reach the data" state are unchanged.

41. **Ceiling-country intervals are not counted as people.** This corrects item 37.
    - **What changed:** the zero-dot panel no longer turns WHO's interval into a number of people (it had shown the USA as "about 51 m" and Russia as "about 19 m"). The panel now shows the interval as a share, and `dots.py` no longer computes the people figures.
    - **Why:** at the clean-fuel ceiling the interval measures how little household-survey data the model has. Its lower bound means "not measured", not "15% may burn wood".
    - **The added line:** for high-income countries at 100%, the panel says the interval reflects sparse household-survey coverage in high-income countries, not a credible range of affected people.
    - **Not applied to middle-income countries at 100%:** 9 of the 44 countries at 100%, including Egypt and Malaysia, are middle-income and do run household surveys. They show only the interval.

42. **Opening frame sources.**
    - **WHO 99%:** taken from WHO's own 4 April 2022 news release.
    - **US PM2.5:** EPA's trends data gives medians across monitoring sites, not a single national mean. 8.8 µg/m³ was the all-sites median in 2013–14. The site uses the 2025 median of EPA's long-term trend sites, **7.4 µg/m³**, from `pm25_national_trends_2025.xlsx` (the all-sites median for 2025 is 7.2).
    - **Household line:** WHO's fact sheet does not compare indoor levels with outdoor ones, so the site uses its wording instead: fine particles "100 times higher than acceptable".

43. **Off-track presentation.**
    - **What leads:** the eight no-date countries come first, with 94 of 103 missing 2030 as the anchor. The century figures (31, and 29 under all three methods) are labelled as a 76-year projection from 25 years of data.
    - **95% threshold:** explained wherever it appears, with the 99% check beside it.
    - **No per-country years anywhere.** `/api/off-track` serves groups only, and a test enforces this.
    - **Where the detail lives:** method properties and the 16 window-dependent flips are on the evidence page.

44. **Languages: English and French.**
    - **Ranking, by people without clean cooking (2024), counting the government's official or working language** (bilingual countries count in each):

      | Language | People | Share |
      |---|---|---|
      | English | 956M | 48% |
      | French | 354M | 18% |
      | Arabic | 94M | 5% |
      | Portuguese | 57M | 3% |
      | Spanish | 49M | 2.5% |

      English and French together, counting bilingual countries once, cover about 63.5%. French is second, led by DR Congo (104M), Madagascar, Niger, Mali, Cameroon and Burkina Faso.
    - **Next language:** Arabic outranks Portuguese, so it comes next (Sudan, Yemen, Chad, Somalia; it also needs right-to-left layout).
    - **Official terms:** 7.1.2 uses the UN/WHO official French, "proportion de la population utilisant principalement des carburants et technologies propres", checked in the UN's French indicator list and WHO's French fact sheet.
    - **Terms WHO publishes no French for:** "uncertainty interval" and "modelled estimate" are kept in English with a French gloss.
    - **What is translated:** navigation, the home page's main sections and the off-track page. The maps and analytical pages stay in English, and the site says so.
    - **The control:** a small EN · FR switch, remembered on the device and never set by IP. Each component renders English until it has mounted, to avoid hydration mismatches.

45. **Two audiences.**
    - **The tool is for allocators;** the site is also written for the general public. The allocator half is unchanged.
    - **The public comparison uses WHO's own figures:** 2.9 million household air pollution deaths (2021, under country consultation) against 4.5 million from ambient air (2023). The years differ, so the site says "roughly two for every three", not "comparable" and not a sum.
    - **Not stated:** the site does not claim that low public attention causes underfunding. No source for that causal claim was checked.
    - **"Solved where you live":** the five named countries sit at 100% in WHO's 2024 central estimate.

46. **French held behind a flag.** `FRENCH_ENABLED` in `frontend/lib/i18n.tsx` is false until a native speaker reviews the French. While false, the EN · FR switch is hidden, saved choices are ignored, and the site is English-only. The language ranking is published on the evidence page (`/api/languages`) either way.

47. **How-it-works uses real countries.**
    - **What changed:** the schematic now shows DR Congo, Uganda, Haiti, Nigeria, Bangladesh and Pakistan. They were fixed in advance to span the range, not picked for their results.
    - **Values and strategies:** real 2024 pillar scores (exposure, vulnerability, access), ranked among these six only under Equity-first and Exposure-first, two of the five strategies. Served by `/api/how-it-works`.
    - **Still illustrative:** only the twelve-unit budget.
    - **Removed:** the pinned desktop version with invented countries A–F.

48. **Navigation grouped to five.** The groups are Off track, Atlas, Allocate, What's in the smoke, and Evidence.
    - **Atlas:** Countries & regions sits under it.
    - **Allocate:** Equity and Scenarios sit under it.
    - **Home:** the logo leads home.
    - **Routes:** none were removed.

49. **Indoor-air simulator not built; parameters only partly sourced.**
    - **Sourced from WHO 2014** (*Guidelines for indoor air quality: household fuel combustion*), all from WHO's own text:
      - the single-zone, well-mixed model;
      - Table R1.1 inputs: air exchange 15/h (5–45), kitchen volume 30 m³ (5–100), burn time 4 h/day (0.75–8);
      - the vented-stove fraction entering the room: mean 25%, range 1–50% (Annex 5);
      - the guideline values: PM2.5 annual 10 µg/m³, IT-1 35 µg/m³, CO 24-h 7 mg/m³;
      - the emission rate targets.
    - **Not in the main document:**
      - the explicit equation, including any deposition term or how the 24-h average is formed;
      - emission rates in mg/min or g/min for any real stove or fuel. Only g/MJ appears (traditional biomass 1.2 vs LPG 0.015 PM2.5), and converting it needs a stove power WHO does not give.
    - **Where they are:** both are in WHO's Review 3 and in Johnson et al. 2011 (*Atmospheric Environment*), neither of which could be retrieved.
    - **Decision:** per the rule to stop rather than substitute plausible numbers, the simulator was not built.

50. **The finance comparison.**
    - **Source:** SEforALL's *Energizing Finance Report 2024* (published November 2024; commitments 2014–2022; the newest edition on SEforALL's series page). It tracks international public finance commitments (OECD DAC) to clean cooking in 20 countries: USD 309M in 2020, then USD 27M in 2022 (p. 29).
    - **The report's own comparison:** it sets these against the IEA's estimate of USD 8 billion a year needed. The scopes differ, so the site presents this as scale, not as a precise gap.
    - **Not used:** the 2021 edition's 2019 figure.

51. **Home page cut to a spine; nothing deleted.** *Reverted the same day at the owner's request (the shorter page read as blander). The full home page is restored, with the look-up added after the dot map. The hero and nav fixes stay.*
    - **Home keeps:** hero, two kinds of air, the dot map, a public country look-up, the off-track finding with rising numbers directly under it, two audiences, and continue + footer.
    - **Moved to Countries & regions (`/country#global`):** global intelligence, the map, where the people are, the rural gap, regions, signals and the 1,000 dots. The full-screen /atlas globe captures the scroll wheel, so sections below it would be hard to reach; Countries & regions sits under Atlas in the nav.
    - **Moved to /equity:** the feasibility-vs-equity slope (top of the page) and the poverty scatter (bottom).
    - **Moved to /allocate:** how it works (top).
    - **Dropped from home:** the "five things in the smoke" condensation, because /breathing already carries those species.
    - **Rising numbers:** kept on home under the off-track finding, because it is the second trajectory finding.
    - **Hero:** the buttons sit under the search box, above the fold, and the paragraph has its full width back.
    - **Nav:** groups open on click, not hover, and list their own page first.

52. **Public country look-up (`/api/lookup/{iso3}`).** In plain words:
    - the share cooking mainly with polluting fuels (100 − WHO's clean share, with WHO's range);
    - people without clean cooking;
    - the most common polluting fuel;
    - the 2000–2024 trend line;
    - the country's off-track group. The group is named only (already ≥95%, by 2030, after 2030, after 2100, no projected date), never a year, flagged where the 2015–2024 window changes it.

    Each answer ends with a shareable link. It is national WHO estimates, not a measurement of any home and not a forecast.

53. **"Same budget, different people reached."**
    - **What it counts:** countries in both the feasibility-first and equity-first top-N lists (2024, 89 eligible, default illustrative weights), via `/api/feasibility-vs-equity`.
    - **Cutoff rule:** cutoffs 10, 15 and 20 were fixed before computing. 15 is the headline because the page already compares top-15 lists.
    - **Result:** 0 shared at all three cutoffs. The lists first share a country at top 39.
    - **Framing:** two defensible strategies reaching different people. It is not a comparison against a baseline or chance.
    - **Where it appears:** on /equity, section C, and in the home page's equity teaser.

54. **The look-up lives in the hero; the dot map is a globe.**
    - **Hero search:** labelled "Look up your country", with "Then look up where your family is from." under it. It answers in place: in a right-hand column from 1400px wide, and under the search below that. The side-by-side layout starts at 1400px because below about 1300px the reserved column squeezed the headline to five lines, wrapped the buttons and clipped the placeholder. Checked at 1024, 1280, 1366 and 1440. The answer links to the full country profile, and the separate look-up section is removed.
    - **Dot map search:** kept, because it is a map control.
    - **The globe:** the dot map is drawn on a globe with a warm atmosphere rim and a soft glow under each dot.
    - **The drift:** it sways over the West Africa–South-East Asia band at about 20 fps, only while on screen. It stops for good at the first interaction and never runs with reduced motion.

55. **A hearth in the hero; glyphs instead of swatches.**
    - **The fire:** the hero has a drawn three-stone fire with a pot, in the same line style as the /breathing species. It is SVG only, with no photographs anywhere.
    - **The smoke:** 40% of the existing particles rise from it as smoke. This uses the existing WebGL context, with no second one.
    - **The light:** smoke is only faintly visible until the pointer lights it, as before.
    - **Frame rate:** capped at 30 fps everywhere (the hero ran at about 59 before) and paused when the tab is hidden.
    - **Reduced motion:** one static frame with the plume in place; the flame flicker is CSS and stops too.
    - **Where it shows:** shown from 1024px wide, where it clears the text; hidden while a country answer occupies the right column. Without the fire the particles drift as before.
    - **"Two audiences":** line glyphs and numbers for the four allocator roles, large numerals and rules for the four reader items, a stat pair for the two WHO death figures, and ruled asides. No new content.
    - **Dot-map legend:** a drawn glyph per fuel (log, charcoal lumps, coal heap, wick lamp) in the fuel's colour, so identity is shape plus colour.

56. **The home page stops answering the rubric.**
    - **Removed:** the "two audiences, two jobs" section: the allocator roles, the reader list, "how it reaches them" and the audience framing. The text is kept for the write-up in docs/DEVPOST_AUDIENCES.md.
    - **Kept:** a short practical note: stable country links, CSV export (atlas, allocation, scenarios, equity; not every table) and no login.
    - **Moved:** the WHO deaths comparison and the SEforALL finance paragraph now sit under "Two kinds of air".
    - **"Two kinds of air":** draws one annual-mean PM2.5 scale, WHO's annual guideline (5) against the median US site in 2025 (7.4).
    - **The indoor figure:** WHO's "100 times higher than acceptable" stays in the text with its citation and is not drawn. It describes concentrations during burning, not an annual mean, so sharing the axis would be an averaging-time error. WHO's fact sheet also gives no concentration or averaging period for it, so a separate indoor scale would need numbers the source does not state.
    - **The hero fire:** toned down. The drawing is smaller and dimmer, and 22% of particles are smoke (was 40%), fainter and rising about two-thirds as far.

57. **The hero fire is removed; everything sits on one column.**
    - **The fire:** the hearth drawing and its smoke plume are gone. The particle field is back to its ambient drift and pointer reveal, keeping the 30 fps cap.
    - **The hero:** now uses the same centred 1280px column as every other section. Its country answer panel is a fixed 24rem, so the four buttons stay on one row.
    - **The dot map:** the heading overlay, legend and country panel align to that column instead of the screen edge.
    - **The off-track teaser:** its button sits under the paragraph.

## Environment
21. Next dev runs on **port 3210** because port 3000 was already in use by a process I didn't start; I left that process alone.
22. Frontend tests use Node's built-in test runner (`node --test`, Node 22 type-stripping), so no new test dependencies were added. `allowImportingTsExtensions` is enabled for that, which is safe because of `noEmit`.
23. The MapLibre worker is copied into `public/` (Turbopack can't bundle it). The copy is gitignored and also excluded from lint.

58. **"What a household can do" on the home page, limited to what WHO says.** The home page spoke mostly to planners and funders, so a section for families now sits right after the dot globe. Every point restates WHO's household air pollution fact sheet (December 2025) or the 2014 household fuel combustion guidelines: which fuels WHO counts as clean, against unprocessed coal and kerosene, that lighting and heating count too, who is most exposed, and ventilation as one WHO strategy among several. Common tips such as cooking outdoors, drying wood or using pot lids are left out because those sources don't make them, and the page says so. The section has no numbers, so it needs no evidence tag. English only, like the rest of the new home copy, while French stays behind its flag.

59. **"At home" becomes its own page, /at-home, with three interactive parts.** (1) A fuel checker: pick what the household cooks, lights and heats with, and each choice shows WHO's classification: clean, clean only if the stove meets WHO's emission targets, polluting, or advised against. Fuels WHO doesn't classify are marked "not covered" rather than guessed at. There are no scores or risk numbers, and nothing is sent or saved. (2) Two country look-ups side by side, "where you live" and "where your family is from", reusing the hero's look-up card. (3) A ready-to-send message built from the first country looked up, with copy, the phone's share sheet and WhatsApp. The country figure keeps its modeled tag. The home section is now a short teaser for the page. The nav keeps five groups: "What's in the smoke" moves under a new "At home" group. In the hero, "What can a household do?" replaces "What's in the smoke?", and the buttons still fit on one row at 1024, 1280, 1366 and 1440px.

60. **"One kitchen, simulated" on /at-home: WHO's own single-zone model, no invented stove.** Before, the simulator was blocked until WHO Review 3 or Johnson et al. 2011 could be read. Neither could, but WHO's 2014 guideline full text (Table R1.1, Recommendation 1, Annex 5) and the HOMES model documentation (2021) publish the equation and every input distribution. The model runs in the backend (`analytics/kitchen.py`, `/api/kitchen`), following the rule that analysis lives server-side. Each run gives a minute-by-minute day with three cooking periods, plus a 5,000-kitchen Monte Carlo over WHO's spread of kitchen sizes, fresh air and cooking times. Scope decisions:
   - The emission-rate slider names no stove. WHO's per-stove rates are in an online database this project could not read, so WHO's emission-rate targets are marked on it instead.
   - The chimney uses WHO's mean fraction of smoke entering the room (25%).
   - The 24-hour average is compared only with the levels WHO 2014 used with this model (10 and 35 µg/m³). The peak is shown but never compared with a guideline.
   - Personal exposure, dose and health outcomes are not computed.
   - The tags are hypothetical for the user's kitchen, modeled for the kitchen spread, and observed for the 972 µg/m³ measured mean.

   Reproduction: at WHO's published targets our Monte Carlo gives 83/88% of kitchens meeting 10 µg/m³ where WHO reports 90/90%, and 46/50% meeting 35 µg/m³ at the intermediate targets where WHO reports 60/60%. The page shows this table. A test holds the gap within 15 points. The cause is not known, because WHO's full method (Review 3) was unreadable. Matching code is a software check, not scientific validation.

61. **The simulator names four measured stoves, from Johnson et al. 2011.** The project owner supplied the paper's full text. Its Table 1 gives inputs for a traditional wood chulha and a rocket stove (Envirofit G3300), both measured in Indian homes, plus the same rocket stove and an LPG stove measured in the laboratory.
   - Each preset button sets the smoke rate and daily burn hours worked out from the Table 1 averages with the paper's equations 2 and 3. They are tagged derived. The chulha comes out at 84.9 mg/min for 4.5 h.
   - Charcoal, kerosene and three-stone fires outside India have no readable source, so they are not offered.
   - Running the paper's own inputs through our code lands near its published Table 2 medians: chulha 1496 vs 1320, rocket stove in homes 944 vs 831, in the lab 205 vs 197, LPG 10 vs 10. The share of LPG kitchens meeting 35 µg/m³ is 91% vs 91%. A test holds the medians within 20% and the shares within 5 points.
   - The page reports the paper's own field checks against real kitchens: carbon monoxide overestimated 8-fold for charcoal and 3-fold for kerosene in Kenya, and underestimated by about half for wood stoves in India.
   - The simulator keeps WHO 2014's kitchen settings (15 air changes an hour) rather than the paper's (25), and says so.

   We checked NCBI Bookshelf: it holds only the guideline and its annexes, not WHO's Review 3.

62. **For a measured stove, the simulator now varies the stove as well as the kitchen.** When a stove button is active, a second 5,000-run Monte Carlo draws the stove's emission factor, power, efficiency and daily cooking energy from Johnson et al. 2011 Table 1, alongside WHO 2014's spread of kitchens. Daily burn time follows from the paper's Eq. 3.
   - The page reports the middle 80% and the median of 24-hour kitchen PM2.5, plus the shares at or below 10 and 35 µg/m³. These are tagged modeled.
   - A log-scale range strip marks 10, 35 and the measured solid-fuel mean of 972.
   - Example: wood chulha 673–5,047 µg/m³, median 1,848; LPG 4–36, median 13. The chulha median is about twice the measured mean, which fits the paper's own warning that the model likely overestimates.
   - With a custom smoke rate there is no stove spread, because no source gives its variation.
   - No new data was added: this only propagates ranges the paper already publishes.

63. **Two more scroll sections on the home page; "At home" moves before "Allocate" in the nav.** After the dot globe, three text-only sections in a row made the page read flat again. Two of them now pin and animate as you scroll, using the existing Scrolly pattern. On narrow screens or with reduced motion, each shows its final state unpinned.
   - **"A day in a kitchen"** (At home teaser): a wood chulha and an LPG stove (Johnson et al. 2011 presets) in WHO's typical kitchen, drawn hour by hour from `/api/kitchen`. A running clock, live readings and the average so far. Tagged hypothetical.
   - **"Who is not on a path"** (off-track teaser): 194 country dots regroup in four steps. All countries; the 91 at 95% or more against the 103 not yet; the 94 of 103 missing 2030, with the 82–98 method spread stated; then the 8 not moving at all, named. Counts only, no per-country dates, as the off-track rules require. Tagged derived.
   
   Neither adds a canvas or a WebGL context: both are SVG.

64. **The dot globe is introduced by scrolling; the smoke page leads with the compounds.**
   - **Dot globe:** on wide screens with motion allowed, the section pins. Scrolling flies the camera from the whole globe into Africa, which holds the largest share of dots, over the first 70% of the pinned scroll. The hint then changes to "Your turn". The reader's first drag, zoom or country pick hands over control, and scroll stops moving the camera. Only the camera moves; the data doesn't change. This replaces the old slow drift, so the map now moves only on the reader's own scroll. Phones and reduced-motion users get the old static view, unpinned. It uses the same single map context: no extra WebGL.
   - **"Polluting is not one thing" (/breathing):** the title and intro are shortened so the five compounds sit on the first screen. The "Descriptive, not scored" caveat moves below the compounds, in line with the rule of no caveats above the fold. It keeps its full text.

65. **Scroll does the zooming; the 1,000-dot section follows the scroll continuously and gains a fourth step.**
   - **Dot globe:** MapLibre's cooperative gestures ("use ⌘ + scroll to zoom") are off, and so is wheel zoom, so the mouse wheel always scrolls the page. The page scroll itself zooms in three stops: the whole globe, then Africa, then the African country with the most dots. That country is worked out from the data, not hand-picked; today it is Nigeria, with 1,675 dots, about 168 million people. A derived caption names it. Afterwards the reader explores by drag, pinch, double-click or + / −.
   - **"Scale of exposure" (1,000 dots):** the dots now sit wherever the scroll puts them between stages, staggered by column, instead of playing a timed animation. Scrolling back reverses them. A fourth step fades the clean-fuel dots and regroups the 254 polluting-fuel dots, larger and glowing, into one block per fuel, labelled with fuel glyphs and counts. Its caption is worked out from the data ("214 of them burn wood & biomass: about 1.72 billion people…"). The evidence tags and the caveat stay.
   
   Still one 2D canvas, redrawn only when the scroll moves, with no animation loop and no new WebGL. Phones and reduced-motion users get each stage stacked, unpinned.

66. **Pre-recording QA pass: fixes from a full sweep of the live site.** Every page was checked at 1456px and at 390px, along with the look-ups, nav menus, simulator, strategy switching and CSV export.
   - **A missing headcount is no longer a silent zero in allocations.** Need-based rules split units by people without clean cooking. A selected country with no such count (today Cook Islands, which has a WHO share but no population figure) used to get "0 u" with no explanation. It is now flagged with `need_missing` and listed in `summary.not_sized`, and shown as "not sized" on /allocate and /scenarios. A note explains why, and the CSV leaves units blank with a reason. The split itself is unchanged: no share is invented, and the units go to the other selected countries. A test covers this.
   - **The Evidence page documents the kitchen simulator.** It covers the model and its sources (WHO HOMES, WHO 2014, Johnson et al. 2011), the evidence class of each output, the paper's stated error, and both reproduction tables, loaded live from `/api/kitchen`. Validation status now says that matching published results shows the code matches its sources, not that the model predicts real kitchens.
   - **Phone layout:** /equity and /evidence were wider than a 390px screen, at 570px and 463px. The cause was grid columns sized by wide tables. The grids now use `minmax(0,1fr)` tracks, and the wide tables scroll inside their own box.
   - **Tab titles:** country profiles read "<Country> — Hearth" and the country index reads "Countries — Hearth".

67. **Charcoal gets its own evidence on "what's in the smoke".** Before, charcoal showed only the general combustion statement for all five compounds, and its carbon-monoxide risk was listed as unverified. Four peer-reviewed sources, each read from its PubMed abstract on 2026-12-31, now back charcoal-specific marks for PM2.5, CO and PAHs:
   - **Shupler et al. 2024 (CLEAN-Air(Africa)):** measured 24-hour kitchen CO and PM2.5. The Kenya and Ghana results are both shown, because they differ.
   - **Titcombe & Simcik 2011:** personal PM2.5 and PAH exposure in a Tanzanian pilot. It had 3 people per fuel, and the text says so.
   - **Ojima 2011:** CO generated by burning charcoal.
   - **El Sayed & Tamim 2014:** indoor charcoal was the leading cause of CO poisoning cases at one Beirut emergency department.

   Formaldehyde and benzene stay "general", because no charcoal-specific source was checked for them, and the unverified list now says so. Charcoal is shown as lower than open wood fires where the sources say it is, and never as clean.

68. **"What the smoke costs" replaces the plain deaths and money block on the home page.** The figures and sources are WHO's and SEforALL's, as before; only the presentation changed.
   - **Deaths, as a scroll section.** One square is 10,000 deaths, rounded to the nearest square: 290 for household air (2021), of which 31 are children under five, and 450 for outdoor air (2023). Scrolling builds the household column, lights the children's squares, then raises the outdoor column beside it. The deaths now carry the **modeled** tag they were missing, and the note that the years differ is kept.
   - **Money, as a bar chart on one linear axis.** Commitments of USD 309 million (2020) and USD 27 million (2022) are shown against the USD 8 billion a year needed. The caveat that these measure different things is kept. The headline "91% fall" is marked **derived**.
   - **Rendering.** It is a single 2D canvas, redrawn only when the scroll moves, with no animation loop and no WebGL. Phones and reduced-motion users get the stages stacked, in their final state.

69. **Home-page order and loading.**
   - "How it works" moved up, to just after "Who is not on a path". The same explainer is also at the foot of the Allocate page, where a link under the header jumps to it. It explains the ranking, so it belongs with the allocation tool rather than on the At home page.
   - The 1,000-dot section no longer shows "Computing from the data…" while the API starts up (a cold serverless start can take a few seconds). Until the data arrives, it shows stage 0, the plain grey grid, which needs no data, at the section's full height. The page therefore neither says "loading" nor jumps. No number is shown until it comes from the API.
   - "Who is not on a path" is no longer a pinned scroll. It is one still figure in its final state, with all its captions, at the owner's request.

70. **A language dropdown, by machine translation.** At the owner's request, the top bar has a dropdown that translates the site with Google Translate's website widget.
   - **Languages.** English first, then the other official languages in the site's own ranking (/api/languages: French, Arabic, Portuguese, Spanish). After those come the main languages of the largest countries outside that ranking: Chinese, Bengali, Amharic, Hindi, Urdu, Swahili, Hausa, Indonesian, Burmese and Pashto. Each is named in its own language.
   - **Privacy.** Nothing is sent to Google until a reader picks a language other than English. Only then does the script load. Choosing English clears the choice and the script is not loaded again.
   - **Honesty.** The translations are machine-made and unreviewed. While one is active, a notice stays on screen: "machine translation by Google, not reviewed. Check any figure against the English page", with a one-click way back to English. The brand name is never translated.
   - **Robustness.** Google rewrites text in place, which can make React throw when it later updates that text. A standard guard on removeChild and insertBefore is installed, but only while a translation is active. In a Swahili test, a full home-page scroll, a client-side page change and the At home fuel picker raised no errors.
   - The hand-written French stays behind `FRENCH_ENABLED` (item 46), so French readers also get the machine translation.

71. **Renamed to Hearth.** The project is now called Hearth, not AirAware. The site (titles, logo wordmark, copy, CSV file names), the Python package (`backend/hearth`, so the pipeline runs with `python -m hearth.pipeline.build`), the Vercel service names, the tests and these docs all use the new name. Earlier entries in this file were updated to the new name as well. Git history keeps the old name, and so did three things only the owner can change:
   - the GitHub repository, since renamed by the owner to `potenty/hearth`; the Evidence page links there now;
   - the Vercel project and its address (use-airaware.vercel.app);
   - the local folder.

   Saved browser preferences used `airaware:` keys and now use `hearth:` keys, so returning visitors start from the defaults once.

72. **What's in the smoke: what it does to the body, and wood measured.** A new section splits WHO's 2.9 million household-air-pollution deaths (2021) by cause (heart disease 32%, stroke 23%, lower respiratory infection 21%, COPD 19%, lung cancer 6%; WHO's rounding sums to 101%), with WHO's per-disease attributable shares as notes, labelled as a different measure. Bars are drawn to their true percentage, not scaled to the largest. Beside it, WHO's statements on women and children. Wood, which had no fuel-specific lines, now carries the Tanzanian pilot's open-fire measurements (Titcombe & Simcik 2011) and the Haryana chulha benzene finding (Fleming et al. 2018); its PM2.5 and PAH cells become fuel-specific. All from sources the page already cited; the WHO fact sheet was re-read 2027-01-02. Descriptive only, not scored.

## Not done / next
- Playwright end-to-end tests (not added, to avoid downloading browser binaries without asking).
- prefers-reduced-motion was verified in code paths (no pinning, static single particle frame, CSS overrides), not by toggling the OS setting.
- DHS subnational integration, cost data, and expert review of weights and thresholds.
