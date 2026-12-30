# Off-track analysis: pre-specification

Written and committed **before any projection was computed**. The commit that adds this file
comes before the commit that adds `run.py` output. The only thing inspected beforehand was the
data's schema:
- 194 countries;
- `clean_share_total` for every year 2000–2024;
- WHO low and high bounds present for every row;
- values in [0, 100].

No trend, slope or projected year was looked at.

## Question

For each country, at the rate implied by its own 2000–2024 WHO series, when does the share of the
population primarily relying on clean cooking fuels and technologies (SDG 7.1.2,
`PHE_HHAIR_PROP_POP_CLEAN_FUELS`, total) reach near-universal access? Is that before or after
2030? Is there any such year this century?

## Definitions (fixed now)

- **Series.** WHO GHO `clean_share_total`, central estimate, 2000–2024 inclusive (25 points). These
  are modelled estimates, not measurements; that is noted in every output.
- **Threshold for "universal access".** 95% clean share.
  - A logistic curve approaches 100% but never reaches it. Every method has to cross the same
    finite line, so all methods use 95%.
  - Sensitivity, reported but never the headline: the same analysis at 99%.
- **Already there (excluded from projection).** 2024 central estimate ≥ 95%.
  - These countries are listed as "already at ≥95%". They are **not** counted as on track and are
    not in the denominator of any on-track or off-track share.
- **Projected year.** The first year t > 2024 at which the fitted curve reaches the threshold,
  rounded up to a whole year.
- **No projected date at current rate.** A method whose fitted trend does not rise gives no finite
  year. That is never replaced by a large number.
- **Reporting cap.** A finite year after 2100 is reported as "after 2100", and is counted with "no
  path this century".

## Methods (all fitted by ordinary least squares, numpy only; no scipy)

Each method is fitted to the 25 annual points, with x = year − 2000.

1. **PRIMARY — logistic (logit-linear).**
   - Fit `logit(p/100) = a + b·x`. This is logistic growth with its ceiling fixed at 100%, the
     natural form for a bounded share that rises along an S-curve.
   - p is clipped to [0.5, 99.5] before the transform.
   - b ≤ 0 means no projected date.
2. **Linear (percentage points per year).**
   - Fit `p = a + b·x`. This is "the current rate" read literally.
   - b ≤ 0 means no projected date.
3. **Log-linear on the deficit.**
   - Fit `ln(100 − p) = a + b·x`, with 100 − p clipped to ≥ 0.5. This says the deficit shrinks by
     a constant percentage each year.
   - It crosses 95% when the fitted deficit reaches 5. b ≥ 0 means no projected date.

The primary method was chosen because it is the only one of the three built for a quantity that
is bounded at both ends. It is **not** chosen by its results, and it will not be changed after
results are seen. All three are reported side by side.

**Recent-rate sensitivity (pre-specified).** The same three methods are fitted to 2015–2024 only.
This tests whether "current rate" means the recent decade rather than the full series. It is
reported, but it is not the headline.

## Trend direction

Direction is classified by the linear slope b over 2000–2024 (percentage points per year):

| Class | Rule |
|---|---|
| positive | b > +0.1 |
| flat | −0.1 ≤ b ≤ +0.1 |
| negative | b < −0.1 |

The ±0.1 percentage-point band is fixed now. At +0.1 pp/yr, closing a 45-point gap takes 450
years, so anything inside the band is flat for policy purposes.

OLS standard errors are **not** used for classification. WHO's annual values are smoothed model
output, so successive years are strongly autocorrelated, and nominal standard errors would
overstate precision.

## Uncertainty

The WHO interval is carried through by fitting the primary method separately to the published
lower-bound path and the upper-bound path. This gives a projected-year range: the year from the
upper path to the year from the lower path. That range is described as **"the range from WHO's
bounds"**, not as a confidence interval. WHO's bounds are pointwise, so a country's whole path
need not lie on either one.

## Headline figures (defined now, computed once)

- **H1. No path to near-universal access this century.** Countries not already at ≥95% whose
  **primary** projection is "no projected date" or "after 2100".
  - Reported with the same count under each other method; the spread is the minimum to maximum
    across the three methods.
  - Also reported: the count under the lower-bound and upper-bound fits.
- **H2. Off track for 2030.** Countries not already at ≥95% whose primary projected year is
  after 2030, or who have no projected date.
- **H3. People behind H1 and H2.** People without clean cooking in 2024 in those countries:
  (100 − 2024 clean share) / 100 × World Bank 2024 population. This is the site's existing
  `people_without`. It is derived, and labelled so.
- **Denominators** are always stated: the number of countries projected, i.e. 194 minus those
  already ≥95%.

## What this is and is not

Each projection extends that country's own observed 2000–2024 trajectory. It is not a forecast:
it builds in no policy, price or programme change. That is the point of the method, since it
measures where each country's own trend leads.

## Outputs

All outputs go in `backend/analysis/off_track/results/`. No existing results are overwritten.
- `projections.csv`: one row per country, with every method, the bound fits, the sensitivity runs
  and the direction class.
- `summary.json`: H1–H3 per method, plus the denominators.
