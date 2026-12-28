// Atlas layer catalogue: grouping and display only. Definitions, units and
// evidence classes come from the API (/api/meta and /api/layer).
export interface LayerDef { id: string; label: string; unavailable?: string }
export interface LayerGroup { id: string; label: string; layers: LayerDef[] }

export const LAYER_GROUPS: LayerGroup[] = [
  { id: "exposure", label: "Environmental exposure", layers: [
    { id: "deficit_total", label: "Clean-cooking deficit" },
    { id: "deficit_rural", label: "Rural deficit" },
    { id: "deficit_urban", label: "Urban deficit" },
    { id: "fuel_biomass_total", label: "Wood & biomass use" },
    { id: "fuel_charcoal_total", label: "Charcoal use" },
    { id: "fuel_coal_total", label: "Coal use" },
    { id: "fuel_kerosene_total", label: "Kerosene use" },
    { id: "pm25_household", label: "Household PM2.5 exposure", unavailable: "WHO publishes modeled household PM2.5 exposure only inside its burden models, not as an open country series. Fuel reliance is used as the exposure proxy instead." },
  ] },
  { id: "population", label: "Population", layers: [
    { id: "people_without", label: "People without clean cooking" },
    { id: "rural_people_without", label: "Rural people without clean cooking" },
    { id: "pop_density", label: "Population density" },
    { id: "rural_pct", label: "Rural population" },
    { id: "pop_0_14_pct", label: "Children aged 0–14" },
  ] },
  { id: "socio", label: "Socioeconomic vulnerability", layers: [
    { id: "poverty_300", label: "Extreme poverty ($3.00/day)" },
    { id: "gdp_pc_ppp", label: "GDP per capita (PPP)" },
  ] },
  { id: "health", label: "Health", layers: [
    { id: "u5_mortality", label: "Under-5 mortality" },
    { id: "uhc_index", label: "Health-service coverage (UHC)" },
    { id: "hap_death_rate", label: "HAP-attributable death rate" },
  ] },
  { id: "access", label: "Intervention access", layers: [
    { id: "clean_share_total", label: "Clean cooking access" },
    { id: "clean_share_rural", label: "Rural clean cooking access" },
    { id: "urban_rural_gap", label: "Urban–rural gap" },
    { id: "gap_closed_10y", label: "Pace of progress (10 yr)" },
    { id: "electricity_access", label: "Electricity access" },
    { id: "intervention_coverage", label: "Programme coverage", unavailable: "No openly licensed, globally comparable dataset of clean-cooking programme coverage exists. AirAware does not substitute a proxy under this name." },
  ] },
  { id: "composite", label: "Composite intelligence", layers: [
    { id: "pillar:exposure", label: "Exposure & deficit index" },
    { id: "pillar:vulnerability", label: "Vulnerability index" },
    { id: "pillar:access", label: "Access-disadvantage index" },
    { id: "pillar:feasibility", label: "Readiness index (proxy)" },
    { id: "score:equity", label: "Equity-priority score" },
    { id: "score:balanced", label: "Balanced priority score" },
  ] },
];

export const ALL_LAYERS = LAYER_GROUPS.flatMap((g) => g.layers.map((l) => ({ ...l, group: g.id })));
export const findLayer = (id: string) => ALL_LAYERS.find((l) => l.id === id);
