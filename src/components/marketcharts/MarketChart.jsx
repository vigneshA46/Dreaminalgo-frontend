import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Group, Text } from "@mantine/core";
import { computeIndicators, heikinAshi } from "./indicators";

/*
 * Candlestick + volume chart drawn on a canvas with our own code (no chart library, no third-party branding).
 *  - drag the chart to scroll through the days, mouse wheel to zoom the time axis around the cursor
 *  - drag the price axis (right) or use the wheel over it to zoom the price; drag up / down on the chart to move the price range
 *  - drag the time axis (bottom) to zoom the time; double-click an axis to reset it, double-click the chart to fit everything
 *  - touch: drag to scroll, pinch to zoom
 *  - reaching the left edge calls onNeedMore() so older days can be loaded (the view stays on the same candles)
 * candles: [{ time, open, high, low, close, volume? }] oldest first. time = unix seconds shifted to the IST wall clock
 * (intraday, see toTs) or "YYYY-MM-DD" (daily).
 */

const UP = "#26a69a";
const DOWN = "#ef5350";
const AXIS_W = 66;
const AXIS_H = 26;
const PANEL_H = 120;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" + "HH:MM" -> seconds, as if the IST wall clock were UTC */
export const toTs = (date, hhmm) => {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) / 1000;
};

/** 1-minute bars of one day -> candles of `tf` minutes, buckets anchored at 09:15 */
export const aggregate = (date, bars, tf) => {
  const out = [];
  let cur = null;
  let curKey = null;
  for (const b of bars) {
    const [h, m] = b[0].split(":").map(Number);
    const key = tf <= 1 ? b[0] : Math.floor((h * 60 + m - 555) / tf);
    if (key !== curKey) {
      const start = tf <= 1 ? h * 60 + m : 555 + key * tf;
      cur = { time: toTs(date, `${pad(Math.floor(start / 60))}:${pad(start % 60)}`), open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] || 0 };
      out.push(cur);
      curKey = key;
    } else {
      cur.high = Math.max(cur.high, b[2]);
      cur.low = Math.min(cur.low, b[3]);
      cur.close = b[4];
      cur.volume += b[5] || 0;
    }
  }
  return out;
};

const parts = (t) => {
  if (typeof t === "string") return { y: +t.slice(0, 4), mo: +t.slice(5, 7), d: +t.slice(8, 10), h: 0, mi: 0 };
  const x = new Date(t * 1000);
  return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate(), h: x.getUTCHours(), mi: x.getUTCMinutes() };
};
const dayKey = (p) => p.y * 10000 + p.mo * 100 + p.d;
const fmtFull = (p, intraday) => `${p.y}-${pad(p.mo)}-${pad(p.d)}${intraday ? ` ${pad(p.h)}:${pad(p.mi)}` : ""}`;
const fmt = (v) => (Math.abs(v) >= 1000 ? v.toFixed(1) : v.toFixed(2));
const fmtVol = (v) => (v >= 1e7 ? `${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(2)}L` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.round(v)));

/** a "nice" grid step for about `count` lines over `range` */
const niceStep = (range, count) => {
  const raw = range / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag;
};

