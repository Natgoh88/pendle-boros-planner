import { MARKET_FIELDS } from "./fields.js";
import { MARKETS, marketById } from "./markets.js";

// The inputs live in the URL, so a position can be shared as a link.

const URL_FIELDS = ["side", "N", "C", "rMark", "TRem", ...MARKET_FIELDS];
export const TAB_IDS = ["stress", "funding", "time", "calc", "scenarios", "limits"];

export function readUrl() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const market = marketById(params.get("m"));
  const inputs = { ...market.inputs };
  let edited = false;
  for (const name of URL_FIELDS) {
    const raw = params.get(name);
    if (raw === null) continue;
    if (name === "side") {
      if (raw === "short" || raw === "long") inputs.side = raw;
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    inputs[name] = value;
    if (MARKET_FIELDS.includes(name) && value !== market.inputs[name]) edited = true;
  }
  // The stress sliders start at entry unless the link says otherwise.
  if (!params.has("TRem")) inputs.TRem = inputs.T;
  if (!params.has("rMark")) inputs.rMark = inputs.rFix;
  const tab = TAB_IDS.includes(params.get("tab")) ? params.get("tab") : TAB_IDS[0];
  return { marketId: market.id, inputs, edited, tab };
}

export function writeUrl(marketId, inputs, tab) {
  if (typeof window === "undefined") return;
  // Days left and the mark rate are only worth saving when they differ from entry.
  const base = { ...marketById(marketId).inputs, TRem: inputs.T, rMark: inputs.rFix };
  const params = new URLSearchParams();
  if (marketId !== MARKETS[0].id) params.set("m", marketId);
  for (const name of URL_FIELDS) {
    const value = inputs[name];
    if (value === "" || value === undefined || value === null) continue;
    if (value !== base[name]) params.set(name, String(value));
  }
  if (tab !== TAB_IDS[0]) params.set("tab", tab);
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
  window.history.replaceState(null, "", url);
}
