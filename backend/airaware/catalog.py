"""Dataset registry and indicator catalog.

This module is the single source of truth for *what* every number in AirAware
is: its source, unit, evidence class and direction. Nothing here is data —
values only ever come from the ingested source files.

Evidence classes (shown throughout the UI):
  observed      – a value reported by the publisher from direct measurement,
                  surveys or administrative records (e.g. GDP, survey poverty).
  modeled       – a publisher's model-based estimate (e.g. WHO fuel estimates,
                  UN population estimates). Often fills years without surveys.
  derived       – computed by AirAware from the above (normalised indices,
                  gaps, trends, priority scores).
  hypothetical  – the output of a user-configured scenario (allocations).
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Literal

EvidenceClass = Literal["observed", "modeled", "derived", "hypothetical"]

GHO_BASE = "https://ghoapi.azureedge.net/api"
WB_BASE = "https://api.worldbank.org/v2"


@dataclass(frozen=True)
class Source:
    id: str
    name: str
    publisher: str
    url: str
    api: str
    coverage: str
    temporal: str
    methodology: str
    limitations: list[str]
    license: str
    citation: str


SOURCES: dict[str, Source] = {
    s.id: s
    for s in [
        Source(
            id="who_hhe",
            name="WHO Global Household Energy Database — cooking fuel estimates",
            publisher="World Health Organization (Global Health Observatory)",
            url="https://www.who.int/data/gho/data/themes/air-pollution/household-air-pollution",
            api=f"{GHO_BASE}/PHE_HHAIR_PROP_POP_CLEAN_FUELS (and related PHE_HHAIR_* codes)",
            coverage="Country level, ~190 countries; urban / rural / total; six fuel categories",
            temporal="Annual modeled series (clean/polluting: 2000–2024; by fuel type: 1990 onward)",
            methodology=(
                "WHO compiles nationally representative household surveys and censuses into the "
                "Household Energy Database, then estimates annual fuel use with a Bayesian hierarchical "
                "model, the Global Household Energy Model (Stoner et al., 2020). Values for years without a survey are model outputs, "
                "not observations. WHO publishes low/high uncertainty intervals (written as \"[UI 70-77]\" on its indicator page) without stating a confidence level; AirAware keeps them and labels them \"WHO uncertainty interval\"."
            ),
            limitations=[
                "Modelled between and after surveys: WHO's model fills the years with no survey, which is why "
                "every value carries WHO's uncertainty interval.",
                "Counts primary reliance, as SDG 7.1.2 defines it: a household using several fuels (stove "
                "stacking) is counted by its main one. See Scope on the Evidence page.",
                "Fuel reliance is the exposure measure that exists for every country; household PM2.5 is "
                "measured in individual studies, not published as an open country series.",
                "Where household energy surveys are sparse, mostly in high-income countries, the model sits at "
                "or near 100% with wide intervals.",
                "Country level, where clean-cooking targets are set; subnational estimates need survey "
                "microdata (see Roadmap).",
            ],
            license="CC BY-NC-SA 3.0 IGO (WHO default data policy)",
            citation=(
                "Stoner O, Shaddick G, Economou T, et al. Global Household Energy Model: a multivariate "
                "hierarchical approach to estimating trends in the use of polluting and clean fuels for "
                "cooking. J R Stat Soc Ser C (2020), doi:10.1111/rssc.12428 (arXiv:1901.02791); "
                "WHO Global Health Observatory."
            ),
        ),
        Source(
            id="who_hap_bod",
            name="WHO household air pollution attributable burden",
            publisher="World Health Organization (Global Health Observatory)",
            url="https://www.who.int/data/gho/data/themes/air-pollution/household-air-pollution",
            api=f"{GHO_BASE}/AIR_52",
            coverage="Country level, both sexes, all attributable causes",
            temporal="Single reference year (as published)",
            methodology=(
                "Comparative risk assessment: modeled exposure (from fuel use) combined with exposure–"
                "response functions and cause-specific mortality estimates. Age-standardised rate per "
                "100,000 population. WHO publishes uncertainty intervals."
            ),
            limitations=[
                "Modeled from the same fuel-use estimates used elsewhere — combining it with fuel reliance "
                "in a composite would double count exposure, so AirAware shows it as context only.",
                "Attributable burden is a counterfactual model quantity, not a count of observed deaths.",
            ],
            license="CC BY-NC-SA 3.0 IGO (WHO default data policy)",
            citation="WHO Global Health Observatory, indicator AIR_52.",
        ),
        Source(
            id="who_uhc",
            name="UHC Service Coverage Index (SDG 3.8.1)",
            publisher="World Health Organization (Global Health Observatory)",
            url="https://www.who.int/data/gho/data/themes/topics/service-coverage",
            api=f"{GHO_BASE}/UHC_INDEX_REPORTED",
            coverage="Country level, ~195 countries",
            temporal="2000–2023",
            methodology=(
                "Composite 0–100 index of 14 tracer indicators of essential health service coverage "
                "(reproductive/maternal/child health, infectious disease, NCDs, service capacity)."
            ),
            limitations=[
                "A composite with imputation for missing tracer indicators.",
                "Measures service coverage, not physical distance to care.",
            ],
            license="CC BY-NC-SA 3.0 IGO (WHO default data policy)",
            citation="WHO Global Health Observatory, indicator UHC_INDEX_REPORTED.",
        ),
        Source(
            id="wb_wdi",
            name="World Development Indicators",
            publisher="World Bank (compiling UN WPP, UN IGME, PIP, SDG7 and ICP data)",
            url="https://databank.worldbank.org/source/world-development-indicators",
            api=f"{WB_BASE}/country/all/indicator/{{code}}?format=json",
            coverage="Country level, ~217 economies",
            temporal="Annual; coverage varies by indicator (poverty is sparse)",
            methodology=(
                "WDI republishes indicators from their primary compilers. Population and age structure "
                "are UN World Population Prospects estimates; under-5 mortality is UN IGME modeled "
                "estimates; poverty headcounts come from household surveys via the Poverty and "
                "Inequality Platform; electricity access from the SDG7 electrification dataset."
            ),
            limitations=[
                "Poverty headcounts exist only in survey years; AirAware uses the most recent value "
                "within a look-back window and shows its year.",
                "WDI does not publish uncertainty intervals for these series.",
                "Poverty line ($3.00/day, 2021 PPP) changed in 2025; older vintages are not comparable.",
            ],
            license="CC BY 4.0",
            citation="World Bank, World Development Indicators.",
        ),
        Source(
            id="naturalearth",
            name="Natural Earth Admin-0 Countries (1:50m)",
            publisher="Natural Earth",
            url="https://www.naturalearthdata.com/downloads/50m-cultural-vectors/",
            api="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson",
            coverage="Global country polygons",
            temporal="Current boundaries (de facto)",
            methodology="Generalised 1:50m boundaries, further simplified by AirAware for web display.",
            limitations=[
                "Boundaries are de facto and generalised; they do not imply endorsement.",
                "Areas without a matching statistical unit (e.g. Somaliland, N. Cyprus, Kosovo where "
                "absent from WHO data) are shown as 'not separately reported'.",
            ],
            license="Public domain",
            citation="Natural Earth. Free vector and raster map data @ naturalearthdata.com.",
        ),
    ]
}


@dataclass(frozen=True)
class Indicator:
    id: str
    label: str
    short: str
    unit: str
    source_id: str
    source_code: str
    evidence: EvidenceClass
    category: str  # exposure | population | socioeconomic | health | access | infrastructure
    description: str
    higher_is: Literal["worse", "better", "neutral"] = "neutral"
    has_interval: bool = False
    notes: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


VINTAGE_NOTE = (
    "Published by WHO as a separate model vintage (1990–2023) from the clean-fuel series (2000–2024). "
    "The two can differ by several percentage points for some countries, so AirAware uses this series "
    "only for the fuel-type breakdown and never mixes it into scores."
)


def _fuel(fuel: str, label: str, area: str, area_label: str, clean: bool) -> Indicator:
    return Indicator(
        id=f"fuel_{fuel}_{area}",
        label=f"Primary reliance on {label} for cooking ({area_label})",
        short=f"{label} ({area_label})",
        unit="% of population",
        source_id="who_hhe",
        source_code=f"PHE_HHAIR_PROP_POP_CATEGORY_FUELS[{fuel.upper()},{area.upper()}]",
        evidence="modeled",
        category="exposure",
        description=f"Share of the {area_label} population whose primary cooking fuel is {label}.",
        higher_is="better" if clean else "worse",
        has_interval=True,
        notes=[VINTAGE_NOTE],
    )


FUELS = [
    # (code, label, is_clean)
    ("biomass", "wood & other biomass", False),
    ("charcoal", "charcoal", False),
    ("coal", "coal", False),
    ("kerosene", "kerosene", False),
    ("gas", "gas (LPG / natural gas / biogas)", True),
    ("electricity", "electricity", True),
]
AREAS = [("total", "total"), ("urban", "urban"), ("rural", "rural")]

INDICATORS: dict[str, Indicator] = {}


def _add(ind: Indicator) -> None:
    INDICATORS[ind.id] = ind


for area, area_label in AREAS:
    _add(Indicator(
        id=f"clean_share_{area}",
        label=f"Primary reliance on clean cooking fuels & technologies ({area_label})",
        short=f"Clean cooking access ({area_label})",
        unit="% of population",
        source_id="who_hhe",
        source_code=f"PHE_HHAIR_PROP_POP_CLEAN_FUELS[{area.upper()}]",
        evidence="modeled",
        category="access",
        description=(
            "Share of people whose primary cooking fuel/technology is clean at point of use "
            "(electricity, LPG, natural gas, biogas, solar, alcohol fuels). SDG indicator 7.1.2."
        ),
        higher_is="better",
        has_interval=True,
    ))
    _add(Indicator(
        id=f"polluting_share_{area}",
        label=f"Primary reliance on polluting cooking fuels & technologies ({area_label})",
        short=f"Polluting fuel reliance ({area_label})",
        unit="% of population",
        source_id="who_hhe",
        source_code=f"PHE_HHAIR_PROP_POP_POLLUTING_FUELS[{area.upper()}]",
        evidence="modeled",
        category="exposure",
        description=(
            "Share of people whose primary cooking fuel is polluting (wood, crop waste, dung, "
            "charcoal, coal, kerosene). A proxy for household air-pollution exposure — not a "
            "measurement of indoor air quality."
        ),
        higher_is="worse",
        has_interval=True,
        notes=[VINTAGE_NOTE],
    ))
    for code, label, clean in FUELS:
        _add(_fuel(code, label, area, area_label, clean))

_add(Indicator(
    id="polluting_pop",
    label="People relying primarily on polluting cooking fuels",
    short="People using polluting fuels",
    unit="million people",
    source_id="who_hhe",
    source_code="PHE_HHAIR_POP_POLLUTING_FUELS[TOTL]",
    evidence="modeled",
    category="population",
    description="WHO estimate of the number of people whose primary cooking fuel is polluting.",
    higher_is="worse",
    has_interval=True,
    notes=[VINTAGE_NOTE],
))
_add(Indicator(
    id="clean_pop",
    label="People relying primarily on clean cooking fuels",
    short="People using clean fuels",
    unit="million people",
    source_id="who_hhe",
    source_code="PHE_HHAIR_POP_CLEAN_FUELS[TOTL]",
    evidence="modeled",
    category="population",
    description="WHO estimate of the number of people whose primary cooking fuel is clean.",
    higher_is="better",
    has_interval=True,
    notes=[VINTAGE_NOTE],
))
_add(Indicator(
    id="hap_death_rate",
    label="Household air pollution attributable death rate (age-standardised)",
    short="HAP-attributable death rate",
    unit="per 100,000 population",
    source_id="who_hap_bod",
    source_code="AIR_52[SEX_BTSX,GHE000000]",
    evidence="modeled",
    category="health",
    description=(
        "WHO comparative-risk-assessment estimate of deaths attributable to household air pollution, "
        "all attributable causes, both sexes, age-standardised. Context only — not used in "
        "priority scores (it is modeled from fuel use, so including it would double count exposure)."
    ),
    higher_is="worse",
    has_interval=True,
))
_add(Indicator(
    id="uhc_index",
    label="UHC service coverage index",
    short="Health service coverage",
    unit="index (0–100)",
    source_id="who_uhc",
    source_code="UHC_INDEX_REPORTED",
    evidence="modeled",
    category="health",
    description="Coverage of essential health services (SDG 3.8.1). Lower values indicate weaker access to care.",
    higher_is="better",
))

WB_INDICATORS = [
    # id, code, label, short, unit, evidence, category, higher_is, description
    ("population", "SP.POP.TOTL", "Population, total", "Population", "people", "modeled", "population", "neutral",
     "UN World Population Prospects mid-year estimate."),
    ("rural_pct", "SP.RUR.TOTL.ZS", "Rural population", "Rural population", "% of population", "modeled",
     "population", "worse", "UN World Urbanization Prospects estimate; national definitions of 'rural' differ."),
    ("pop_0_14_pct", "SP.POP.0014.TO.ZS", "Population aged 0–14", "Children aged 0–14", "% of population",
     "modeled", "population", "worse", "Young children are among the most exposed to cooking smoke."),
    ("u5_mortality", "SH.DYN.MORT", "Under-5 mortality rate", "Under-5 mortality", "per 1,000 live births",
     "modeled", "health", "worse", "UN IGME estimate. A general marker of child health vulnerability, not specific to air pollution."),
    ("poverty_300", "SI.POV.DDAY", "Poverty headcount at $3.00/day (2021 PPP)", "Extreme poverty",
     "% of population", "observed", "socioeconomic", "worse",
     "Survey-based share of people living below $3.00 a day. Only available in survey years."),
    ("gdp_pc_ppp", "NY.GDP.PCAP.PP.KD", "GDP per capita, PPP (constant 2021 int. $)", "GDP per capita (PPP)",
     "constant 2021 international $", "observed", "socioeconomic", "better",
     "Average economic output per person; used as an affordability/market-readiness proxy."),
    ("electricity_access", "EG.ELC.ACCS.ZS", "Access to electricity", "Electricity access", "% of population",
     "modeled", "infrastructure", "better", "SDG 7.1.1. Enables electric cooking and indicates grid reach."),
    ("electricity_access_rural", "EG.ELC.ACCS.RU.ZS", "Access to electricity, rural", "Rural electricity access",
     "% of rural population", "modeled", "infrastructure", "better", "SDG 7.1.1, rural population."),
    ("pop_density", "EN.POP.DNST", "Population density", "Population density", "people per km² of land",
     "modeled", "population", "neutral", "FAO/WB estimate."),
]
for iid, code, label, short, unit, ev, cat, hi, desc in WB_INDICATORS:
    _add(Indicator(id=iid, label=label, short=short, unit=unit, source_id="wb_wdi", source_code=code,
                   evidence=ev, category=cat, description=desc, higher_is=hi))


def sources_as_dicts() -> list[dict]:
    return [asdict(s) for s in SOURCES.values()]
