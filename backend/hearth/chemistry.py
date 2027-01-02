"""'What you're actually breathing': emissions from polluting household fuels.

Descriptive reference content, NOT an input to any score. Every claim carries a source id
from SOURCES, and each source records where in it the claim was found. Sources were read
on 2026-12-28. A claim that could not be verified is stated as unverified, never estimated.

Why this is not scored: the fuel-type series it describes is an older WHO model vintage
that disagrees with the clean-fuel series (used for every score) by up to 33 points for
some countries (docs/DECISIONS.md, decision 1).
"""
from __future__ import annotations

CHECKED = "2026-12-28"

SOURCES: dict[str, dict] = {
    "who2014": {
        "short": "WHO 2014",
        "citation": "World Health Organization. WHO guidelines for indoor air quality: household fuel combustion. "
                    "Geneva: WHO; 2014. ISBN 978 92 4 154888 5.",
        "url": "https://www.who.int/publications/i/item/9789241548885",
        "read_from": "Full text PDF, https://www.afro.who.int/sites/default/files/2017-06/9789241548885_eng.pdf",
    },
    "who2010_in_2014": {
        "short": "WHO 2010, via WHO 2014 Table 2.1",
        "citation": "WHO guidelines for indoor air quality: selected pollutants (2010), guideline values as "
                    "reproduced in WHO 2014, Table 2.1 'Summary of published WHO air quality guideline values'.",
        "url": "https://www.who.int/publications/i/item/9789241548885",
        "read_from": "WHO 2014 full text, Table 2.1. The 2010 document itself was not reachable (bot check).",
    },
    "who_fs": {
        "short": "WHO fact sheet 2025",
        "citation": "World Health Organization. Household air pollution. Fact sheet, 16 December 2025.",
        "url": "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
        "read_from": "Web page; re-read 2027-01-02 for the deaths-by-disease list and the statements on children and women.",
    },
    "who_gho_712": {
        "short": "WHO GHO, SDG 7.1.2",
        "citation": "WHO Global Health Observatory. Proportion of population with primary reliance on clean fuels "
                    "and technologies for cooking (SDG 7.1.2).",
        "url": "https://www.who.int/data/gho/data/themes/air-pollution/household-air-pollution",
        "read_from": "Web page.",
    },
    "shupler2024": {
        "short": "Shupler et al. 2024",
        "citation": "Shupler M, Tawiah T, Nix E, et al. Household concentrations and female and child exposures to air "
                    "pollution in peri-urban sub-Saharan Africa: measurements from the CLEAN-Air(Africa) study. "
                    "Lancet Planet Health 2024;8(2):e95–e107. doi:10.1016/S2542-5196(23)00272-3",
        "url": "https://doi.org/10.1016/S2542-5196(23)00272-3",
        "read_from": "PubMed abstract (PMID 38331535), read 2026-12-31.",
    },
    "titcombe2011": {
        "short": "Titcombe & Simcik 2011",
        "citation": "Titcombe ME, Simcik M. Personal and indoor exposure to PM2.5 and polycyclic aromatic hydrocarbons "
                    "in the southern highlands of Tanzania: a pilot-scale study. Environ Monit Assess "
                    "2011;180(1–4):461–476. doi:10.1007/s10661-010-1799-3",
        "url": "https://doi.org/10.1007/s10661-010-1799-3",
        "read_from": "PubMed abstract (PMID 21136289), read 2026-12-31.",
    },
    "ojima2011": {
        "short": "Ojima 2011",
        "citation": "Ojima J. Generation rate of carbon monoxide from burning charcoal. Ind Health 2011;49(3):393–395. "
                    "doi:10.2486/indhealth.ms1189",
        "url": "https://doi.org/10.2486/indhealth.ms1189",
        "read_from": "PubMed abstract (PMID 21372432), read 2026-12-31.",
    },
    "elsayed2014": {
        "short": "El Sayed & Tamim 2014",
        "citation": "El Sayed MJ, Tamim H. Carbon monoxide poisoning in Beirut, Lebanon: patient's characteristics and "
                    "exposure sources. J Emerg Trauma Shock 2014;7(4):280–284. doi:10.4103/0974-2700.142762",
        "url": "https://doi.org/10.4103/0974-2700.142762",
        "read_from": "PubMed abstract (PMID 25400389), read 2026-12-31.",
    },
    "lam2012": {
        "short": "Lam et al. 2012",
        "citation": "Lam NL, Smith KR, Gauthier A, Bates MN. Kerosene: a review of household uses and their hazards "
                    "in low- and middle-income countries. J Toxicol Environ Health B 2012;15(6):396–432. "
                    "doi:10.1080/10937404.2012.710134",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3664014/",
        "read_from": "PubMed Central full text (abstract and early sections read verbatim).",
    },
    "fleming2018": {
        "short": "Fleming et al. 2018",
        "citation": "Fleming LT, Weltman R, Yadav A, et al. Emissions from village cookstoves in Haryana, India, and "
                    "their potential impacts on air quality. Atmos Chem Phys 2018;18:15169–15182. "
                    "doi:10.5194/acp-18-15169-2018",
        "url": "https://acp.copernicus.org/articles/18/15169/2018/",
        "read_from": "Open-access full text (tables not read).",
    },
    "iarc100f": {
        "short": "IARC Monographs Vol. 100F",
        "citation": "IARC Working Group. Chemical Agents and Related Occupations. IARC Monographs on the Evaluation of "
                    "Carcinogenic Risks to Humans, Volume 100F. Lyon: IARC; 2012. Volume 100 reviews the agents "
                    "classified by IARC as carcinogenic to humans (Group 1); 100F includes benzene, benzo[a]pyrene "
                    "and formaldehyde.",
        "url": "https://publications.iarc.who.int/123",
        "read_from": "IARC publication page (contents and scope statement). The per-agent evaluation chapters were not opened.",
    },
    "iarc120": {
        "short": "IARC Monographs Vol. 120",
        "citation": "IARC Working Group. Benzene. IARC Monographs on the Evaluation of Carcinogenic Risks to Humans, "
                    "Volume 120. Lyon: IARC; 2018. Updates the Volume 100F evaluation of benzene.",
        "url": "https://publications.iarc.who.int/576",
        "read_from": "IARC publication page.",
    },
    "iarc100e": {
        "short": "IARC Monographs Vol. 100E",
        "citation": "IARC Working Group. Personal Habits and Indoor Combustions. IARC Monographs on the Evaluation of "
                    "Carcinogenic Risks to Humans, Volume 100E. Lyon: IARC; 2012. Includes 'Indoor emissions from "
                    "household combustion of coal' (first evaluated in Volume 95, 2010).",
        "url": "https://publications.iarc.who.int/122",
        "read_from": "IARC publication pages for Vol. 100E and Vol. 95 (https://publications.iarc.who.int/113).",
    },
    "ntp_roc15": {
        "short": "NTP RoC, 15th ed.",
        "citation": "National Toxicology Program. Report on Carcinogens, Fifteenth Edition. Research Triangle Park, NC: "
                    "US Department of Health and Human Services; 2021. Profile: Benzene.",
        "url": "https://ntp.niehs.nih.gov/sites/default/files/ntp/roc/content/profiles/benzene.pdf",
        "read_from": "Benzene profile PDF (text extracted locally). The formaldehyde and PAH profiles use embedded fonts "
                     "that could not be read, so they are not cited.",
    },
}


