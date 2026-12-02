import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Group, Text } from "@mantine/core";
import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart } from "lightweight-charts";

/*
 * TradingView-style chart (TradingView's open source lightweight-charts):
 *  - drag to scroll through the days, mouse wheel / pinch to zoom the time axis
 *  - drag the price axis (right) to zoom vertically, double click it to auto-fit again
 *  - hold the chart and drag up / down to move the price range
 *  - reaching the left edge calls onNeedMore() so older days can be loaded
 * candles: [{ time, open, high, low, close, volume? }] oldest first. time = unix seconds shifted to IST wall clock
 * (intraday) or "YYYY-MM-DD" (daily).
 */

const UP = "#26a69a";
const DOWN = "#ef5350";

/** "YYYY-MM-DD" + "HH:MM" -> seconds, as if the IST wall clock were UTC (the chart then shows the exchange time) */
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
      cur = { time: toTs(date, `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`), open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] || 0 };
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

const pad = (n) => String(n).padStart(2, "0");
const fmtTime = (t) => {
  if (typeof t === "string") return t;
  const d = new Date(t * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
const fmt = (v) => (Math.abs(v) >= 1000 ? v.toFixed(1) : v.toFixed(2));

export const MarketChart = ({ candles, resetKey, intraday = true, showVolume = true, initialBars = 0, onNeedMore, hasMore = false, height = 520 }) => {
  const box = useRef(null);
  const chartRef = useRef(null);
  const candleRef = useRef(null);
  const volRef = useRef(null);
  const prev = useRef({ key: null, candles: [] });
  const needMore = useRef({ fn: onNeedMore, on: hasMore });
  const [legend, setLegend] = useState(null);
  const byTime = useRef(new Map());

  needMore.current = { fn: onNeedMore, on: hasMore };

  // create the chart once
  useEffect(() => {
    const chart = createChart(box.current, {
      height,
      layout: { background: { type: ColorType.Solid, color: "#ffffff" }, textColor: "#495057", attributionLogo: true },
      grid: { vertLines: { color: "#f1f3f5" }, horzLines: { color: "#f1f3f5" } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#dee2e6", scaleMargins: { top: 0.06, bottom: 0.2 } },
      timeScale: { borderColor: "#dee2e6", timeVisible: true, secondsVisible: false, rightOffset: 6, barSpacing: 7, minBarSpacing: 0.3 },
      handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true }, axisDoubleClickReset: { time: true, price: true } },
      localization: { locale: "en-IN" },
    });
    const candle = chart.addSeries(CandlestickSeries, { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, priceFormat: { type: "price", precision: 2, minMove: 0.05 } });
    const vol = chart.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    chartRef.current = chart;
    candleRef.current = candle;
    volRef.current = vol;

    chart.subscribeCrosshairMove((p) => {
      const c = p.time !== undefined ? byTime.current.get(p.time) : null;
      setLegend(c || null);
    });
    chart.timeScale().subscribeVisibleLogicalRangeChange((r) => {
      if (r && r.from < 25 && needMore.current.on) needMore.current.fn?.();
    });

    const ro = new ResizeObserver(() => chart.applyOptions({ width: box.current.clientWidth }));
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [height]);

  // time axis labels: IST wall clock is carried as UTC, so show UTC fields
  useEffect(() => {
    chartRef.current?.applyOptions({ timeScale: { timeVisible: intraday } });
  }, [intraday]);

  // data
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    byTime.current = new Map(candles.map((c) => [c.time, c]));
    const before = prev.current;
    const ts = chart.timeScale();
    const range = ts.getVisibleLogicalRange();
    candleRef.current.setData(candles.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
    volRef.current.setData(showVolume ? candles.map((c) => ({ time: c.time, value: c.volume || 0, color: c.close >= c.open ? "rgba(38,166,154,0.45)" : "rgba(239,83,80,0.45)" })) : []);

    const sameSet = before.key === resetKey && before.candles.length && candles.length;
    if (sameSet && candles.at(-1).time === before.candles.at(-1).time && candles[0].time < before.candles[0].time && range) {
      // older days were added on the left: keep the same candles in view
      const added = candles.findIndex((c) => c.time === before.candles[0].time);
      if (added > 0) ts.setVisibleLogicalRange({ from: range.from + added, to: range.to + added });
    } else if (!sameSet) {
      if (initialBars > 0 && candles.length > initialBars) ts.setVisibleLogicalRange({ from: candles.length - initialBars - 2, to: candles.length + 6 });
      else ts.fitContent();
      chart.priceScale("right").applyOptions({ autoScale: true });
    }
    prev.current = { key: resetKey, candles };
  }, [candles, resetKey, showVolume, initialBars]);

  const shown = legend || candles.at(-1);
  return (
    <Box pos="relative">
      <Group justify="space-between" mb={6} wrap="wrap" gap="xs">
        <Text size="xs" c="dimmed">Drag to scroll · wheel to zoom time · drag the price axis to zoom price · double-click an axis to reset</Text>
        <Group gap={6}>
          <Button size="compact-xs" variant="default" onClick={() => chartRef.current?.timeScale().scrollToRealTime()}>Latest</Button>
          <Button size="compact-xs" variant="default" onClick={() => { chartRef.current?.timeScale().fitContent(); chartRef.current?.priceScale("right").applyOptions({ autoScale: true }); }}>Fit all</Button>
        </Group>
      </Group>
      <Box pos="relative">
        <div ref={box} style={{ width: "100%", height }} />
        {shown && (
          <Box pos="absolute" top={6} left={10} style={{ zIndex: 3, pointerEvents: "none", fontSize: 12, lineHeight: 1.5, background: "rgba(255,255,255,0.85)", borderRadius: 4, padding: "2px 6px" }}>
            <b>{fmtTime(shown.time)}</b>{" "}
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
