# AirAware: initial audit

## Repository at start
An empty repository (one README line). Everything was built from scratch: a Python analytical engine plus FastAPI
(`backend/`), and a Next.js frontend (`frontend/`).

## Datasets: what is available openly
| Need in spec | Source used | Coverage | Notes |
|---|---|---|---|
| Clean-cooking access (total/urban/rural) | WHO GHO `PHE_HHAIR_PROP_POP_CLEAN_FUELS` | ~190 countries, 2000–2024 | Modeled, with WHO uncertainty intervals. **Canonical series.** |
| Fuel mix (biomass, charcoal, coal, kerosene, gas, electricity) | WHO GHO `PHE_HHAIR_*` fuel types | 1990–2023 | Older model vintage; can differ from the clean-fuel series by up to ~33 pp. Used descriptively only. |
| HAP-attributable deaths | WHO GHO `AIR_52` | 2023 only (rates) | Context only: modeled from the same fuel data, so scoring it would double-count exposure. |
| Health-system access | WHO UHC service coverage index | ~2000–2021 | 3-year look-back. |
| Population, rurality, children, under-5 mortality, poverty, GDP pc, electricity, density | World Bank WDI | 1990–2024 | Poverty is $3.00/day (2021 PPP), from survey years only, 10-year look-back. |
| Boundaries | Natural Earth 50m admin-0 | 220 matched geographies | Somaliland, N. Cyprus and Siachen stay unmatched (no statistics). Antarctica removed. |

## Not available, and shown as unavailable
- **Intervention / programme coverage**: no openly licensed, globally comparable dataset exists. It is listed as an unavailable layer and never substituted.
- **Intervention costs**: none comparable, so AirAware allocates abstract units.
- **Household PM2.5 exposure** as an open country series: not published openly; fuel reliance is the exposure proxy.
- **Subnational data**: the DHS/MICS APIs have regional cooking indicators for some countries, but they are not integrated. Everything is national.

## Data-access limits
- Unauthenticated public REST APIs (WHO GHO OData, World Bank v2). Responses are cached with URL, time and sha256, so builds are reproducible offline.
- Competitor tools were first described from knowledge. They were checked against each project's own pages on 2026-12-28, corrected, and cited on the Evidence page.

## Architecture
```
ingest (cached HTTP) → pipeline/build (harmonise, checks, manifest, quality)
  → data/processed/*.parquet|geojson|json
  → analytics (panel → pillars → strategies → ranks → allocation/sensitivity/explain/scenarios)
  → FastAPI (/api/*) → Next.js client pages (proxied /api)
```
All analytical logic is in Python. The frontend only renders API results.

## Capabilities delivered
- Five strategies (population-, exposure-, feasibility-, equity-first, balanced with adjustable weights). Each is transparent and normalised, with per-pillar contributions, missing-data ranges and data-generated explanations.
- Allocation of hypothetical units under three rules, with optional people-per-unit caps (water-filling) and unallocated units reported.
- Three kinds of sensitivity: seeded Dirichlet weight perturbation, WHO-interval data uncertainty, and one-at-a-time weight changes.
- Vulnerability intersections with tri-state flags (unknown ≠ no) and adjustable thresholds.
- Overlooked-country detection, scenario comparison with threshold-gated narrative, and computed alerts.
- Seven pages, an atlas with 30 layers (28 available, 2 shown as unavailable), CSV export everywhere results are tabular.

## Key assumptions (details in DECISIONS.md)
- Deficit = 100 − WHO clean-fuel share; people without = deficit × UN population.
- Eligibility floor is a 10% deficit by default (89 countries, ~98% of people without clean cooking).
- Weights are illustrative, not validated.