def c(source: str, where: str) -> dict:
    assert source in SOURCES, source
    return {"source": source, "where": where}


# ------------------------------------------------------------------ species
SPECIES = [
    {
        "id": "pm25",
        "name": "Fine particles (PM2.5) and black carbon",
        "formula": "PM₂.₅",
        "what": "Particles small enough to penetrate deep into the lungs; black carbon is the sooty fraction.",
        "home_line": "Linked by WHO to heart disease, stroke, lung infections, COPD and lung cancer.",
        "endpoint": "Household air pollution, for which PM2.5 is WHO's principal indicator, is linked by WHO to "
                    "ischaemic heart disease, stroke, lower respiratory infection, COPD and lung cancer.",
        "guideline": "WHO guideline values reproduced in the 2014 guidelines: 10 µg/m³ annual mean, 25 µg/m³ 24-hour mean.",
        "claims": [
            c("who_fs", "Impacts on health: deaths split across IHD, stroke, lower respiratory infection, COPD, lung cancer"),
            c("who_fs", "'Black carbon (sooty particles) and methane emitted by inefficient stove combustion'"),
            c("who2014", "§2: PM2.5 and CO 'together serve as sufficient indicators of the health damaging potential'"),
            c("who2010_in_2014", "Table 2.1, PM2.5 row (WHO 2006)"),
        ],
    },
    {
        "id": "co",
        "name": "Carbon monoxide",
        "formula": "CO",
        "what": "A colourless, odourless gas generated by incomplete combustion.",
        "home_line": "An odourless gas; chronic low-level exposure has been associated with effects on brain development.",
        "endpoint": "WHO sets short-term guideline values for CO. Lam et al. note that low-level chronic exposure "
                    "has been associated with neurodevelopmental effects.",
        "guideline": "100 mg/m³ (15 min), 35 mg/m³ (1 h), 10 mg/m³ (8 h), 7 mg/m³ (24 h).",
        "claims": [
            c("lam2012", "'a colorless and odorless gas generated by the incomplete combustion of hydrocarbon fuels'"),
            c("lam2012", "'Low-level chronic exposures have been associated with neurodevelopmental effects'"),
            c("who2010_in_2014", "Table 2.1, CO row"),
        ],
    },
    {
        "id": "formaldehyde",
        "name": "Formaldehyde",
        "formula": "HCHO",
        "what": "A reactive gas produced by combustion, both as gas and adsorbed to particles.",
        "home_line": "Carcinogenic to humans (IARC Group 1).",
        "endpoint": "Classified by IARC as carcinogenic to humans (Group 1).",
        "guideline": "0.1 mg/m³ (30-minute mean).",
        "claims": [
            c("lam2012", "'produced by combustion sources as both a gas and adsorbed to particles'"),
            c("iarc100f", "Formaldehyde monograph in Vol. 100F (Group 1 agents)"),
            c("who2010_in_2014", "Table 2.1, formaldehyde row"),
        ],
    },
    {
        "id": "benzene",
        "name": "Benzene",
        "formula": "C₆H₆",
        "what": "A volatile aromatic compound in cookstove smoke.",
        "home_line": "Causes leukaemia; WHO sets no safe level.",
        "endpoint": "Leukaemia, mostly acute myeloid leukaemia. WHO gives a unit risk rather than a safe level; IARC Group 1; NTP 'known to be a human carcinogen'.",
        "guideline": "No safe level. Unit risk of leukaemia 6.0 × 10⁻⁶ per µg/m³.",
        "claims": [
            c("who2010_in_2014", "Table 2.1, benzene row: 'risk of leukaemia per 1 µg/m³', 'No safe level'"),
            c("iarc100f", "Benzene monograph in Vol. 100F (Group 1 agents)"),
            c("iarc120", "Vol. 120 (2018) re-evaluation of benzene"),
            c("ntp_roc15", "Benzene profile: 'Known to be a human carcinogen'; leukaemia 'mostly acute myelogenous leukemia'"),
            c("fleming2018", "Benzene measured in dung and brushwood cookstove smoke; 'benzene is a known human carcinogen'"),
        ],
    },
    {
        "id": "pah",
        "name": "Polycyclic aromatic hydrocarbons, incl. benzo[a]pyrene",
        "formula": "B[a]P",
        "what": "Multi-ring compounds formed in incomplete combustion; benzo[a]pyrene is used as the indicator for the mixture.",
        "home_line": "Raises lung cancer risk; WHO sets no safe level.",
        "endpoint": "Lung cancer. WHO gives a unit risk rather than a safe level; benzo[a]pyrene is IARC Group 1.",
        "guideline": "No safe level. Unit risk of lung cancer 8.7 × 10⁻⁵ per ng/m³ B[a]P.",
        "claims": [
            c("who2010_in_2014", "Table 2.1, PAH row and footnote a: B[a]P 'the best single indicator compound'"),
            c("iarc100f", "Benzo[a]pyrene monograph in Vol. 100F (Group 1 agents)"),
        ],
    },
]

