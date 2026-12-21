// settings for nifty_heikin_ashi_option_buying ("Heikin_ashi_strategy"); same defaults as the backend (heikinAshi.service.js HA_DEFAULTS)

import { indicatorsValid, trackingValid } from "./rangeTracingOptions";

export const HEIKIN_ASHI_DEFAULT_OPTIONS = {
  mode: "option", // option: each option's chart | index: the NIFTY chart
  entryLine: "none", // none | range
  rangeCandle: "normal", // normal | heikin candles draw the range
  tracking: { kind: "candle", start: "09:15", tf: 15, from: "09:15", to: "09:30" }, // candle: start + tf | time: from - to
  basis: "highlow", // highlow | openclose | close | open | high | low
  rearmMode: "retest", // retest | colour
  stopFrom: "candle", // candle | range
  slLine: "opposite", // opposite | entry
  slType: "both", // both | close | tick (range stop)
  slBuffer: 0,
  timeframe: 5, // option candles: 1 | 3 | 5 | 15
  strikeMode: "offset", // offset | ltp
  strike: "ATM",
  ltpMode: "nearest",
  ltpValue: 150,
  tradeStart: "09:20",
  squareOff: "15:14",
  dayTarget: { enabled: false, value: 5000 },
  daySl: { enabled: true, value: 5000 },
  maxTrades: { enabled: false, value: 5 }, // per day, both sides together
  maxPerSide: { enabled: false, value: 3 },
  supertrend: { enabled: false, period: 10, factor: 1.5 },
  rsi: { enabled: false, length: 14, level: 50 },
  hull: { enabled: false, length: 20 },
  emas: { enabled: false, lengths: [9, 21], crossover: false },
  confirm: { type: "off" }, // off | vwap (option chart)
  tradeSl: { enabled: false, unit: "points", value: 20 },
  sideTarget: "none", // none | trade
  tradeTarget: { kind: "fixed", unit: "points", value: 30 },
  trail: { mode: "off", start: 20, step: 10, candle: "previous", buffer: 0 }, // off | points | mtm | candle
};

const pos = (v) => Number(v) > 0;
const count = (c) => !c.enabled || (Number.isInteger(Number(c.value)) && Number(c.value) >= 1 && Number(c.value) <= 100);
const okTime = (x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x);

export const haTimesError = (o) => {
  if (o._gold) {
    // gold: blank = 5 minutes after the window start / the window end; the backend checks the times against the window
    if ((o.tradeStart && !okTime(o.tradeStart)) || (o.squareOff && !okTime(o.squareOff))) return "Enter valid times (HH:MM)";
    return o.tradeStart && o.squareOff && o.tradeStart >= o.squareOff ? "Trade start must be before square off" : null;
  }
  if (!okTime(o.tradeStart) || o.tradeStart < "09:16") return "Trade start: from 09:16";
  if (!okTime(o.squareOff) || o.squareOff > "15:14") return "Square off: up to 15:14";
  return o.tradeStart < o.squareOff ? null : "Trade start must be before square off";
};

export const heikinAshiOptionsValid = (o) =>
  !haTimesError(o) &&
  count(o.maxTrades) &&
  count(o.maxPerSide) &&
  indicatorsValid(o) &&
  (o.entryLine !== "range" || (trackingValid(o.tracking, o._gold) && (o.stopFrom !== "range" || Number(o.slBuffer) >= 0))) &&
  (o.mode !== "index" || o.confirm.type !== "vwap") &&
  (!o.tradeSl.enabled || pos(o.tradeSl.value)) &&
  (o.sideTarget !== "trade" || pos(o.tradeTarget.value)) &&
  (!["points", "mtm"].includes(o.trail.mode) || (pos(o.trail.start) && pos(o.trail.step))) &&
  (o.trail.mode !== "candle" || Number(o.trail.buffer) >= 0) &&
  (o.strikeMode !== "ltp" || pos(o.ltpValue)) &&
  (!o.dayTarget.enabled || pos(o.dayTarget.value)) &&
  (!o.daySl.enabled || pos(o.daySl.value));

/** the same settings for gold: the times are typed in your time zone (blank = from the window start / to the window end) */
export const HEIKIN_ASHI_GOLD_OPTIONS = {
  ...HEIKIN_ASHI_DEFAULT_OPTIONS,
  _gold: true,
  tradeStart: "",
  squareOff: "",
  tracking: { kind: "candle", start: "", tf: 15, from: "", to: "" },
  // gold-sized values (a typical 1-minute move is about $1); one gold chart
  mode: "index",
  tradeSl: { enabled: false, unit: "points", value: 3 },
  tradeTarget: { ...HEIKIN_ASHI_DEFAULT_OPTIONS.tradeTarget, unit: "points", value: 5 },
  trail: { ...HEIKIN_ASHI_DEFAULT_OPTIONS.trail, mode: "off", start: 3, step: 1 },
  noEntry: { enabled: false, ranges: [{ from: "", to: "" }] },
  dayTarget: { enabled: false, value: 200 },
  daySl: { enabled: true, value: 100 },
};
