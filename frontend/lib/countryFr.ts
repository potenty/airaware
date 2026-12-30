// French names for the countries named in the off-track material (keyed by the API's English name).
// Any name not listed falls back to the English name.
const FR: Record<string, string> = {
  "Yemen": "Yémen", "Zambia": "Zambie", "Senegal": "Sénégal", "Venezuela": "Venezuela", "Malawi": "Malawi",
  "South Sudan": "Soudan du Sud", "Central African Republic": "République centrafricaine", "The Gambia": "Gambie",
  "Burundi": "Burundi", "Cook Islands": "Îles Cook", "DR Congo": "République démocratique du Congo",
  "Guatemala": "Guatemala", "Guinea": "Guinée", "Guinea-Bissau": "Guinée-Bissau", "Haiti": "Haïti",
  "Liberia": "Libéria", "Madagascar": "Madagascar", "Mali": "Mali", "Mexico": "Mexique", "Montenegro": "Monténégro",
  "Mozambique": "Mozambique", "Namibia": "Namibie", "Papua New Guinea": "Papouasie-Nouvelle-Guinée",
  "Sierra Leone": "Sierra Leone", "Solomon Islands": "Îles Salomon", "Sri Lanka": "Sri Lanka", "Uganda": "Ouganda",
  "Vanuatu": "Vanuatu", "Zimbabwe": "Zimbabwe",
};
export const countryName = (en: string, lang: "en" | "fr") => (lang === "fr" ? FR[en] ?? en : en);
