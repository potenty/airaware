# AirAware

Decision-support for household air pollution and clean cooking: where exposure, vulnerability and access gaps overlap,
how different allocation strategies would prioritise countries, and who conventional strategies overlook.

Country-level only. Every number is labelled **observed**, **modeled**, **derived** or **hypothetical**. Missing data is shown,
never treated as zero. No costs, health outcomes or uncertainty intervals are invented. Allocations use abstract resource
units because no comparable cost data exist.

## Run it

```bash
# backend (Python 3.12)
cd backend
python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt   # runtime + pipeline + tests
.venv/bin/python -m airaware.pipeline.build          # uses cached raw data; add --refresh to re-download
.venv/bin/uvicorn airaware.api.app:app --port 8000

# frontend (Node 22+)
cd frontend
npm install
npm run dev -- --port 3210                           # in development, proxies /api/* to the API on 127.0.0.1:8000
```

Open http://localhost:3210.

## Pages

| Route | Page |
|---|---|
| `/at-home` | For households: fuel checker (WHO classification), one kitchen simulated with WHO's single-zone model, two countries side by side, a message to pass on |
| `/` | Hero with country look-up, two kinds of air (outdoor scale, deaths, finance), dot globe, off-track finding, links & CSV note, the smoke, how it works, global numbers, trends, map, overlooked countries, signals |
| `/off-track` | Countries not converging on clean cooking (groups, never per-country years) |
| `/atlas` | Geographic atlas: 30 layers in 6 groups (28 available, 2 shown as unavailable), year slider, fixed/quantile classes, table view, CSV |
| `/country`, `/country/[iso3]` | Regional intelligence profiles |
| `/equity` | Vulnerability intersections, overlooked countries, strategy comparison, explainability, sensitivity |
| `/allocate` | Allocation engine |
| `/scenarios` | Scenario laboratory (2–4 scenarios side by side) |
| `/breathing` | What polluting fuels emit and what each species does, every claim cited (descriptive, not scored) |
| `/evidence` | Datasets, methodology, data quality, missing-data diagnostic, what is unavailable, related tools |

## Tests

```bash
cd backend && .venv/bin/python -m pytest -q     # 57 tests: data foundation, normalisation, scoring, allocation, engine, API, dots, off-track
cd frontend && npm test                          # 13 tests: formatting, scales, layers, numeric contrast
cd frontend && npm run contrast                  # prints every text/surface contrast ratio
cd frontend && npx tsc --noEmit && npx eslint . && npx next build
```

Passing tests means the software does what it says. It is **not** scientific validation of the prioritisation
method. See `/evidence#validation`.

## Layout

- `backend/airaware/ingest`: cached, checksummed downloads (WHO GHO, World Bank WDI, Natural Earth).
- `backend/airaware/pipeline`: harmonisation into `data/processed/` (observations, countries, boundaries, manifest, quality).
- `backend/airaware/analytics`: panel, normalisation, scoring, engine, allocation, sensitivity, explanations, scenarios, alerts, vulnerability, profiles.
- `backend/airaware/api`: FastAPI.
- `frontend/`: Next.js 16 (App Router), Tailwind 4, MapLibre GL 6, custom SVG charts, WebGL particle field.
- `docs/AUDIT.md`: initial audit. `docs/DECISIONS.md`: every judgement call, flagged.
