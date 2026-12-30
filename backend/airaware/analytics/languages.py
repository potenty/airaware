"""Which languages to publish in, decided from the data.

The site's users are allocators, who work in their government's working language. So each country's
people without clean cooking are assigned to the official or working languages of its national
government, and languages are ranked by the people behind them. Countries with more than one such
language count toward each (for example Cameroon: French and English); the union of the languages
the site publishes in is reported separately, with no double counting.

The language table is a judgement call recorded here and in docs/DECISIONS.md (item 44). It lists
the five languages under consideration; governments that work in none of them are reported as
"other". Evidence class: derived.
"""
from __future__ import annotations

from functools import lru_cache

import numpy as np

from airaware.analytics import panel as panel_mod

# Official or working language of the national government (ISO3). Covers every country where one of
# these five is such a language; not limited to countries with a deficit.
LANGUAGES: dict[str, str] = {
    "English": "IND NGA PAK TZA UGA PHL KEN GHA MWI ZMB SSD ZWE PNG SLE LBR ZAF GMB NAM LSO SWZ BWA CMR RWA "
               "BDI SDN ERI SLB VUT FJI KIR",
    "French": "COD MDG NER MLI CMR BFA TCD CIV GIN BDI BEN RWA SEN HTI TGO CAF COG GAB DJI COM GNQ VUT SYC "
              "LUX BEL CHE CAN FRA MCO",
    "Arabic": "SDN YEM SOM TCD MRT ERI DJI COM EGY DZA MAR TUN LBY IRQ SYR JOR LBN PSE SAU OMN ARE QAT KWT BHR",
    "Portuguese": "MOZ AGO GNB BRA TLS STP CPV GNQ PRT",
    "Spanish": "MEX GTM HND COL NIC PER VEN PRY BOL ECU SLV DOM CUB ARG CHL CRI PAN URY ESP GNQ",
}
PUBLISHED = ("English",)  # languages the site is live in; French is built and held for native review
PREPARED = ("French",)


@lru_cache(maxsize=2)
def ranking(year: int = 2024) -> dict:
    p = panel_mod.build_panel(year)
    pw = p["people_without"]
    pw = pw[np.isfinite(pw)]
    total = float(pw.sum())
    rows = []
    for lang, codes in LANGUAGES.items():
        isos = [c for c in codes.split() if c in pw.index]
        s = pw[isos].sort_values(ascending=False)
        rows.append({
            "language": lang,
            "people_without": float(s.sum()),
            "share": float(s.sum() / total),
            "countries": int((s > 0).sum()),
            "largest": [{"iso3": i, "name": str(p.loc[i, "name"]), "people_without": float(v)} for i, v in s.head(6).items()],
        })
    rows.sort(key=lambda r: r["people_without"], reverse=True)

    def union(langs: tuple[str, ...]) -> float:
        isos = {c for l in langs for c in LANGUAGES[l].split()} & set(pw.index)
        return float(pw[list(isos)].sum() / total)

    covered = {c for codes in LANGUAGES.values() for c in codes.split()}
    other = pw[[i for i in pw.index if i not in covered]].sort_values(ascending=False)
    return {
        "year": year, "evidence": "derived", "people_without_total": total,
        "ranking": rows,
        "published": list(PUBLISHED), "prepared": list(PREPARED),
        "share_published": union(PUBLISHED),
        "share_published_and_prepared": union(PUBLISHED + PREPARED),
        "other": {"share": float(other.sum() / total),
                  "largest": [{"iso3": i, "name": str(p.loc[i, "name"]), "people_without": float(v)} for i, v in other.head(6).items()]},
        "rule": ("Each country's people without clean cooking are assigned to the official or working language(s) of its "
                 "national government; countries with two such languages count toward both."),
    }
