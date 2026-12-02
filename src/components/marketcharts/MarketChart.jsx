import React, { useMemo, useRef, useState } from "react";
import { ActionIcon, Box, Group, Text, Tooltip } from "@mantine/core";
import { IconChevronLeft, IconChevronRight, IconRefresh, IconZoomIn, IconZoomOut } from "@tabler/icons-react";

/*
 * Candlestick + volume chart in plain SVG for stored market data (one or many days).
 * candles: [{ date, time, open, high, low, close, volume? }]  oldest first; candles are placed one after another,
 * a dashed line with the date marks where a new day starts.
 */

const W = 1000;
const H = 340;
const VOL_H = 64;
const PAD = { l: 8, r: 64, t: 12, b: 24 };
const UP = "#2f9e44";
const DOWN = "#e03131";

const fmt = (v) => (Math.abs(v) >= 1000 ? v.toFixed(1) : v.toFixed(2));
const fmtVol = (v) => (v >= 1e7 ? `${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(2)}L` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(v));
const shortDate = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** 1-minute bars of one day -> candles of `tf` minutes, buckets anchored at 09:15 */
export const aggregate = (date, bars, tf) => {
  if (tf <= 1) return bars.map((b) => ({ date, time: b[0], open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] }));
  const out = [];
  let cur = null;
  let curKey = null;
  for (const b of bars) {
    const [h, m] = b[0].split(":").map(Number);
    const key = Math.floor((h * 60 + m - 555) / tf);
    if (key !== curKey) {
      const start = 555 + key * tf;
      cur = { date, time: `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`, open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] || 0 };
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

export const MarketChart = ({ candles, showVolume = true, daily = false }) => {
  const n = candles.length;
  const [view, setView] = useState({ start: 0, count: n, key: n });
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  // a new data set (other leg, day, timeframe) shows everything again
  const v = view.key === n ? view : { start: 0, count: n, key: n };
  const start = Math.max(0, Math.min(v.start, Math.max(n - 1, 0)));
  const count = Math.max(Math.min(8, n), Math.min(v.count, n));
  const end = Math.min(n, start + count);
  const vis = end - start;

  const hasVol = showVolume && candles.some((c) => c.volume > 0);
  const volH = hasVol ? VOL_H : 0;
  const plotH = H - PAD.t - PAD.b - volH;

  const stats = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    let vmax = 0;
    for (let i = start; i < end; i++) {
      lo = Math.min(lo, candles[i].low);
      hi = Math.max(hi, candles[i].high);
      vmax = Math.max(vmax, candles[i].volume || 0);
    }
    const pad = (hi - lo) * 0.06 || 1;
    return { lo: lo - pad, hi: hi + pad, vmax };
  }, [candles, start, end]);

  if (!n) return <Text size="sm" c="dimmed">No candles for this chart.</Text>;

  const { lo, hi, vmax } = stats;
  const plotW = W - PAD.l - PAD.r;
  const step = plotW / vis;
  const x = (i) => PAD.l + (i - start + 0.5) * step;
  const y = (val) => PAD.t + ((hi - val) / (hi - lo)) * plotH;
  const bodyW = Math.max(1, Math.min(14, step * 0.7));
  const volTop = PAD.t + plotH + 6;
  const vy = (val) => volTop + (volH - 8) * (1 - val / (vmax || 1));

  const yTicks = Array.from({ length: 6 }, (_, k) => lo + ((hi - lo) * k) / 5);
  const idx = Array.from({ length: vis }, (_, k) => start + k);
  const multiDay = !daily && candles[start].date !== candles[end - 1].date;
  const labelEvery = Math.max(1, Math.ceil(vis / 9));

  const zoom = (factor) => {
    const mid = start + vis / 2;
    const c = Math.max(Math.min(8, n), Math.min(n, Math.round(vis * factor)));
    setView({ start: Math.max(0, Math.min(n - c, Math.round(mid - c / 2))), count: c, key: n });
  };
  const pan = (dir) => {
    const d = Math.max(1, Math.round(vis * 0.3)) * dir;
    setView({ start: Math.max(0, Math.min(n - vis, start + d)), count: vis, key: n });
  };
  const onMove = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(start, Math.min(end - 1, Math.floor((px - PAD.l) / step) + start)));
  };

  const hc = hover !== null ? candles[hover] : null;
  const label = (i) => (daily ? shortDate(candles[i].date) : multiDay ? `${shortDate(candles[i].date)} ${candles[i].time}` : candles[i].time);

  return (
    <Box>
      <Group justify="flex-end" mb={4} gap={4}>
        <Tooltip label="Pan left"><ActionIcon variant="subtle" size="sm" onClick={() => pan(-1)} aria-label="Pan left"><IconChevronLeft size={16} /></ActionIcon></Tooltip>
        <Tooltip label="Pan right"><ActionIcon variant="subtle" size="sm" onClick={() => pan(1)} aria-label="Pan right"><IconChevronRight size={16} /></ActionIcon></Tooltip>
        <Tooltip label="Zoom in"><ActionIcon variant="subtle" size="sm" onClick={() => zoom(0.6)} aria-label="Zoom in"><IconZoomIn size={16} /></ActionIcon></Tooltip>
        <Tooltip label="Zoom out"><ActionIcon variant="subtle" size="sm" onClick={() => zoom(1.6)} aria-label="Zoom out"><IconZoomOut size={16} /></ActionIcon></Tooltip>
        <Tooltip label="Show everything"><ActionIcon variant="subtle" size="sm" onClick={() => setView({ start: 0, count: n, key: n })} aria-label="Reset"><IconRefresh size={16} /></ActionIcon></Tooltip>
      </Group>

      <Box pos="relative">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", cursor: "crosshair" }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#dee2e6" strokeWidth="0.6" />
              <text x={W - PAD.r + 4} y={y(t) + 3} fontSize="10" fill="#868e96">{fmt(t)}</text>
            </g>
          ))}

          {idx.filter((_, k) => k % labelEvery === 0).map((i) => (
            <text key={i} x={x(i)} y={H - 7} fontSize="10" textAnchor="middle" fill="#868e96">{label(i)}</text>
          ))}

          {/* new day marks */}
          {!daily && idx.filter((i) => i > start && candles[i].date !== candles[i - 1].date).map((i) => (
            <g key={`d${i}`}>
              <line x1={x(i) - step / 2} x2={x(i) - step / 2} y1={PAD.t} y2={H - PAD.b} stroke="#adb5bd" strokeWidth="0.8" strokeDasharray="4 3" />
              <text x={x(i) - step / 2 + 3} y={PAD.t + 9} fontSize="9" fill="#868e96">{shortDate(candles[i].date)}</text>
            </g>
          ))}

          {idx.map((i) => {
            const c = candles[i];
            const col = c.close >= c.open ? UP : DOWN;
            const top = y(Math.max(c.open, c.close));
            const bh = Math.max(1, Math.abs(y(c.open) - y(c.close)));
            return (
              <g key={i}>
                <line x1={x(i)} x2={x(i)} y1={y(c.high)} y2={y(c.low)} stroke={col} strokeWidth="1" />
                <rect x={x(i) - bodyW / 2} y={top} width={bodyW} height={bh} fill={col} stroke={col} strokeWidth="1" />
                {hasVol && c.volume > 0 && (
                  <rect x={x(i) - bodyW / 2} y={vy(c.volume)} width={bodyW} height={volTop + volH - 8 - vy(c.volume)} fill={col} opacity="0.35" />
                )}
              </g>
            );
          })}

          {hasVol && (
            <text x={PAD.l + 2} y={volTop + 8} fontSize="9" fill="#868e96">Volume · max {fmtVol(vmax)}</text>
          )}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#868e96" strokeWidth="0.8" strokeDasharray="3 3" />}
        </svg>

        {hc && (
          <Box
            pos="absolute"
            top={6}
            left={10}
            p={6}
            style={{ background: "rgba(255,255,255,0.94)", border: "1px solid #dee2e6", borderRadius: 6, pointerEvents: "none", fontSize: 11, lineHeight: 1.4 }}
          >
            <b>{daily ? hc.date : `${hc.date} ${hc.time}`}</b>
            <div>O {fmt(hc.open)} · H {fmt(hc.high)} · L {fmt(hc.low)} · C {fmt(hc.close)}</div>
            {hc.volume > 0 && <div>Volume {hc.volume.toLocaleString("en-IN")}</div>}
          </Box>
        )}
      </Box>
    </Box>
  );
};