# ------------------------------------------------------------------ the body
# WHO's split of the 2.9 million household-air-pollution deaths (2021) by cause, and WHO's
# statements on who bears them. Shares are of the 2.9 million, as WHO lists them; they are
# rounded by WHO and sum to 101. WHO's per-disease attributable fractions (e.g. "approximately
# 11% of lung cancer deaths in adults") use different denominators and are kept separate.
BODY = {
    "deaths": 2_900_000, "year": 2021, "evidence": "modeled",
    "split": [
        {"cause": "Ischaemic heart disease", "share": 32,
         "note": "About 12% of all deaths from ischaemic heart disease are attributed to household air pollution, over a million a year."},
        {"cause": "Stroke", "share": 23,
         "note": "About 12% of all stroke deaths are attributed to daily exposure to household air pollution."},
        {"cause": "Lower respiratory infection", "share": 21,
         "note": "Exposure almost doubles the risk of lower respiratory infection in children, and causes 44% of pneumonia deaths in children under 5."},
        {"cause": "Chronic obstructive pulmonary disease (COPD)", "share": 19,
         "note": "23% of adult COPD deaths in low- and middle-income countries are due to household air pollution."},
        {"cause": "Lung cancer", "share": 6,
         "note": "About 11% of adult lung cancer deaths are attributed to carcinogens in household air pollution."},
    ],
    "split_ref": c("who_fs", "Impacts on health: 'Among these 2.9 million deaths…' list; year from Key facts"),
    "rounding": "WHO's rounded shares sum to 101%.",
    "people": [
        {"text": "Exposure is particularly high among women and children, who spend the most time near the domestic hearth.",
         **c("who_fs", "Overview")},
        {"text": "Almost half of deaths from lower respiratory infection among children under 5 are caused by inhaling soot from household air pollution.",
         **c("who_fs", "Impacts on health")},
        {"text": "In poorly ventilated homes, indoor smoke can carry fine particles at 100 times acceptable levels.",
         **c("who_fs", "Overview")},
    ],
}

