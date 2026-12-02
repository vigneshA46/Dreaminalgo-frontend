import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Group, Text } from "@mantine/core";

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

export const MarketChart = ({ candles, resetKey, intraday = true, showVolume = true, initialBars = 0, onNeedMore, hasMore = false, height = 520 }) => {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [legend, setLegend] = useState(null);
  const [size, setSize] = useState({ w: 800 });

  const info = useMemo(() => candles.map((c) => parts(c.time)), [candles]);
  const hasVol = showVolume && candles.some((c) => c.volume > 0);

  // everything the interaction changes lives in a ref and is drawn on the next animation frame
  const st = useRef({ spacing: 7, offset: 6, manual: null, mouse: null, raf: 0, drag: null, pointers: new Map(), lastKey: null, lastCandles: [] });
  const props = useRef({});
  props.current = { candles, info, intraday, hasVol, hasMore, onNeedMore, height, initialBars, resetKey };

  const plotW = () => size.w - AXIS_W;
  const plotH = () => height - AXIS_H;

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
    const { candles: cs } = props.current;
    const { lo, hi } = visible();
    let a = Infinity;
    let b = -Infinity;
    for (let i = lo; i <= hi; i++) {
      a = Math.min(a, cs[i].low);
      b = Math.max(b, cs[i].high);
    }
    if (!Number.isFinite(a)) return { lo: 0, hi: 1 };
    const p = (b - a) * 0.06 || 1;
    return { lo: a - p, hi: b + p + (props.current.hasVol ? (b - a) * 0.18 : 0) };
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
    const { candles: cs, info: inf, intraday: intra, hasVol: vol, height: H } = props.current;
    const W = size.w;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.font = "11px -apple-system, system-ui, sans-serif";
    const pw = plotW();
    const ph = plotH();
    const n = cs.length;
    if (!n) return;
    const s = st.current;
    const { lo: iLo, hi: iHi } = visible();
    const pr = priceRange();
    const y = (v) => ((pr.hi - v) / (pr.hi - pr.lo)) * ph;

    // grid + price labels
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

    // day separators + time labels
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
      g.lineTo(xx, ph);
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = "#868e96";
    const dayLabel = (p) => (intra ? `${p.d} ${MONTHS[p.mo - 1]}` : p.mo === 1 ? String(p.y) : MONTHS[p.mo - 1]);
    const used = [];
    const put = (i, text, bold) => {
      const xx = xOf(i);
      if (xx < 14 || xx > pw - 14) return;
      if (used.some((u) => Math.abs(u - xx) < 52)) return;
      used.push(xx);
      g.font = `${bold ? "600 " : ""}11px -apple-system, system-ui, sans-serif`;
      g.fillStyle = bold ? "#495057" : "#868e96";
      g.fillText(text, xx, ph + 17);
    };
    for (const i of starts) put(i, dayLabel(inf[i]), true);
    if (iLo === 0 || !starts.length || starts[0] > iLo) put(iLo, dayLabel(inf[iLo]), true);
    const every = Math.max(1, Math.ceil(64 / s.spacing));
    if (intra) for (let i = Math.ceil(iLo / every) * every; i <= iHi; i += every) put(i, `${pad(inf[i].h)}:${pad(inf[i].mi)}`, false);
    else for (let i = Math.ceil(iLo / every) * every; i <= iHi; i += every) put(i, `${inf[i].d} ${MONTHS[inf[i].mo - 1]}`, false);
    g.font = "11px -apple-system, system-ui, sans-serif";

    // candles + volume
    let vmax = 0;
    if (vol) for (let i = iLo; i <= iHi; i++) vmax = Math.max(vmax, cs[i].volume || 0);
    const bw = Math.max(1, Math.min(18, s.spacing * 0.72));
    g.save();
    g.beginPath();
    g.rect(0, 0, pw, ph);
    g.clip();
    for (let i = iLo; i <= iHi; i++) {
      const c = cs[i];
      const xx = Math.round(xOf(i)) + 0.5;
      const col = c.close >= c.open ? UP : DOWN;
      if (vol && c.volume > 0) {
        const vh = (c.volume / vmax) * ph * 0.16;
        g.fillStyle = c.close >= c.open ? "rgba(38,166,154,0.35)" : "rgba(239,83,80,0.35)";
        g.fillRect(xx - bw / 2, ph - vh, bw, vh);
      }
      g.strokeStyle = col;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(xx, y(c.high));
      g.lineTo(xx, y(c.low));
      g.stroke();
      const top = y(Math.max(c.open, c.close));
      g.fillRect(xx - bw / 2, top, bw, Math.max(1, Math.abs(y(c.open) - y(c.close))));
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

    // axes frame
    g.strokeStyle = "#dee2e6";
    g.beginPath();
    g.moveTo(pw + 0.5, 0);
    g.lineTo(pw + 0.5, ph);
    g.moveTo(0, ph + 0.5);
    g.lineTo(W, ph + 0.5);
    g.stroke();
    if (vol && vmax) {
      g.fillStyle = "#adb5bd";
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillText(`Vol max ${fmtVol(vmax)}`, 6, ph - 6);
    }

    // crosshair
    const m = s.mouse;
    if (m && m.x >= 0 && m.x <= pw && m.y >= 0 && m.y <= ph && !s.drag) {
      const i = Math.max(0, Math.min(n - 1, iOf(m.x)));
      const xx = Math.round(xOf(i)) + 0.5;
      g.strokeStyle = "#868e96";
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(xx, 0);
      g.lineTo(xx, ph);
      g.moveTo(0, m.y);
      g.lineTo(pw, m.y);
      g.stroke();
      g.setLineDash([]);
      const price = pr.hi - (m.y / ph) * (pr.hi - pr.lo);
      g.fillStyle = "#495057";
      g.fillRect(pw, m.y - 9, AXIS_W, 18);
      g.fillStyle = "#fff";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(fmt(price), pw + 6, m.y);
      const label = fmtFull(inf[i], intra);
      const tw = g.measureText(label).width + 12;
      const tx = Math.max(0, Math.min(pw - tw, xx - tw / 2));
      g.fillStyle = "#495057";
      g.fillRect(tx, ph + 4, tw, 18);
      g.fillStyle = "#fff";
      g.fillText(label, tx + 6, ph + 13);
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
  }, [candles, resetKey, size.w, height]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(schedule, [size.w, height, hasVol, intraday]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  // ----- interaction -----
  const zoneOf = (x, y) => (x > plotW() ? "price" : y > plotH() ? "time" : "plot");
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
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && z === "plot") {
        st.current.offset += e.deltaX / st.current.spacing; // trackpad sideways scroll
        clampView();
      } else if (z === "price") zoomPrice(Math.exp(e.deltaY * 0.0015), y);
      else zoomTime(Math.exp(-e.deltaY * 0.0015), z === "time" ? plotW() : x);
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
    } else if (d?.kind === "plot") {
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      d.x = p.x;
      d.y = p.y;
      s.offset += dx / s.spacing;
      clampView();
      d.vy += dy;
      if (!s.manual && Math.abs(d.vy) > 4) s.manual = { ...priceRange() }; // a clear up / down drag moves the price range (until reset)
      if (s.manual) {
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
    } else if (p.x >= 0 && p.x <= plotW() && p.y <= plotH()) {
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
      s.drag = { kind: "plot", x: q.x, y: q.y };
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
  const cursor = (z) => (z === "price" ? "ns-resize" : z === "time" ? "ew-resize" : "crosshair");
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
          style={{ width: "100%", height, display: "block", touchAction: "none", cursor: cursor(zone), userSelect: "none" }}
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