const NONE = [];
export const MarketChart = ({ candles, resetKey, intraday = true, showVolume = true, initialBars = 0, onNeedMore, hasMore = false, height = 520, candleType = "candles", indicators = [], warmup = NONE }) => {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [legend, setLegend] = useState(null);
  const [size, setSize] = useState({ w: 800 });

  const info = useMemo(() => candles.map((c) => parts(c.time)), [candles]);
  const hasVol = showVolume && candles.some((c) => c.volume > 0);
  // Heikin Ashi is recursive: run it over earlier candles too, so the first visible bar is already converged
  const disp = useMemo(() => (candleType === "heikin" ? heikinAshi([...warmup, ...candles]).slice(warmup.length) : candles), [candles, candleType, warmup]);
  const ind = useMemo(() => computeIndicators(candles, indicators, { intraday }), [candles, indicators, intraday]);
  const nP = ind.panels.length;
  const totalH = height + nP * PANEL_H; // the price chart keeps `height`, every panel adds its own block

  // everything the interaction changes lives in a ref and is drawn on the next animation frame
  const st = useRef({ spacing: 7, offset: 6, manual: null, mouse: null, raf: 0, drag: null, pointers: new Map(), lastKey: null, lastCandles: [] });
  const props = useRef({});
  props.current = { candles, disp, ind, candleType, info, intraday, hasVol, hasMore, onNeedMore, height, totalH, initialBars, resetKey };

  const plotW = () => size.w - AXIS_W;
  const plotH = () => height - AXIS_H; // the price chart
  const bottomY = () => totalH - AXIS_H; // where the time axis starts

  // ----- view maths -----
  const clampView = () => {
    const s = st.current;
    const n = props.current.candles.length;
    const pw = plotW();
    s.spacing = Math.max(0.15, Math.min(80, s.spacing));
    s.offset = Math.max(2.5 - n, Math.min(pw / s.spacing - 2.5, s.offset));
  };
  const xOf = (i) => plotW() - (props.current.candles.length - 1 - i + st.current.offset + 0.5) * st.current.spacing;
  const iOf = (x) => Math.round(props.current.candles.length - 1 + st.current.offset + 0.5 - (plotW() - x) / st.current.spacing - 0.5);
  const visible = () => {
    const n = props.current.candles.length;
    const s = st.current;
    return { lo: Math.max(0, Math.floor(n - 1 + s.offset + 0.5 - plotW() / s.spacing)), hi: Math.min(n - 1, Math.ceil(n - 1 + s.offset + 0.5)) };
  };
  const priceRange = () => {
    const s = st.current;
    if (s.manual) return s.manual;
    const { disp: ds, ind: indi, candleType: ct } = props.current;
    const { lo, hi } = visible();
    const lineType = ct === "line" || ct === "area";
    let a = Infinity;
    let b = -Infinity;
    for (let i = lo; i <= hi; i++) {
      a = Math.min(a, lineType ? ds[i].close : ds[i].low);
      b = Math.max(b, lineType ? ds[i].close : ds[i].high);
    }
    if (!Number.isFinite(a)) return { lo: 0, hi: 1 };
    for (const o of indi.overlays) {
      for (const ln of o.lines) {
        if (ln.scale === false) continue;
        for (let i = lo; i <= hi; i++) {
          const v = ln.values[i];
          if (v !== null) {
            a = Math.min(a, v);
            b = Math.max(b, v);
          }
        }
      }
    }
    const p = (b - a) * 0.06 || 1;
    return { lo: a - p, hi: b + p + (props.current.hasVol && !lineType ? (b - a) * 0.18 : 0) };
  };

  const fit = (bars) => {
    const s = st.current;
    const n = props.current.candles.length;
    const want = bars > 0 && n > bars ? bars : n;
    s.spacing = Math.max(0.15, plotW() / (want + 8));
    s.offset = 6;
    s.manual = null;
    clampView();
  };

  // ----- drawing -----
  const draw = () => {
    st.current.raf = 0;
    const cv = canvas.current;
    if (!cv) return;
    const { candles: cs, disp: ds, ind: indi, candleType: ct, info: inf, intraday: intra, hasVol: vol, totalH: H } = props.current;
    const W = size.w;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const FONT = "11px -apple-system, system-ui, sans-serif";
    g.font = FONT;
    const pw = plotW();
    const ph = plotH();
    const by = bottomY();
    const n = cs.length;
    if (!n) return;
    const s = st.current;
    const { lo: iLo, hi: iHi } = visible();
    const pr = priceRange();
    const y = (v) => ((pr.hi - v) / (pr.hi - pr.lo)) * ph;
    const lineType = ct === "line" || ct === "area";

    // ---- price grid + labels
    const step = niceStep(pr.hi - pr.lo, Math.max(3, Math.floor(ph / 70)));
    g.textBaseline = "middle";
    for (let v = Math.ceil(pr.lo / step) * step; v <= pr.hi; v += step) {
      const yy = y(v);
      g.strokeStyle = "#f1f3f5";
      g.beginPath();
      g.moveTo(0, yy);
      g.lineTo(pw, yy);
      g.stroke();
      g.fillStyle = "#868e96";
      g.textAlign = "left";
      g.fillText(fmt(v), pw + 6, yy);
    }

    // ---- day separators (through every pane) + time labels
    g.textBaseline = "alphabetic";
    g.textAlign = "center";
    const starts = [];
    for (let i = Math.max(1, iLo); i <= iHi; i++) {
      const a = inf[i - 1];
      const b = inf[i];
      if (intra ? dayKey(a) !== dayKey(b) : a.mo !== b.mo) starts.push(i);
    }
    g.strokeStyle = "#dee2e6";
    g.setLineDash([3, 3]);
    for (const i of starts) {
      const xx = xOf(i) - s.spacing / 2;
      g.beginPath();
      g.moveTo(xx, 0);
      g.lineTo(xx, by);
      g.stroke();
    }
    g.setLineDash([]);
    const dayLabel = (p) => (intra ? `${p.d} ${MONTHS[p.mo - 1]}` : p.mo === 1 ? String(p.y) : MONTHS[p.mo - 1]);
    const used = [];
    const put = (i, text, bold) => {
      const xx = xOf(i);
      if (xx < 14 || xx > pw - 14) return;
      if (used.some((u) => Math.abs(u - xx) < 52)) return;
      used.push(xx);
      g.font = `${bold ? "600 " : ""}${FONT}`;
      g.fillStyle = bold ? "#495057" : "#868e96";
      g.fillText(text, xx, by + 17);
    };
    for (const i of starts) put(i, dayLabel(inf[i]), true);
    if (iLo === 0 || !starts.length || starts[0] > iLo) put(iLo, dayLabel(inf[iLo]), true);
    const every = Math.max(1, Math.ceil(64 / s.spacing));
    for (let i = Math.ceil(iLo / every) * every; i <= iHi; i += every) put(i, intra ? `${pad(inf[i].h)}:${pad(inf[i].mi)}` : `${inf[i].d} ${MONTHS[inf[i].mo - 1]}`, false);
    g.font = FONT;

    // ---- price pane: candles / volume / indicators (clipped to the pane)
    g.save();
    g.beginPath();
    g.rect(0, 0, pw, ph);
    g.clip();

    let vmax = 0;
    if (vol) for (let i = iLo; i <= iHi; i++) vmax = Math.max(vmax, cs[i].volume || 0);
    const bw = Math.max(1, Math.min(18, s.spacing * 0.72));
    if (vol && !lineType) {
      for (let i = iLo; i <= iHi; i++) {
        if (!(cs[i].volume > 0)) continue;
        const vh = (cs[i].volume / vmax) * ph * 0.16;
        g.fillStyle = cs[i].close >= cs[i].open ? "rgba(38,166,154,0.3)" : "rgba(239,83,80,0.3)";
        g.fillRect(Math.round(xOf(i)) - bw / 2, ph - vh, bw, vh);
      }
    }

    if (lineType) {
      const a = Math.max(0, iLo - 1);
      const b = Math.min(n - 1, iHi + 1);
      g.beginPath();
      for (let i = a; i <= b; i++) (i === a ? g.moveTo(xOf(i), y(ds[i].close)) : g.lineTo(xOf(i), y(ds[i].close)));
      if (ct === "area") {
        const grad = g.createLinearGradient(0, 0, 0, ph);
        grad.addColorStop(0, "rgba(28,126,214,0.28)");
        grad.addColorStop(1, "rgba(28,126,214,0.02)");
        const path = new Path2D();
        for (let i = a; i <= b; i++) (i === a ? path.moveTo(xOf(i), y(ds[i].close)) : path.lineTo(xOf(i), y(ds[i].close)));
        path.lineTo(xOf(b), ph);
        path.lineTo(xOf(a), ph);
        path.closePath();
        g.fillStyle = grad;
        g.fill(path);
      }
      g.strokeStyle = "#1c7ed6";
      g.lineWidth = 1.6;
      g.lineJoin = "round";
      g.stroke();
      g.lineWidth = 1;
    } else {
      for (let i = iLo; i <= iHi; i++) {
        const c = ds[i];
        const xx = Math.round(xOf(i)) + 0.5;
        const up = c.close >= c.open;
        const col = up ? UP : DOWN;
        g.strokeStyle = col;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(xx, y(c.high));
        g.lineTo(xx, y(c.low));
        if (ct === "bars") {
          const tick = Math.max(2, Math.min(9, s.spacing * 0.4));
          g.moveTo(xx - tick, y(c.open));
          g.lineTo(xx, y(c.open));
          g.moveTo(xx, y(c.close));
          g.lineTo(xx + tick, y(c.close));
          g.stroke();
        } else {
          g.stroke();
          const top = y(Math.max(c.open, c.close));
          const bh = Math.max(1, Math.abs(y(c.open) - y(c.close)));
          if (ct === "hollow" && up && bw > 3) {
            g.fillStyle = "#fff";
            g.fillRect(xx - bw / 2, top, bw, bh);
            g.strokeRect(xx - bw / 2 + 0.5, top + 0.5, bw - 1, Math.max(0, bh - 1));
          } else g.fillRect(xx - bw / 2, top, bw, bh);
        }
      }
    }

    // indicator lines on the price pane (bands first, so the lines stay on top)
    for (const o of indi.overlays) {
      for (const bnd of o.bands || []) {
        g.fillStyle = `${bnd.color}22`;
        g.beginPath();
        let started = false;
        const pts = [];
        for (let i = Math.max(0, iLo - 1); i <= Math.min(n - 1, iHi + 1); i++) if (bnd.upper[i] !== null && bnd.lower[i] !== null) pts.push(i);
        pts.forEach((i, k) => (k === 0 ? g.moveTo(xOf(i), y(bnd.upper[i])) : g.lineTo(xOf(i), y(bnd.upper[i]))));
        for (let k = pts.length - 1; k >= 0; k--) g.lineTo(xOf(pts[k]), y(bnd.lower[pts[k]]));
        started = pts.length > 1;
        if (started) g.fill();
      }
    }
    for (const o of indi.overlays) {
      for (const ln of o.lines) {
        g.lineWidth = ln.width || 1.4;
        g.setLineDash(ln.dash || []);
        g.lineJoin = "round";
        let segEnd = null; // last drawn index of the current segment, for the level label
        const flush = (i) => {
          if (ln.label && segEnd !== null && s.spacing > 0.8) {
            const x0 = xOf(segEnd);
            g.fillStyle = ln.color;
            g.font = "9px -apple-system, system-ui, sans-serif";
            g.textAlign = "right";
            g.textBaseline = "bottom";
            g.fillText(ln.label, Math.min(pw - 4, x0), y(ln.values[segEnd]) - 2);
            g.font = FONT;
          }
          segEnd = null;
        };
        g.strokeStyle = ln.color;
        let prev = -1;
        for (let i = Math.max(0, iLo - 1); i <= Math.min(n - 1, iHi + 1); i++) {
          const v = ln.values[i];
          if (v === null) {
            if (prev >= 0) flush(i);
            prev = -1;
            continue;
          }
          const joinable = prev >= 0 && !(ln.brk && ln.brk[i]) && (!ln.colors || ln.colors[i] === ln.colors[prev]);
          if (joinable) {
            if (ln.colors) g.strokeStyle = ln.colors[i];
            g.beginPath();
            g.moveTo(xOf(prev), y(ln.values[prev]));
            g.lineTo(xOf(i), y(v));
            g.stroke();
          } else if (prev >= 0) flush(i);
          segEnd = i;
          prev = i;
        }
        if (prev >= 0) flush(n);
        g.setLineDash([]);
        g.lineWidth = 1;
        g.textBaseline = "alphabetic";
      }
    }

    // last price line
    const lastC = cs[n - 1];
    const ly = y(lastC.close);
    if (ly >= 0 && ly <= ph) {
      g.strokeStyle = lastC.close >= lastC.open ? UP : DOWN;
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(0, ly);
      g.lineTo(pw, ly);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
    if (ly >= 8 && ly <= ph - 8) {
      g.fillStyle = lastC.close >= lastC.open ? UP : DOWN;
      g.fillRect(pw, ly - 9, AXIS_W, 18);
      g.fillStyle = "#fff";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(fmt(lastC.close), pw + 6, ly);
    }
    if (vol && vmax && !lineType) {
      g.fillStyle = "#adb5bd";
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillText(`Vol max ${fmtVol(vmax)}`, 6, ph - 6);
    }

    // ---- panels (RSI, MACD, ATR ...): each has its own scale
    const m = s.mouse;
    const hovI = m && m.x >= 0 && m.x <= pw ? Math.max(0, Math.min(n - 1, iOf(m.x))) : n - 1;
    const panelRanges = indi.panels.map((pn, k) => {
      const top = ph + k * PANEL_H;
      let lo2 = Infinity;
      let hi2 = -Infinity;
      if (pn.fixed) [lo2, hi2] = pn.fixed;
      else {
        const feed = (v) => {
          if (v !== null && v !== undefined) {
            lo2 = Math.min(lo2, v);
            hi2 = Math.max(hi2, v);
          }
        };
        for (let i = iLo; i <= iHi; i++) {
          for (const ln of pn.lines) feed(ln.values[i]);
          if (pn.hist) feed(pn.hist.values[i]);
        }
        if (pn.hist) {
          lo2 = Math.min(lo2, 0);
          hi2 = Math.max(hi2, 0);
        }
        if (!Number.isFinite(lo2)) [lo2, hi2] = [0, 1];
        const pd = (hi2 - lo2) * 0.1 || 1;
        lo2 -= pd;
        hi2 += pd;
      }
      return { top, lo: lo2, hi: hi2, y: (v) => top + 14 + ((hi2 - v) / (hi2 - lo2)) * (PANEL_H - 22) };
    });
    indi.panels.forEach((pn, k) => {
      const r = panelRanges[k];
      g.strokeStyle = "#dee2e6";
      g.beginPath();
      g.moveTo(0, r.top + 0.5);
      g.lineTo(W, r.top + 0.5);
      g.stroke();
      g.save();
      g.beginPath();
      g.rect(0, r.top + 1, pw, PANEL_H - 1);
      g.clip();
      for (const lv of pn.levels || []) {
        g.strokeStyle = lv.color;
        g.setLineDash([4, 3]);
        g.beginPath();
        g.moveTo(0, r.y(lv.value));
        g.lineTo(pw, r.y(lv.value));
        g.stroke();
        g.setLineDash([]);
      }
      if (pn.hist) {
        const zero = r.y(0);
        for (let i = iLo; i <= iHi; i++) {
          const v = pn.hist.values[i];
          if (v === null) continue;
          g.fillStyle = pn.hist.colors[i];
          const yy = r.y(v);
          g.fillRect(xOf(i) - bw / 2, Math.min(yy, zero), bw, Math.max(1, Math.abs(zero - yy)));
        }
      }
      for (const ln of pn.lines) {
        g.strokeStyle = ln.color;
        g.lineWidth = ln.width || 1.4;
        g.lineJoin = "round";
        g.beginPath();
        let on = false;
        for (let i = Math.max(0, iLo - 1); i <= Math.min(n - 1, iHi + 1); i++) {
          const v = ln.values[i];
          if (v === null) {
            on = false;
            continue;
          }
          if (on) g.lineTo(xOf(i), r.y(v));
          else g.moveTo(xOf(i), r.y(v));
          on = true;
        }
        g.stroke();
        g.lineWidth = 1;
      }
      g.restore();
      // axis labels + title with the values under the cursor
      g.fillStyle = "#868e96";
      g.textAlign = "left";
      g.textBaseline = "middle";
      const ps = niceStep(r.hi - r.lo, 3);
      for (let v = Math.ceil(r.lo / ps) * ps; v <= r.hi; v += ps) {
        const yy = r.y(v);
        if (yy > r.top + 12 && yy < r.top + PANEL_H - 4) g.fillText(fmt(v), pw + 6, yy);
      }
      g.textAlign = "left";
      g.textBaseline = "top";
      g.fillStyle = "#495057";
      g.font = `600 ${FONT}`;
      g.fillText(pn.title, 6, r.top + 4);
      let tx = 12 + g.measureText(pn.title).width;
      g.font = FONT;
      const vals = [...pn.lines.map((ln) => [ln.values[hovI], ln.color]), ...(pn.hist ? [[pn.hist.values[hovI], "#868e96"]] : [])];
      for (const [v, col] of vals) {
        if (v === null || v === undefined) continue;
        g.fillStyle = col;
        const t = fmt(v);
        g.fillText(t, tx, r.top + 4);
        tx += g.measureText(t).width + 8;
      }
    });

    // ---- axes frame
    g.strokeStyle = "#dee2e6";
    g.beginPath();
    g.moveTo(pw + 0.5, 0);
    g.lineTo(pw + 0.5, by);
    g.moveTo(0, by + 0.5);
    g.lineTo(W, by + 0.5);
    g.stroke();

    // ---- crosshair (vertical through all panes, horizontal in the pane under the cursor)
    if (m && m.x >= 0 && m.x <= pw && m.y >= 0 && m.y <= by && !s.drag) {
      const i = Math.max(0, Math.min(n - 1, iOf(m.x)));
      const xx = Math.round(xOf(i)) + 0.5;
      g.strokeStyle = "#868e96";
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(xx, 0);
      g.lineTo(xx, by);
      g.moveTo(0, m.y);
      g.lineTo(pw, m.y);
      g.stroke();
      g.setLineDash([]);
      let label;
      if (m.y <= ph) label = fmt(pr.hi - (m.y / ph) * (pr.hi - pr.lo));
      else {
        const r = panelRanges[Math.min(panelRanges.length - 1, Math.floor((m.y - ph) / PANEL_H))];
        label = r ? fmt(r.hi - ((m.y - r.top - 14) / (PANEL_H - 22)) * (r.hi - r.lo)) : "";
      }
      if (label) {
        g.fillStyle = "#495057";
        g.fillRect(pw, m.y - 9, AXIS_W, 18);
        g.fillStyle = "#fff";
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.fillText(label, pw + 6, m.y);
      }
      const tl = fmtFull(inf[i], intra);
      const tw = g.measureText(tl).width + 12;
      const tx = Math.max(0, Math.min(pw - tw, xx - tw / 2));
      g.fillStyle = "#495057";
      g.fillRect(tx, by + 4, tw, 18);
      g.fillStyle = "#fff";
      g.textBaseline = "middle";
      g.textAlign = "left";
      g.fillText(tl, tx + 6, by + 13);
    }

    // older days needed?
    if (iLo < 25 && props.current.hasMore) props.current.onNeedMore?.();
  };

  const schedule = () => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(draw);
  };

  // ----- resize -----
  useEffect(() => {
    const ro = new ResizeObserver(() => setSize({ w: Math.max(300, wrap.current.clientWidth) }));
    ro.observe(wrap.current);
    setSize({ w: Math.max(300, wrap.current.clientWidth) });
    return () => ro.disconnect();
  }, []);

  // ----- data: a new data set fits the view; older days added on the left keep the view (it is anchored to the right end) -----
  useEffect(() => {
    const s = st.current;
    if (s.lastKey !== resetKey) {
      fit(initialBars);
      s.lastKey = resetKey;
    } else clampView();
    s.lastCandles = candles;
    schedule();
  }, [candles, resetKey, size.w, height, totalH]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(schedule, [size.w, height, hasVol, intraday, candleType, ind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  // ----- interaction -----
  const zoneOf = (x, y) => (y > bottomY() ? "time" : y > plotH() ? (x > plotW() ? "panelaxis" : "panel") : x > plotW() ? "price" : "plot");
  const local = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomTime = (factor, anchorX) => {
    const s = st.current;
    const pw = plotW();
    const before = (pw - anchorX) / s.spacing; // bars between the anchor and the right edge
    s.spacing = Math.max(0.15, Math.min(80, s.spacing * factor));
    s.offset += (pw - anchorX) / s.spacing - before;
    clampView();
  };
  const zoomPrice = (factor, anchorY) => {
    const s = st.current;
    const r = priceRange();
    const ph = plotH();
    const at = r.hi - (anchorY / ph) * (r.hi - r.lo);
    s.manual = { lo: at - (at - r.lo) * factor, hi: at + (r.hi - at) * factor };
  };

  useEffect(() => {
    const el = canvas.current;
    const onWheel = (e) => {
      e.preventDefault();
      const { x, y } = local(e);
      const z = zoneOf(x, y);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && (z === "plot" || z === "panel")) {
        st.current.offset += e.deltaX / st.current.spacing; // trackpad sideways scroll
        clampView();
      } else if (z === "price") zoomPrice(Math.exp(e.deltaY * 0.0015), y);
      else zoomTime(Math.exp(-e.deltaY * 0.0015), z === "time" || z === "panelaxis" ? plotW() : x);
      schedule();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }); // re-bound every render so it always sees the current size

  const onDown = (e) => {
    canvas.current.setPointerCapture(e.pointerId);
    const p = local(e);
    const s = st.current;
    s.pointers.set(e.pointerId, p);
    if (s.pointers.size === 2) {
      const [a, b] = [...s.pointers.values()];
      s.drag = { kind: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2 };
    } else {
      s.drag = { kind: zoneOf(p.x, p.y), x: p.x, y: p.y };
      if (s.drag.kind === "plot") s.drag.vy = 0;
    }
    setLegend(null);
    schedule();
  };
  const onMove = (e) => {
    const p = local(e);
    const s = st.current;
    s.mouse = p;
    if (s.pointers.has(e.pointerId)) s.pointers.set(e.pointerId, p);
    const d = s.drag;
    if (d?.kind === "pinch" && s.pointers.size === 2) {
      const [a, b] = [...s.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTime(dist / d.dist, d.cx);
      d.dist = dist;
    } else if (d?.kind === "plot" || d?.kind === "panel") {
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      d.x = p.x;
      d.y = p.y;
      s.offset += dx / s.spacing;
      clampView();
      if (d.kind === "plot") d.vy += dy;
      if (d.kind === "plot" && !s.manual && Math.abs(d.vy) > 4) s.manual = { ...priceRange() }; // a clear up / down drag moves the price range (until reset)
      if (d.kind === "plot" && s.manual) {
        const r = s.manual;
        const per = (r.hi - r.lo) / plotH();
        s.manual = { lo: r.lo + dy * per, hi: r.hi + dy * per };
      }
    } else if (d?.kind === "price") {
      zoomPrice(Math.exp((p.y - d.y) * 0.006), plotH() / 2);
      d.y = p.y;
    } else if (d?.kind === "time") {
      zoomTime(Math.exp((d.x - p.x) * 0.006), plotW());
      d.x = p.x;
    } else if (p.x >= 0 && p.x <= plotW() && p.y <= bottomY()) {
      const i = Math.max(0, Math.min(props.current.candles.length - 1, iOf(p.x)));
      setLegend((l) => (l === i ? l : i));
    }
    schedule();
  };
  const onUp = (e) => {
    const s = st.current;
    s.pointers.delete(e.pointerId);
    if (s.drag?.kind === "pinch" && s.pointers.size === 1) {
      const q = [...s.pointers.values()][0];
      s.drag = { kind: "plot", x: q.x, y: q.y, vy: 0 };
    } else if (!s.pointers.size) s.drag = null;
    schedule();
  };
  const onLeave = () => {
    st.current.mouse = null;
    setLegend(null);
    schedule();
  };
  const onDouble = (e) => {
    const { x, y } = local(e);
    const z = zoneOf(x, y);
    if (z === "price") st.current.manual = null;
    else if (z === "time") fit(props.current.initialBars === 0 ? 0 : props.current.candles.length);
    else fit(0);
    schedule();
  };

  const shownIdx = legend !== null && legend < candles.length ? legend : candles.length - 1;
  const shown = candles[shownIdx];
  const cursor = (z) => (z === "price" ? "ns-resize" : z === "time" || z === "panelaxis" ? "ew-resize" : "crosshair");
  const [zone, setZone] = useState("plot");

  return (
    <Box>
      <Group justify="space-between" mb={6} wrap="wrap" gap="xs">
        <Text size="xs" c="dimmed">Drag to scroll · wheel to zoom time · drag or wheel on the price axis to zoom price · double-click to reset</Text>
        <Group gap={6}>
          <Button size="compact-xs" variant="default" onClick={() => { st.current.offset = 6; st.current.manual = null; clampView(); schedule(); }}>Latest</Button>
          <Button size="compact-xs" variant="default" onClick={() => { fit(0); schedule(); }}>Fit all</Button>
        </Group>
      </Group>
      <Box ref={wrap} pos="relative" style={{ width: "100%" }}>
        <canvas
          ref={canvas}
          style={{ width: "100%", height: totalH, display: "block", touchAction: "none", cursor: cursor(zone), userSelect: "none" }}
          onPointerDown={onDown}
          onPointerMove={(e) => {
            const p = local(e);
            const z = zoneOf(p.x, p.y);
            if (z !== zone) setZone(z);
            onMove(e);
          }}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={onLeave}
          onDoubleClick={onDouble}
        />
        {shown && ind.overlays.length > 0 && (
          <Box pos="absolute" top={30} left={10} style={{ pointerEvents: "none", fontSize: 11, lineHeight: 1.45, background: "rgba(255,255,255,0.8)", borderRadius: 4, padding: "1px 6px" }}>
            {ind.overlays.map((o) => (
              <div key={o.uid}>
                <b style={{ color: o.color }}>{o.title}</b>{" "}
                {o.lines
                  .filter((ln) => !ln.label || true)
                  .map((ln) => (ln.values[shownIdx] !== null && ln.values[shownIdx] !== undefined ? <span key={ln.name} style={{ color: ln.colors?.[shownIdx] || ln.color, marginRight: 6 }}>{o.lines.length > 1 ? `${ln.name} ` : ""}{fmt(ln.values[shownIdx])}</span> : null))}
              </div>
            ))}
          </Box>
        )}
        {shown && (
          <Box pos="absolute" top={6} left={10} style={{ pointerEvents: "none", fontSize: 12, lineHeight: 1.5, background: "rgba(255,255,255,0.85)", borderRadius: 4, padding: "2px 6px" }}>
            <b>{fmtFull(info[shownIdx], intraday)}</b>{" "}
            <span style={{ color: shown.close >= shown.open ? UP : DOWN }}>
              O {fmt(shown.open)} H {fmt(shown.high)} L {fmt(shown.low)} C {fmt(shown.close)}
              {shown.volume > 0 ? `  Vol ${shown.volume.toLocaleString("en-IN")}` : ""}
            </span>
          </Box>
        )}
      </Box>
    </Box>
  );
};