# Table 2.1 of WHO 2014 lists these as combustion-derived indoor pollutants with WHO guideline
# values; that is the basis for 'general' cells below (applies to combustion, not to a named fuel).
GENERAL_BASIS = c("who2014", "Table 2.1: guideline values for PM and 'all other combustion-derived indoor pollutants reviewed in 2010'")

# ------------------------------------------------------------------ fuels
# matrix level per species: "specific" = a source names this fuel and this species;
# "general" = covered only by the general statement for combustion pollutants; "unverified" = neither.
FUELS = [
    {
        "id": "wood", "name": "Wood", "group": "biomass", "who_code": "biomass",
        "summary": "The most common polluting fuel. Its smoke carries the full set of incomplete-combustion products.",
        "distinct": [
            {"text": "In a small Tanzanian pilot (3 people per fuel), cooks at open wood fires breathed PM2.5 of 1,574 µg/m³ "
                     "and PAHs of 5,040 ng/m³ (benzo[a]pyrene-equivalent 767 ng/m³), the highest of the fuels compared; "
                     "cooks using LPG breathed 14 µg/m³.", **c("titcombe2011", "Abstract")},
            {"text": "Brushwood burned in village chulha stoves in Haryana, India, emitted benzene among its volatile organic "
                     "compounds; dung in the same stoves emitted more than twice the PM2.5.", **c("fleming2018", "Abstract; §4")},
        ],
        "matrix": {"pm25": "specific", "co": "general", "formaldehyde": "general", "benzene": "specific", "pah": "specific"},
        "claims": [
            c("who2014", "Glossary: solid biomass fuel = 'Wood, animal dung, crop wastes and charcoal'"),
            c("fleming2018", "Brushwood (wood) cookstove emissions measured, incl. benzene"),
            c("titcombe2011", "Personal PM2.5 and PAH exposure, open wood fires vs charcoal vs LPG"),
        ],
    },
    {
        "id": "dung", "name": "Animal dung", "group": "biomass", "who_code": "biomass",
        "summary": "Measured against wood in the same village stoves, dung gave more than twice the PM2.5 and VOCs.",
        "distinct": [
            {"text": "PM2.5 more than a factor of 2 higher for dung than brushwood in the same (chulha) stove.", **c("fleming2018", "§4")},
            {"text": "Total VOC emission factors: 43.2 (dung, chulha) vs 17.2 (brushwood, chulha) g per kg fuel carbon.", **c("fleming2018", "Abstract")},
            {"text": "Benzene 3.18 g per kg fuel carbon from dung in a chulha stove.", **c("fleming2018", "Abstract")},
            {"text": "Caution from the same study: stove combustion conditions affected emissions more than fuel choice.", **c("fleming2018", "§3.1")},
        ],
        "matrix": {"pm25": "specific", "co": "general", "formaldehyde": "general", "benzene": "specific", "pah": "general"},
        "claims": [c("fleming2018", "Dung vs brushwood comparison, Haryana, India")],
    },
    {
        "id": "crop", "name": "Crop residue", "group": "biomass", "who_code": "biomass",
        "summary": "No fuel-specific emission comparison was verified for this page. Only the general statements for "
                   "combustion pollutants apply.",
        "distinct": [],
        "matrix": {"pm25": "general", "co": "general", "formaldehyde": "general", "benzene": "general", "pah": "general"},
        "claims": [c("who2014", "Glossary: crop wastes listed as solid biomass fuel")],
    },
    {
        "id": "charcoal", "name": "Charcoal", "group": "charcoal", "who_code": "charcoal",
        "summary": "Burns with little visible smoke, but not clean: measured kitchens show carbon monoxide, fine particles and "
                   "PAHs, and charcoal burned indoors is a documented cause of carbon monoxide poisoning.",
        "distinct": [
            {"text": "Carbon monoxide is the signature risk. Burning charcoal generates a significant amount of it, enough to poison "
                     "restaurant cooks and staff in Japan every year.", **c("ojima2011", "Abstract")},
            {"text": "Burning charcoal indoors was the most common cause (12 of 27) of carbon monoxide poisoning treated at a Beirut "
                     "emergency department over four years.", **c("elsayed2014", "Abstract, Results")},
            {"text": "In charcoal-using kitchens in peri-urban Kenya, 24-hour CO averaged 15.8 ppm, above WHO's 24-hour guideline "
                     "of 6.11 ppm, and PM2.5 averaged 297 µg/m³ against 61 µg/m³ in LPG kitchens. In a Ghanaian community the "
                     "same comparison came out near the guideline (CO 1.77 ppm; PM2.5 56 vs 52 µg/m³), so how much charcoal "
                     "adds varies by setting.", **c("shupler2024", "Abstract, Findings")},
            {"text": "In a small Tanzanian pilot (3 people per fuel), cooks using charcoal alone breathed PM2.5 of 588 µg/m³ and "
                     "PAHs of 334 ng/m³ (benzo[a]pyrene-equivalent 44 ng/m³): lower than open wood fires (1,574 µg/m³; "
                     "5,040 ng/m³; 767 ng/m³), far above LPG (14 µg/m³; under 1 ng/m³; 0).", **c("titcombe2011", "Abstract")},
            {"text": "WHO lists lung cancer 'caused by using kerosene or solid fuels like wood, charcoal or coal'.", **c("who_fs", "Impacts on health")},
        ],
        "matrix": {"pm25": "specific", "co": "specific", "formaldehyde": "general", "benzene": "general", "pah": "specific"},
        "claims": [
            c("who_fs", "Lung cancer and solid fuels incl. charcoal"),
            c("shupler2024", "24-h kitchen CO and PM2.5 in charcoal-using households, Kenya and Ghana"),
            c("titcombe2011", "Personal PM2.5 and PAH exposure, charcoal vs wood vs LPG"),
            c("ojima2011", "CO generation from burning charcoal"),
        ],
    },
    {
        "id": "coal", "name": "Coal", "group": "coal", "who_code": "coal",
        "summary": "Brings what biomass does not: toxic elements from the coal itself, and carcinogenic indoor emissions.",
        "distinct": [
            {"text": "Contains toxic elements, including fluorine, arsenic, lead, selenium and mercury, which are not destroyed by combustion.", **c("who2014", "Recommendation 3, remark ii")},
            {"text": "Indoor emissions from household coal combustion: carcinogenic to humans (IARC Group 1).", **c("who2014", "Recommendation 3, remark i")},
            {"text": "Evaluated by IARC in Volume 95 (2010) and reviewed among Group 1 agents in Volume 100E (2012).", **c("iarc100e", "Vol. 100E contents: 'Indoor emissions from household combustion of coal'")},
            {"text": "Even cleaner coals and better stoves still produce relatively high PM, sulfur dioxide and black carbon.", **c("who2014", "Recommendation 3, summary of evidence")},
        ],
        "recommendation": {"text": "Unprocessed coal should not be used as a household fuel.", "strength": "Strong", **c("who2014", "§4.5 Recommendation 3")},
        "matrix": {"pm25": "specific", "co": "general", "formaldehyde": "general", "benzene": "general", "pah": "general"},
        "claims": [c("who2014", "§4.5")],
    },
]

