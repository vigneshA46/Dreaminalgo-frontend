// settings of a gold (XAUUSD) run: the trading window (UTC), lots and spread cost, shared by every strategy

export const GOLD_DEFAULT_SETTINGS = {
  windowStart: "",
  windowEnd: "",
  lots: 0.1,
  spread: { enabled: false, value: 0.3 },
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** what is wrong with the settings (null = fine) */
export const goldSettingsError = (s) => {
  if (!HHMM.test(s.windowStart || "") || !HHMM.test(s.windowEnd || "")) return "Enter the trading window start and end (UTC).";
  if (mins(s.windowEnd) - mins(s.windowStart) < 30) return "The window must be at least 30 minutes, within one UTC day.";
  const lots = Number(s.lots);
  if (!(lots >= 0.01 && lots <= 100) || Math.abs(lots * 100 - Math.round(lots * 100)) > 1e-9) return "Lots: 0.01 to 100 in steps of 0.01.";
  if (s.spread.enabled && !(Number(s.spread.value) >= 0 && Number(s.spread.value) <= 100)) return "Spread cost: 0 to 100 points.";
  return null;
};

