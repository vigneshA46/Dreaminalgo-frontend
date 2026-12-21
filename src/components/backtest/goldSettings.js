// settings of a gold (XAUUSD) run: the clock, trading window, lots and spread cost, shared by every strategy

export const GOLD_TIMEZONES = [
  { value: "IST", label: "India (IST, UTC+5:30)", offset: 330 },
  { value: "UTC", label: "UTC", offset: 0 },
  { value: "GST", label: "Dubai (GST, UTC+4)", offset: 240 },
  { value: "SGT", label: "Singapore (SGT, UTC+8)", offset: 480 },
  { value: "JST", label: "Tokyo (JST, UTC+9)", offset: 540 },
];

// the usual forex sessions in UTC; shown (and traded) in the chosen clock, cut at that clock's midnight
const SESSION_UTC = [
  { key: "asia", label: "Asia", start: 0, end: 540 },
  { key: "london", label: "London", start: 480, end: 1020 },
  { key: "ny", label: "New York", start: 780, end: 1320 },
];
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** the three sessions with their times in the clock `tz`; `keep` = earlier rows whose on / off switches are kept */
export const defaultSessions = (tz, keep = []) => {
  const off = GOLD_TIMEZONES.find((t) => t.value === tz)?.offset ?? 0;
  return SESSION_UTC.map((x) => {
    let a = x.start + off;
    let b = x.end + off;
    if (a >= 1440) { a -= 1440; b -= 1440; }
    const old = keep.find((k) => k.key === x.key);
    return { key: x.key, label: x.label, enabled: old ? old.enabled : true, markRange: old ? old.markRange : true, start: hhmm(Math.max(a, 0)), end: hhmm(Math.min(b, 1439)) };
  });
};

export const GOLD_DEFAULT_SETTINGS = {
  timezone: "IST", // the clock of every time you type and of the results
  windowStart: "",
  windowEnd: "",
  useSessions: false, // off: one trading window; on: Asia / London / New York, each traded on its own
  sessions: defaultSessions("IST"),
  lots: 0.1,
  spread: { enabled: false, value: 0.3 },
};

/** the request body: sessions replace the single window */
export const goldMarketSettings = (s) => {
  const { useSessions, sessions, windowStart, windowEnd, ...rest } = s;
  return useSessions ? { ...rest, sessions } : { ...rest, windowStart, windowEnd };
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** what is wrong with the settings (null = fine) */
export const goldSettingsError = (s) => {
  if (s.useSessions) {
    const on = s.sessions.filter((x) => x.enabled);
    if (!on.length) return "Switch on at least one session.";
    for (const x of on) {
      if (!HHMM.test(x.start || "") || !HHMM.test(x.end || "")) return `${x.label}: enter the start and end.`;
      if (mins(x.end) - mins(x.start) < 30) return `${x.label}: at least 30 minutes, within one day of the chosen clock.`;
    }
  } else {
    if (!HHMM.test(s.windowStart || "") || !HHMM.test(s.windowEnd || "")) return "Enter the trading window start and end.";
    if (mins(s.windowEnd) - mins(s.windowStart) < 30) return "The window must be at least 30 minutes, within one day of the chosen clock.";
  }
  const lots = Number(s.lots);
  if (!(lots >= 0.01 && lots <= 100) || Math.abs(lots * 100 - Math.round(lots * 100)) > 1e-9) return "Lots: 0.01 to 100 in steps of 0.01.";
  if (s.spread.enabled && !(Number(s.spread.value) >= 0 && Number(s.spread.value) <= 100)) return "Spread cost: 0 to 100 points.";
  return null;
};