KEROSENE = {
    "id": "kerosene", "name": "Kerosene (paraffin)", "who_code": "kerosene",
    "perception": {"text": "Kerosene is often advocated as a cleaner alternative to solid fuels, biomass and coal, for cooking", **c("lam2012", "Abstract, verbatim")},
    "classification": {"text": "Not one of WHO's clean fuels (electricity, natural gas, LPG, biogas, ethanol, solar), so it counts as polluting for SDG 7.1.2.", **c("who_gho_712", "Definition of clean fuels")},
    "emits": {"text": "PM, CO, formaldehyde, polycyclic aromatic hydrocarbons, SO₂ and nitrogen oxides.", **c("who2014", "§4.6, summary of evidence")},
    "recommendation": {"text": "The household use of kerosene is discouraged while further research into its health impacts is conducted.",
                       "strength": "Conditional", **c("who2014", "§4.6 Recommendation 4")},
    "why_conditional": {"text": "WHO judged the epidemiological evidence too scarce and inconsistent for firm conclusions, but discouraged use because of emissions and safety.", **c("who2014", "Annex 7")},
    "safety": [
        {"text": "Accidental ingestion of kerosene is the leading cause of childhood poisonings.", **c("who_fs", "Impacts on health")},
        {"text": "Stoves and lamps have led to major fires and serious, often fatal, burns.", **c("lam2012", "Fires and burns")},
    ],
    "matrix": {"pm25": "specific", "co": "specific", "formaldehyde": "specific", "benzene": "unverified", "pah": "specific"},
}

