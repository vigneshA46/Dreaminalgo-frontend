/*
 * Indicators and candle-type maths for the market charts. Everything is computed in the browser from the candles on screen
 * ({ time, open, high, low, close, volume }, oldest first; time = IST wall clock carried as UTC seconds, or "YYYY-MM-DD").
 *
 * An indicator result is either
 *   overlay: { lines: [{ name, values, color, width?, dash?, colors?, brk?, label?, scale? }], bands?: [{ upper, lower, color }] }
 *   panel:   { lines: [...], hist?: { values, colors }, levels?: [{ value, color }], fixed?: [lo, hi] }
 * values[i] is a number or null; colors[i] colours a point (Supertrend); brk[i] = true starts a new segment (daily levels);
 * scale:false keeps a line out of the price auto-scale (far away levels such as pivots).
 */

const ok = (v) => v !== null && v !== undefined && Number.isFinite(v);
const blank = (n) => Array(n).fill(null);
const lead = (a) => a.findIndex(ok);

export const dayOf = (t) => (typeof t === "string" ? t : new Date(t * 1000).toISOString().slice(0, 10));
const minuteOf = (t) => (typeof t === "string" ? 0 : Math.floor((t % 86400) / 60));

/* ---------- series maths ---------- */

export const sma = (a, n) => {
  const out = blank(a.length);
  const s0 = lead(a);
  if (s0 < 0) return out;
  let sum = 0;
  for (let i = s0; i < a.length; i++) {
    sum += a[i];
    if (i - s0 >= n) sum -= a[i - n];
    if (i - s0 >= n - 1) out[i] = sum / n;
  }
  return out;
};

