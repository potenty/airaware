// Palettes validated with the dataviz validator on the dark surface #0e0a08
// (lightness band, chroma floor, adjacent CVD separation, normal-vision floor, contrast).
// See docs/DECISIONS.md. Identity colours always come with a legend or direct labels.
import type { PillarId, StrategyId } from "./types";

export const STRATEGY_COLOR: Record<StrategyId, string> = {
  population: "#d9722a",
  exposure: "#5f8fe0",
  feasibility: "#b49a3a",
  equity: "#c8579a",
  balanced: "#6aa86a",
};
export const STRATEGY_LABEL: Record<StrategyId, string> = {
  population: "Population-first", exposure: "Exposure-first", feasibility: "Feasibility-first", equity: "Equity-first", balanced: "Balanced",
};
export const STRATEGY_ORDER: StrategyId[] = ["population", "exposure", "feasibility", "equity", "balanced"];

export const FUEL_COLOR: Record<string, string> = {
  biomass: "#d9722a", charcoal: "#a77be0", coal: "#b49a3a", kerosene: "#c8579a", gas: "#4a96e0", electricity: "#5fae6a",
  // neutral "other" greys (context, deliberately outside the validated identity set)
  clean_unspecified: "#8f857b", polluting_unspecified: "#6e5f54", no_estimate: "#3a302a",
};
export const FUEL_SHORT: Record<string, string> = {
  biomass: "Wood & biomass", charcoal: "Charcoal", coal: "Coal", kerosene: "Kerosene", gas: "Gas (LPG, natural, biogas)", electricity: "Electricity",
  clean_unspecified: "Clean, type not reported", polluting_unspecified: "Polluting, type not reported", no_estimate: "No WHO estimate",
};

export const PILLAR_LABEL: Record<PillarId, string> = {
  exposure: "Exposure", reach: "Reach", vulnerability: "Vulnerability", access: "Access disadvantage", feasibility: "Readiness",
};
export const PILLAR_ORDER: PillarId[] = ["exposure", "reach", "vulnerability", "access", "feasibility"];

// Sequential ramps: one hue, dark → bright (brighter = more). Ember = concern, cool = clean/better.
export const EMBER_RAMP = ["#3b2519", "#5c3319", "#82441c", "#a9571f", "#cd6d27", "#ec8b37", "#ffb468"];
export const COOL_RAMP = ["#1c2c30", "#20434a", "#285c66", "#327784", "#4593a0", "#64aebb", "#93cfd9"];
export const MISSING = "#4a3f37";