ERT = {
    "recommendation": "Emission rates from household fuel combustion should not exceed the following emission rate targets (ERTs) for PM2.5 and CO.",
    "strength": "Strong",
    "rows": [
        {"pollutant": "PM2.5", "unit": "mg/min", "venting": "unvented", "intermediate": 1.75, "final": 0.23,
         "final_meets": "90% of kitchens meet the annual PM2.5 guideline (10 µg/m³)",
         "intermediate_meets": "6% meet the guideline; 60% meet interim target-1 (35 µg/m³)"},
        {"pollutant": "PM2.5", "unit": "mg/min", "venting": "vented", "intermediate": 7.15, "final": 0.80,
         "final_meets": "90% of kitchens meet the annual PM2.5 guideline (10 µg/m³)",
         "intermediate_meets": "9% meet the guideline; 60% meet interim target-1 (35 µg/m³)"},
        {"pollutant": "CO", "unit": "g/min", "venting": "unvented", "intermediate": 0.35, "final": 0.16,
         "final_meets": "90% of kitchens meet the 24-hour CO guideline", "intermediate_meets": "60% meet the 24-hour CO guideline"},
        {"pollutant": "CO", "unit": "g/min", "venting": "vented", "intermediate": 1.45, "final": 0.59,
         "final_meets": "90% of kitchens meet the 24-hour CO guideline", "intermediate_meets": "60% meet the 24-hour CO guideline"},
    ],
    "remark": "The targets assume model inputs for kitchen volume, air exchange rate and hours of use; WHO used PM2.5 and CO "
              "because together they indicate the health-damaging potential of household combustion.",
    **c("who2014", "§4.3 Recommendation 1; Tables R1.2 and R1.3"),
}

NOT_SCORED = ("Descriptive only: nothing on this page feeds a priority score. WHO's fuel-type series, which "
              "says who uses each fuel, is an older model vintage that differs from the clean-fuel series used "
              "for scoring by up to 33 percentage points for some countries (decision 1).")


def payload() -> dict:
    return {"checked": CHECKED, "sources": SOURCES, "species": SPECIES, "body": BODY, "fuels": FUELS, "kerosene": KEROSENE,
            "ert": ERT, "general_basis": GENERAL_BASIS, "not_scored": NOT_SCORED, "evidence": "observed",
            "note": "Statements are reported from the cited sources. Where no source was verified, the page says so."}