export const ema = (a, n) => {
  const out = blank(a.length);
  const s0 = lead(a);
  if (s0 < 0 || a.length - s0 < n) return out;
  const k = 2 / (n + 1);
  let prev = 0;
  for (let i = s0; i < s0 + n; i++) prev += a[i];
  prev /= n;
  out[s0 + n - 1] = prev;
  for (let i = s0 + n; i < a.length; i++) {
    prev = a[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
};

/** Wilder's smoothing (RMA), as used by RSI / ATR / Supertrend */
export const rma = (a, n) => {
  const out = blank(a.length);
  const s0 = lead(a);
  if (s0 < 0 || a.length - s0 < n) return out;
  let prev = 0;
  for (let i = s0; i < s0 + n; i++) prev += a[i];
  prev /= n;
  out[s0 + n - 1] = prev;
  for (let i = s0 + n; i < a.length; i++) {
    prev = (prev * (n - 1) + a[i]) / n;
    out[i] = prev;
  }
  return out;
};

export const wma = (a, n) => {
  const out = blank(a.length);
  const s0 = lead(a);
  if (s0 < 0) return out;
  const den = (n * (n + 1)) / 2;
  for (let i = s0 + n - 1; i < a.length; i++) {
    let s = 0;
    for (let k = 0; k < n; k++) s += a[i - k] * (n - k);
    out[i] = s / den;
  }
  return out;
};

export const hull = (a, n) => {
  const half = wma(a, Math.max(1, Math.round(n / 2)));
  const full = wma(a, n);
  const diff = a.map((_, i) => (ok(half[i]) && ok(full[i]) ? 2 * half[i] - full[i] : null));
  return wma(diff, Math.max(1, Math.round(Math.sqrt(n))));
};

const trueRange = (c) => c.map((x, i) => (i === 0 ? x.high - x.low : Math.max(x.high - x.low, Math.abs(x.high - c[i - 1].close), Math.abs(x.low - c[i - 1].close))));
export const atr = (c, n) => rma(trueRange(c), n);

/* ---------- context shared by the indicators ---------- */

const makeCtx = (c) => {
  const days = c.map((x) => dayOf(x.time));
  const dayStats = new Map(); // day -> { high, low, close }
  const order = [];
  c.forEach((x, i) => {
    const d = days[i];
    const s = dayStats.get(d);
    if (!s) {
      dayStats.set(d, { high: x.high, low: x.low, close: x.close });
      order.push(d);
    } else {
      s.high = Math.max(s.high, x.high);
      s.low = Math.min(s.low, x.low);
      s.close = x.close;
    }
  });
  const prevDay = new Map(order.map((d, i) => [d, i > 0 ? dayStats.get(order[i - 1]) : null]));
  return {
    c,
    close: c.map((x) => x.close),
    days,
    prevDay,
    hasVol: c.some((x) => x.volume > 0),
    brk: days.map((d, i) => i === 0 || d !== days[i - 1]), // a new day starts a new segment
  };
};

/* ---------- registry ---------- */

export const PALETTE = ["#f08c00", "#1c7ed6", "#ae3ec9", "#0ca678", "#e64980", "#495057", "#e8590c", "#3b5bdb"];
const N = (key, label, def, min = 1, max = 500, step = 1) => ({ key, label, def, min, max, step });

const maLine = (name, values, color) => ({ lines: [{ name, values, color, width: 1.5 }] });

export const REGISTRY = {
  sma: { label: "SMA", full: "Simple moving average", group: "overlay", params: [N("period", "Period", 20)], title: (p) => `SMA ${p.period}`, compute: (x, p, color) => maLine(`SMA ${p.period}`, sma(x.close, p.period), color) },
  ema: { label: "EMA", full: "Exponential moving average", group: "overlay", params: [N("period", "Period", 20)], title: (p) => `EMA ${p.period}`, compute: (x, p, color) => maLine(`EMA ${p.period}`, ema(x.close, p.period), color) },
  wma: { label: "WMA", full: "Weighted moving average", group: "overlay", params: [N("period", "Period", 20)], title: (p) => `WMA ${p.period}`, compute: (x, p, color) => maLine(`WMA ${p.period}`, wma(x.close, p.period), color) },
  hull: { label: "Hull MA", full: "Hull moving average", group: "overlay", params: [N("period", "Period", 20, 2)], title: (p) => `HMA ${p.period}`, compute: (x, p, color) => maLine(`HMA ${p.period}`, hull(x.close, p.period), color) },

  bb: {
    label: "Bollinger Bands",
    full: "Bollinger Bands (SMA ± deviations)",
    group: "overlay",
    params: [N("period", "Period", 20, 2), N("mult", "Std dev", 2, 0.5, 10, 0.5)],
    title: (p) => `BB ${p.period} ${p.mult}`,
    compute: (x, p, color) => {
      const mid = sma(x.close, p.period);
      const up = blank(mid.length);
      const lo = blank(mid.length);
      for (let i = 0; i < mid.length; i++) {
        if (!ok(mid[i])) continue;
        let v = 0;
        for (let k = 0; k < p.period; k++) v += (x.close[i - k] - mid[i]) ** 2;
        const sd = Math.sqrt(v / p.period);
        up[i] = mid[i] + p.mult * sd;
        lo[i] = mid[i] - p.mult * sd;
      }
      return {
        lines: [
          { name: "BB mid", values: mid, color, width: 1, dash: [4, 3] },
          { name: "BB upper", values: up, color, width: 1.2 },
          { name: "BB lower", values: lo, color, width: 1.2 },
        ],
        bands: [{ upper: up, lower: lo, color }],
      };
    },
  },

  supertrend: {
    label: "Supertrend",
    full: "Supertrend (ATR trend line)",
    group: "overlay",
    params: [N("period", "ATR period", 10), N("mult", "Multiplier", 3, 0.5, 20, 0.5)],
    title: (p) => `Supertrend ${p.period} ${p.mult}`,
    compute: (x, p) => {
      const c = x.c;
      const a = atr(c, p.period);
      const n = c.length;
      const vals = blank(n);
      const cols = blank(n);
      let fu = null;
      let fl = null;
      let dir = 1;
      for (let i = 0; i < n; i++) {
        if (!ok(a[i])) continue;
        const hl2 = (c[i].high + c[i].low) / 2;
        const bu = hl2 + p.mult * a[i];
        const bl = hl2 - p.mult * a[i];
        const pc = i > 0 ? c[i - 1].close : c[i].close;
        const nfu = fu === null || bu < fu || pc > fu ? bu : fu;
        const nfl = fl === null || bl > fl || pc < fl ? bl : fl;
        if (fu !== null) dir = c[i].close > fu ? 1 : c[i].close < fl ? -1 : dir;
        fu = nfu;
        fl = nfl;
        vals[i] = dir === 1 ? fl : fu;
        cols[i] = dir === 1 ? "#2f9e44" : "#e03131";
      }
      return { lines: [{ name: `Supertrend`, values: vals, colors: cols, color: "#2f9e44", width: 1.8 }] };
    },
  },

  vwap: {
    label: "VWAP",
    full: "Volume weighted average price (each day)",
    group: "overlay",
    intradayOnly: true,
    needsVolume: true,
    params: [],
    title: () => "VWAP",
    compute: (x, p, color) => {
      const vals = blank(x.c.length);
      let pv = 0;
      let vol = 0;
      x.c.forEach((k, i) => {
        if (x.brk[i]) {
          pv = 0;
          vol = 0;
        }
        pv += ((k.high + k.low + k.close) / 3) * (k.volume || 0);
        vol += k.volume || 0;
        if (vol > 0) vals[i] = pv / vol;
      });
      return { lines: [{ name: "VWAP", values: vals, color, width: 1.5, brk: x.brk }] };
    },
  },

  prevday: {
    label: "Previous day H / L / C",
    full: "Previous day high, low and close",
    group: "overlay",
    intradayOnly: true,
    params: [],
    title: () => "Prev day",
    compute: (x) => {
      const pick = (key) => x.days.map((d) => x.prevDay.get(d)?.[key] ?? null);
      return {
        lines: [
          { name: "PDH", values: pick("high"), color: "#2f9e44", width: 1.2, dash: [6, 3], brk: x.brk, label: "PDH", scale: false },
          { name: "PDL", values: pick("low"), color: "#e03131", width: 1.2, dash: [6, 3], brk: x.brk, label: "PDL", scale: false },
          { name: "PDC", values: pick("close"), color: "#868e96", width: 1.2, dash: [6, 3], brk: x.brk, label: "PDC", scale: false },
        ],
      };
    },
  },

  pivots: {
    label: "Pivot points",
    full: "Pivot points from the previous day",
    group: "overlay",
    intradayOnly: true,
    params: [{ key: "type", label: "Type", def: "classic", options: [["classic", "Classic"], ["fib", "Fibonacci"], ["camarilla", "Camarilla"]] }],
    title: (p) => `Pivots ${p.type}`,
    compute: (x, p) => {
      const level = (h, l, c) => {
        const pp = (h + l + c) / 3;
        const r = h - l;
        if (p.type === "fib") return { PP: pp, R1: pp + 0.382 * r, R2: pp + 0.618 * r, R3: pp + r, S1: pp - 0.382 * r, S2: pp - 0.618 * r, S3: pp - r };
        if (p.type === "camarilla") return { PP: pp, R1: c + (r * 1.1) / 12, R2: c + (r * 1.1) / 6, R3: c + (r * 1.1) / 4, S1: c - (r * 1.1) / 12, S2: c - (r * 1.1) / 6, S3: c - (r * 1.1) / 4 };
        return { PP: pp, R1: 2 * pp - l, R2: pp + r, R3: h + 2 * (pp - l), S1: 2 * pp - h, S2: pp - r, S3: l - 2 * (h - pp) };
      };
      const per = new Map();
      for (const [d, pd] of x.prevDay) per.set(d, pd ? level(pd.high, pd.low, pd.close) : null);
      const colors = { PP: "#495057", R1: "#e03131", R2: "#e03131", R3: "#e03131", S1: "#2f9e44", S2: "#2f9e44", S3: "#2f9e44" };
      return {
        lines: Object.keys(colors).map((k) => ({
          name: k,
          values: x.days.map((d) => per.get(d)?.[k] ?? null),
          color: colors[k],
          width: k === "PP" ? 1.4 : 1,
          dash: k === "PP" ? undefined : [5, 3],
          brk: x.brk,
          label: k,
          scale: false,
        })),
      };
    },
  },

  orb: {
    label: "Opening range",
    full: "High / low of the first minutes of each day",
    group: "overlay",
    intradayOnly: true,
    params: [N("minutes", "Minutes", 15, 1, 120)],
    title: (p) => `Opening range ${p.minutes}m`,
    compute: (x, p) => {
      const end = 555 + p.minutes; // 09:15 + n
      const hi = blank(x.c.length);
      const lo = blank(x.c.length);
      const range = new Map();
      x.c.forEach((k, i) => {
        if (minuteOf(k.time) < end) {
          const r = range.get(x.days[i]) || { high: -Infinity, low: Infinity };
          r.high = Math.max(r.high, k.high);
          r.low = Math.min(r.low, k.low);
          range.set(x.days[i], r);
        }
      });
      x.c.forEach((k, i) => {
        const r = range.get(x.days[i]);
        if (r && minuteOf(k.time) >= end) {
          hi[i] = r.high;
          lo[i] = r.low;
        }
      });
      return {
        lines: [
          { name: "ORH", values: hi, color: "#1c7ed6", width: 1.2, brk: x.brk, label: "ORH", scale: false },
          { name: "ORL", values: lo, color: "#1c7ed6", width: 1.2, brk: x.brk, label: "ORL", scale: false },
        ],
      };
    },
  },

  rsi: {
    label: "RSI",
    full: "Relative strength index",
    group: "panel",
    params: [N("period", "Period", 14, 2)],
    title: (p) => `RSI ${p.period}`,
    compute: (x, p, color) => {
      const c = x.close;
      const gain = c.map((v, i) => (i === 0 ? null : Math.max(0, v - c[i - 1])));
      const loss = c.map((v, i) => (i === 0 ? null : Math.max(0, c[i - 1] - v)));
      const ag = rma(gain, p.period);
      const al = rma(loss, p.period);
      const vals = c.map((_, i) => (ok(ag[i]) ? (al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i])) : null));
      return { lines: [{ name: `RSI ${p.period}`, values: vals, color, width: 1.4 }], levels: [{ value: 70, color: "#e03131" }, { value: 50, color: "#ced4da" }, { value: 30, color: "#2f9e44" }], fixed: [0, 100] };
    },
  },

  macd: {
    label: "MACD",
    full: "Moving average convergence divergence",
    group: "panel",
    params: [N("fast", "Fast", 12), N("slow", "Slow", 26), N("signal", "Signal", 9)],
    title: (p) => `MACD ${p.fast} ${p.slow} ${p.signal}`,
    compute: (x, p, color) => {
      const f = ema(x.close, p.fast);
      const s = ema(x.close, p.slow);
      const line = f.map((v, i) => (ok(v) && ok(s[i]) ? v - s[i] : null));
      const sig = ema(line, p.signal);
      const hist = line.map((v, i) => (ok(v) && ok(sig[i]) ? v - sig[i] : null));
      return {
        lines: [
          { name: "MACD", values: line, color, width: 1.4 },
          { name: "Signal", values: sig, color: "#e8590c", width: 1.2 },
        ],
        hist: { values: hist, colors: hist.map((v) => (v >= 0 ? "rgba(38,166,154,0.55)" : "rgba(239,83,80,0.55)")) },
        levels: [{ value: 0, color: "#ced4da" }],
      };
    },
  },

  atr: {
    label: "ATR",
    full: "Average true range",
    group: "panel",
    params: [N("period", "Period", 14)],
    title: (p) => `ATR ${p.period}`,
    compute: (x, p, color) => ({ lines: [{ name: `ATR ${p.period}`, values: atr(x.c, p.period), color, width: 1.4 }] }),
  },
};

