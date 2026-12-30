# Off-track analysis: results

Produced by `run.py` exactly as specified in `PRESPECIFICATION.md`. The specification was committed
first, in `e9ff1c6`. Data: WHO GHO clean-fuel series, 2000–2024, published by WHO on 8 May 2026.

Evidence class: **derived**. These are projections of WHO's modelled estimates, not forecasts.
Each extends a country's own 2000–2024 trajectory and builds in no policy change.

## Denominators

| Group | Countries | People without clean cooking, 2024 |
|---|---|---|
| All countries with a WHO estimate | 194 | |
| Already at ≥95% clean (excluded, not counted as on track) | 91 | ≈20M |
| Projected | 103 | ≈1.97 billion |

## Trend direction (linear slope, 2000–2024, among the 103)

| Direction | Countries |
|---|---|
| Positive (> +0.1 pp/yr) | 86 |
| Flat | 13 |
| Negative | 4 |

## H1: no path to 95% clean cooking this century

| Method | Countries | People, 2024 |
|---|---|---|
| **Logistic (primary)** | **31** | **≈471M** |
| Linear | 46 | ≈908M |
| Log-linear deficit | 70 | ≈1.48bn |
| *Spread across methods* | *31–70* | *≈0.47–1.48bn* |

Within the primary method:

| Variant | Countries |
|---|---|
| Fitted to WHO's upper-bound path | 29 |
| Fitted to WHO's lower-bound path | 45 |
| Fitted to 2015–2024 only | 27 (linear 40, log-deficit 59) |
| At a 99% threshold | 50 |

Eight countries have **no projected date at current rate** under the primary method, because
their trend is flat or falling. Not pre-specified, but derived from the pre-specified outputs:
**29 countries, ≈454M people, have no path this century under all three methods.**

## H2: off track for 2030

| Method | Countries off track (of 103) | On track | People off track |
|---|---|---|---|
| **Logistic (primary)** | **94** | 9 | ≈1.93bn |
| Linear | 82 | 21 | ≈1.77bn |
| Log-linear deficit | 98 | 5 | ≈1.97bn |

## Properties of the methods, read from these results

- **The logistic method is the most optimistic about countries starting near zero, and the log-deficit method the most pessimistic.** An S-curve speeds up once a country leaves the floor, while a constant-percentage cut in the deficit slows down as the deficit shrinks. That is why H1 spreads from 31 to 70.
  - The primary method was fixed before the results were seen, and it gives the **lowest** H1. The headline is therefore the conservative end of the range, not a figure selected for drama.
- **The linear method passes 95% within a year for countries near the top**, such as Indonesia (2024: 90%; linear fit reaches 95% in 2025). A straight line fitted to an S-curve overshoots its end. This is why linear finds more countries on track for 2030 (21 against 9).
- **WHO publishes whole percentages.** A country at 1–2% has a stepped series, and one extra point changes the fitted slope a lot.
  - The fits are poorest for these countries (logistic R² 0.04–0.14 for Guinea-Bissau, Mali, Liberia).
  - Their "after 2100" or "2087–2091" status is a coarse reading of a near-zero trend, not a precise date.
- **Window sensitivity is real at the 2100 boundary.** 16 of the 103 change H1 status between the full and the 2015–2024 fits, in both directions, for a net change from 31 to 27. For example:
  - Senegal's series fell from 37% to 29% and then rose to 39% since 2018. Full series: no projected date. Recent decade: 2091.
  - Sudan and Afghanistan slowed recently, and move the other way.
- **WHO bounds.** The range of projected years from the bound paths is wide. For DR Congo, the upper path gives 2270 and the lower path never arrives. The country count moves only from 29 to 45, because most H1 countries are far from 95% on any path.

## What is robust

- Under every method, most countries not already at 95% miss 2030: **82–98 of 103**.
- **29 countries**, holding about 454M people without clean cooking, have no path this century under all three methods. That core is robust to the choice of method. It is sensitive to the window for a handful of countries near the boundary.
- The primary-method headline is **31 countries, ≈471M people**, with a between-method spread of **31–70 countries**.

## Files

- `results/projections.csv`: per country, every method, bound-path fits, sensitivities, labels. Years after 2100 are blank, with the label "after 2100".
- `results/summary.json`: H1–H3 by method, with denominators.