export const defaultParams = (type) => Object.fromEntries(REGISTRY[type].params.map((p) => [p.key, p.def]));

export const titleOf = (ind) => REGISTRY[ind.type].title(ind.params);

/** compute every active indicator: { overlays: [result], panels: [result + title] } */
export const computeIndicators = (candles, list, { intraday }) => {
  const overlays = [];
  const panels = [];
  if (!candles.length) return { overlays, panels };
  const ctx = makeCtx(candles);
  for (const ind of list) {
    const def = REGISTRY[ind.type];
    if (!def || ind.hidden) continue;
    if (def.intradayOnly && !intraday) continue;
    if (def.needsVolume && !ctx.hasVol) continue;
    const res = def.compute(ctx, ind.params, ind.color);
    const item = { ...res, uid: ind.uid, title: def.title(ind.params), color: ind.color };
    (def.group === "panel" ? panels : overlays).push(item);
  }
  return { overlays, panels };
};

/* ---------- candle types ---------- */

export const CANDLE_TYPES = [
  { value: "candles", label: "Candles" },
  { value: "hollow", label: "Hollow candles" },
  { value: "bars", label: "Bars (OHLC)" },
  { value: "line", label: "Line" },
  { value: "area", label: "Area" },
  { value: "heikin", label: "Heikin Ashi" },
];

export const heikinAshi = (c) => {
  const out = [];
  for (let i = 0; i < c.length; i++) {
    const k = c[i];
    const close = (k.open + k.high + k.low + k.close) / 4;
    const open = i === 0 ? (k.open + k.close) / 2 : (out[i - 1].open + out[i - 1].close) / 2;
    out.push({ ...k, open, close, high: Math.max(k.high, open, close), low: Math.min(k.low, open, close) });
  }
  return out;
};
