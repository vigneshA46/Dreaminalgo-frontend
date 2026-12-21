import React from "react";
import { Badge, SimpleGrid, Text } from "@mantine/core";
import { ExitCell, PivotPnlPanel, PriceTime, SideBadge } from "./BacktestRunPage";
import { inr, isGoldMarket, pnlColor } from "./backtestUtils";
import { LevelsTable, SupertrendPanel, TargetsReachedPanel } from "./LevelBreakoutPanels";
import { HourlyCyclesPanel } from "./HourlyCyclesPanel";
import { HourlyOptionsForm } from "./HourlyOptionsForm";
import { IndexCandlesPanel } from "./IndexCandlesPanel";
import { HOURLY_DEFAULT_OPTIONS, HOURLY_GOLD_OPTIONS, hourlyOptionsValid } from "./hourlyOptions";
import { BearishCandlesPanel, BearishSelectionPanel } from "./BearishPanels";
import { HullCandlesPanel } from "./HullCandlesPanel";
import { HullOptionsForm } from "./HullOptionsForm";
import { HULL_DEFAULT_OPTIONS, hullOptionsValid } from "./hullOptions";
import { EmaCandlesPanel } from "./EmaCandlesPanel";
import { EmaOptionsForm, EmaRejectionOptionsForm, EmaSupertrendOptionsForm, SupertrendEma1minOptionsForm } from "./EmaOptionsForm";
import { SdLevelsPanel, SdSupertrendPanel } from "./SdFibPanels";
import { PivotBufferGoldForm, PivotFixedGoldForm } from "./PivotGoldForms";
import { PIVOT_BUFFER_GOLD_OPTIONS, PIVOT_FIXED_GOLD_OPTIONS, pivotBufferGoldValid, pivotFixedGoldValid } from "./pivotGoldOptions";
import { MULTI_INDICATOR_VIEW } from "./multiIndicatorConfig";
import { GANN_VIEW } from "./gannConfig";
import { VAS_VIEW } from "./vasConfig";
import { FUTURES_PIVOT_VWAP_VIEW } from "./futuresPivotConfig";
import { FIRST_CANDLE_LINE_VIEW } from "./firstCandleLineConfig";
import { RSI_EMA_VIEW } from "./rsiEmaConfig";
import { RANGE_LINES_VIEW } from "./rangeLinesConfig";
import { DayLimitOptionsForm } from "./DayLimitOptionsForm";
import { LevelBreakoutOptionsForm } from "./LevelBreakoutOptionsForm";
import { LEVEL_BREAKOUT_DEFAULT_OPTIONS, levelBreakoutOptionsValid } from "./levelBreakoutOptions";
import { DAY_LIMIT_DEFAULT_OPTIONS } from "./dayLimitOptions";
import { SdFibOptionsForm } from "./SdFibOptionsForm";
import { BearishOptionsForm } from "./BearishOptionsForm";
import { BEARISH_DEFAULT_OPTIONS, bearishOptionsValid } from "./bearishOptions";
import { PivotBasedOptionsForm } from "./PivotBasedOptionsForm";
import { RangeTracingOptionsForm } from "./RangeTracingOptionsForm";
import { RANGE_TRACING_DEFAULT_OPTIONS, RANGE_TRACING_GOLD_OPTIONS, rangeTracingOptionsValid } from "./rangeTracingOptions";
import { SupertrendOptionsForm } from "./SupertrendOptionsForm";
import { HeikinAshiOptionsForm } from "./HeikinAshiOptionsForm";
import { HEIKIN_ASHI_DEFAULT_OPTIONS, HEIKIN_ASHI_GOLD_OPTIONS, heikinAshiOptionsValid } from "./heikinAshiOptions";
import { SUPERTREND_DEFAULT_OPTIONS, SUPERTREND_GOLD_OPTIONS, supertrendOptionsValid } from "./supertrendOptions";
import { ReversalLevelsOptionsForm } from "./ReversalLevelsOptionsForm";
import { REVERSAL_LEVELS_DEFAULT_OPTIONS, REVERSAL_LEVELS_GOLD_OPTIONS, reversalLevelsOptionsValid } from "./reversalLevelsOptions";
import { RangePanel } from "./RangePanel";
import { PIVOT_BASED_DEFAULT_OPTIONS, PIVOT_BASED_GOLD_OPTIONS, pivotBasedOptionsValid } from "./pivotBasedOptions";
import { SDFIB_DEFAULT_OPTIONS, sdFibOptionsValid } from "./sdFibOptions";
import { EMA_DEFAULT_OPTIONS, ST1M_DEFAULT_OPTIONS, emaOptionsValid } from "./emaOptions";

/*
 * How each backtest's result is shown (stat tiles, trade-table columns, extra panels).
 * Same as the admin panel's strategy pages; key = backend strategy key.
 */

// ---------- pivot_option_buying_cum ----------
const PIVOT_OPTION_BUYING_CUM = {
  goldSubtitle:
    "Pivot buying on gold from the previous day's (or the day before's) pivot levels P, R1-R3, S1-S3, over your trading window. Side chart: BUY (gold) and SELL (mirrored gold) each on their own chart; Gold chart: a close above a pivot buys, below sells. Settings: candle timeframe, pivot buffer entry, close / tick stop loss, per-trade SL and target, cumulative side target, re-arm, ladder lots (each step is one of your lots), trailing SL, EMA confirmation, no-entry ranges, day target / SL (dollars). Everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "Pivot option buying on the previous day's (or the day before's) pivot levels P, R1–R3, S1–S3. Trade the options on their own charts, or take the signals from the NIFTY chart (close above a pivot buys a CE, close below buys a PE). Settings: candle timeframe, strike (ATM / ITM / OTM or by LTP), strike change, pivot buffer entry, close / tick stop loss, per-trade SL and target (fixed or recover loss), cumulative side target, re-arm, lots (start, max, +N after every M stops), trailing SL (points, money or Heikin Ashi), EMA / VWAP confirmation and day MTM target / SL. The defaults are the old cumulative strategy. Pick one date or a range.",
  dateRange: true,
  goldDefaultOptions: PIVOT_BASED_GOLD_OPTIONS,
  defaultOptions: PIVOT_BASED_DEFAULT_OPTIONS,
  OptionsForm: PivotBasedOptionsForm,
  optionsValid: pivotBasedOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.targets} target · ${day.stopLosses} pivot SL${day.trailExits || day.tradeStops ? ` · ${(day.trailExits || 0) + (day.tradeStops || 0)} trail / trade SL` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Max lot", value: result.summary?.maxLotUsed ?? "-", sub: `profit factor ${result.summary?.profitFactor ?? "-"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Lot (qty)", render: (t) => `${t.lot} (${t.quantity})` },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Pivot", render: (t) => t.pivot },
    { header: "Entry", render: (t) => <Text size="xs">{t.entryType === "TICK" ? "tick" : "candle close"}</Text> },
    { header: "Entry reason", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],
};

// ---------- range_tracing_strategy ----------
const RANGE_TRACING_STRATEGY = {
  goldSubtitle:
    'Range breakout on gold. The range is drawn once a day from a candle (start + timeframe) or a time window of your trading window (your time zone; blank = from the window start), from its high / low, open / close or a single value. Side chart: BUY (gold) and SELL (mirrored gold) each trade their own range; Gold chart: a break above buys, below sells. Normal or Heikin Ashi candles, entry on a candle close and / or a tick beyond the line, stop on the other line or the broken line, per-trade SL and target, trailing, indicator confirmation, ladder lots (each step is one of your lots), no-entry ranges and day target / SL (dollars). Everything is closed at the square-off time or the window end. Results in USD.',
  goldHideColumns: ["Strike"],
  goldDefaultOptions: RANGE_TRACING_GOLD_OPTIONS,
  subtitle:
    "Range breakout on CE / PE options. The range is drawn once a day from a candle (start + timeframe) or a time window, from its high / low, open / close or a single value (close, open, high, low); nothing trades before it is complete. Option mode: each option on its own chart, buying a break above its range. Index mode: a break above the NIFTY range buys a CE, a break below buys a PE (strike chosen at entry). Normal or Heikin Ashi candles (or no range: the candle colour alone). Entry on a candle close and / or a tick beyond the line (buffer), stop on the other line or the broken line (close / tick), per-trade SL and target (fixed or recover loss), re-arm, lots (+N after M stops or targets), trailing (points / money / Heikin Ashi), Supertrend / RSI / Hull / EMA / VWAP confirmation, candle-low trailing, colour change exit, per-side limits, trade start / square-off time, no-entry time ranges, no-trade weekdays and day MTM target / SL. Pick one date or a range.",
  dateRange: true,
  defaultOptions: RANGE_TRACING_DEFAULT_OPTIONS,
  OptionsForm: RangeTracingOptionsForm,
  optionsValid: rangeTracingOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.targets} target · ${day.stopLosses} range SL${day.colourExits ? ` · ${day.colourExits} colour` : ""}${day.trailExits || day.tradeStops ? ` · ${(day.trailExits || 0) + (day.tradeStops || 0)} trail / trade SL` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Max lot", value: result.summary?.maxLotUsed ?? "-", sub: `profit factor ${result.summary?.profitFactor ?? "-"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Lot (qty)", render: (t) => `${t.lot} (${t.quantity})` },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Line", render: (t) => t.pivot },
    { header: "Stop line", render: (t) => <Text size="xs">{t.slLine ?? "-"}</Text> },
    { header: "Entry", render: (t) => <Text size="xs">{t.entryType === "TICK" ? "tick" : "candle close"}</Text> },
    { header: "Entry reason", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day) => <RangePanel range={day.range} />,
};

// ---------- nifty_heikin_ashi_option_buying ----------
const NIFTY_HEIKIN_ASHI_OPTION_BUYING = {
  goldSubtitle:
    "Heikin Ashi trading on gold, signals from the BUY / SELL side charts or from the gold chart: a green candle with open = low buys at the next candle's open (Gold chart sell side: red with open = high). Stop on the wick of the last opposite candle, and that candle again exits. Optional range breakout filter (times in your time zone, inside your window; blank = from the window start), trades per day / side, indicator confirmation, per-trade SL and target, trailing and day target / SL (dollars). Results in USD.",
  goldHideColumns: ["Strike"],
  goldDefaultOptions: HEIKIN_ASHI_GOLD_OPTIONS,
  subtitle:
    "Intraday option buying on Heikin Ashi candles, signals from each option's own chart or from the NIFTY chart: a green candle with open = low buys at the next candle's open (index chart PE: red with open = high). Stop on the wick of the last opposite candle of that kind, and that candle again exits. Optional range breakout filter, trades per day / side, indicator confirmation, per-trade SL and target, trailing, day MTM target / SL. Pick one date or a range.",
  dateRange: true,
  defaultOptions: HEIKIN_ASHI_DEFAULT_OPTIONS,
  OptionsForm: HeikinAshiOptionsForm,
  optionsValid: heikinAshiOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.stopLosses} candle stop${day.tradeStops ? ` · ${day.tradeStops} trade SL` : ""}${day.targets ? ` · ${day.targets} target` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Profit factor", value: result.summary?.profitFactor ?? "-", sub: "before charges and slippage" },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Lot (qty)", render: (t) => `${t.lot} (${t.quantity})` },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Stop loss", align: "right", render: (t) => t.initialStop ?? "-" },
    { header: "Stop at exit", align: "right", render: (t) => t.stopAtExit ?? "-" },
    { header: "Entry reason", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day) => <RangePanel range={day.range} />,
};

// ---------- nifty_supertrend_option_buying ----------
const NIFTY_SUPERTREND_OPTION_BUYING = {
  goldSubtitle:
    'Supertrend (period / factor are inputs) of the gold price on 1 / 3 / 5 / 15-min candles from your window start: bullish buys gold (BUY), bearish sells it (SELL). Entry on a candle close and / or a tick through the Supertrend line; optional first-entry rule; exit when the Supertrend turns. Per-trade SL and target, trailing, re-entry switches, max trades per day, ladder lots (each step is one of your lots), no-entry ranges and day target / SL (dollars). Everything is closed at the window end. Results in USD.',
  goldHideColumns: ["Strike"],
  subtitle:
    "Supertrend (period / factor are inputs) of the NIFTY index on 1 / 3 / 5 / 15-min candles: bullish buys a CE, bearish buys a PE (strike chosen at entry: ATM / ITM / OTM / LTP). Entry on a candle close and / or a tick through the Supertrend line; an optional first-entry rule (the close beyond the first candle's close); exit when the Supertrend turns. Per-trade SL and target (points or money, fixed or recover loss), trailing (points / money / Heikin Ashi), re-entry switches after a stop / target, max trades per day, lots (+N after M stops or targets), no-entry time ranges, no-trade weekdays and day MTM target / SL. Pick one date or a range.",
  dateRange: true,
  goldDefaultOptions: SUPERTREND_GOLD_OPTIONS,
  defaultOptions: SUPERTREND_DEFAULT_OPTIONS,
  OptionsForm: SupertrendOptionsForm,
  optionsValid: supertrendOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.supertrendExits || 0} Supertrend · ${day.targets} target${day.trailExits || day.tradeStops ? ` · ${(day.trailExits || 0) + (day.tradeStops || 0)} trail / trade SL` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Max lot", value: result.summary?.maxLotUsed ?? "-", sub: `profit factor ${result.summary?.profitFactor ?? "-"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Lot (qty)", render: (t) => `${t.lot} (${t.quantity})` },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Entry type", render: (t) => <Text size="xs">{t.entryType === "TICK" ? "tick" : "candle close"}</Text> },
    { header: "Entry reason", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],
};

// ---------- nifty_reversal_levels_option_buying ----------
const MODE_COLOR = { BOUNCE: "teal", BREAKOUT: "blue", RETEST: "grape" };
const NIFTY_REVERSAL_LEVELS_OPTION_BUYING = {
  subtitle:
    "Support / resistance levels from the 4H and 1H swing pivots of the NIFTY index (last 1–6 months, merged, kept within a price range, known only after confirmation). Three modes, any combination: bounce (rejection wick at a level), breakout (candle close or tick through a level) and break and retest. CE / PE are bought with the strike chosen at entry. Separate entry and exit timeframes, EMA / Supertrend confirmation, stop beyond the level, index target (next level or R multiple), per-trade SL / target, trailing, re-entry switches, max entries per level and per day, lots, no-entry time ranges, no-trade weekdays and day MTM target / SL. Pick one date or a range.",
  goldSubtitle:
    "Support / resistance levels from the 4H and 1H swing pivots of gold (1H and 4H candles from your window start; last 1–6 months, merged, kept within a range of the price). Bounce, breakout and retest trades buy gold (BUY) or sell it (SELL) at the entry, one position at a time. Every distance is in price points: the form starts with gold-sized values, change them freely. Everything closes at your window end; results in USD. Needs the gold history for the look-back months.",
  goldHideColumns: ["Strike"],
  goldDefaultOptions: REVERSAL_LEVELS_GOLD_OPTIONS,
  dateRange: true,
  defaultOptions: REVERSAL_LEVELS_DEFAULT_OPTIONS,
  OptionsForm: ReversalLevelsOptionsForm,
  optionsValid: reversalLevelsOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.targets} target · ${day.stopLosses} level SL${day.trailExits || day.tradeStops ? ` · ${(day.trailExits || 0) + (day.tradeStops || 0)} trail / trade SL` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Max lot", value: result.summary?.maxLotUsed ?? "-", sub: `profit factor ${result.summary?.profitFactor ?? "-"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Mode", render: (t) => <Badge color={MODE_COLOR[t.mode] || "gray"} variant="light">{t.mode}</Badge> },
    { header: "Level", render: (t) => <Text size="xs">{t.levelTfs} {t.level}</Text> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Lot (qty)", render: (t) => `${t.lot} (${t.quantity})` },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Stop / target (NIFTY)", render: (t) => <Text size="xs">{t.stopLine ?? "-"} / {t.indexTarget ?? "-"}</Text> },
    { header: "Entry type", render: (t) => <Text size="xs">{t.entryType === "TICK" ? "tick" : "candle close"}</Text> },
    { header: "Entry reason", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],
};

// ---------- nifty_option_pivot_buffer ----------
const NIFTY_OPTION_PIVOT_BUFFER = {
  goldSubtitle:
    "Gold pivots from the previous day's high, low and close of your window. A pivot touch arms it; entry at the pivot + a share of the gap to the next pivot, target entry + a share of the gap, SL back at the pivot (both shares typed below). BUY and SELL (mirrored gold) tick based, 1 trade lot of your gold lots; results in USD.",
  goldHideColumns: ["Strike"],
  goldDefaultOptions: PIVOT_BUFFER_GOLD_OPTIONS,
  OptionsForm: PivotBufferGoldForm,
  optionsValid: pivotBufferGoldValid,
  dateRange: true,
  subtitle: "Pivot touch → entry at pivot + 25% of the gap to the next pivot, target entry + 30% of the gap, SL back at the pivot. 1 lot, all tick based.",

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.targets} target · ${day.stopLosses} SL` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    {
      label: "Profit factor",
      value: result.summary?.profitFactor ?? "-",
      sub: `${result.params?.lots ?? 1} lot · ${result.params?.lotSize ?? "-"} qty per trade`,
    },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Pivot → next",
      wrap: true,
      render: (t) => (
        <>
          <Text size="sm">
            {t.pivot} → {t.nextPivot}
          </Text>
          <Text size="xs" c="dimmed">
            gap {t.gap}
          </Text>
        </>
      ),
    },
    {
      header: "Buffer / Target / SL",
      render: (t) => (
        <Text size="sm">
          {t.buffer} / <Text span c="teal" inherit>{t.target}</Text> / <Text span c="red" inherit>{t.stopLoss}</Text>
        </Text>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day, result) => <PivotPnlPanel byPivot={result.summary?.byPivot} />,
};

// ---------- nifty_option_pivot_fixed_target ----------
const isTickEntry = (t) => t.entryReason?.startsWith("Tick");

const NIFTY_OPTION_PIVOT_FIXED_TARGET = {
  goldSubtitle:
    "Gold pivots from the previous day's high, low and close of your window. A pivot touch arms it; entry on a candle close above the pivot (avg-price rule) or a tick above it (distance typed below); fixed target in points, SL a candle close below the pivot. BUY and SELL (mirrored gold), 1 trade lot of your gold lots; results in USD.",
  goldHideColumns: ["Strike"],
  goldDefaultOptions: PIVOT_FIXED_GOLD_OPTIONS,
  OptionsForm: PivotFixedGoldForm,
  optionsValid: pivotFixedGoldValid,
  dateRange: true,
  subtitle:
    "Pivot touch arms it → entry on a candle close above the pivot (avg-price rule) or a tick at pivot + 8. " +
    "Target entry + 10 points, SL candle close below the pivot. 1 lot.",

  stats: (day, result) => {
    const tick = day.trades.filter(isTickEntry).length;
    return [
      { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
      { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
      { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
      { label: "Trades", value: day.totalTrades, sub: `${day.targets} target · ${day.stopLosses} SL` },
      {
        label: "Win rate",
        value: `${result.summary?.winRatePct ?? 0}%`,
        sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
      },
      {
        label: "Entries",
        value: `${tick} / ${day.trades.length - tick}`,
        sub: `tick (pivot + 8) / candle close · PF ${result.summary?.profitFactor ?? "-"}`,
      },
    ];
  },

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Pivot", render: (t) => t.pivot },
    { header: "Target", render: (t) => <Text size="sm" c="teal">{t.target}</Text> },
    {
      header: "Entry type",
      render: (t) => (
        <Badge variant="light" color={isTickEntry(t) ? "cyan" : "indigo"}>
          {isTickEntry(t) ? "Tick +8" : "Candle close"}
        </Badge>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day, result) => <PivotPnlPanel byPivot={result.summary?.byPivot} />,
};

// ---------- nifty_option_level_breakout ----------
const NIFTY_OPTION_LEVEL_BREAKOUT = {
  subtitle:
    "NIFTY CE + PE, one strike each fixed all day (ATM / ITM / OTM or by premium, picked at 09:16). range = prev-day (H − L) × 26.11%, buy above = open + range, T1–T11 every range. " +
    "Settings: entry and exit timeframes, Supertrend scale, entry level (buy above or T1–T11), candle-close and / or tick (level + 8) entry, retest, buffer exit (points below the entry level), target level (reached = that option is done for the day), no-trade weekdays, day MTM target / SL and an option-gap shift. " +
    "Exit: the option's Supertrend turning sell (square off 15:14). Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  goldSubtitle:
    "BUY and SELL sides on the gold series. range = previous window's (H − L) × 26.11%, buy above = today's open + range, T1–T11 every range. Settings: entry and exit timeframes, Supertrend scale, entry level, candle-close and / or tick (level + 8) entry, retest, buffer exit, target level, no-entry ranges, max trades and day target / SL in points or dollars. Exit on the Supertrend turning sell; everything closes at your window end. You type your window, lot size and spread in Gold settings.",
  goldHideColumns: ["Strike"],
  dateRange: true,
  defaultOptions: LEVEL_BREAKOUT_DEFAULT_OPTIONS,
  OptionsForm: LevelBreakoutOptionsForm,
  optionsValid: levelBreakoutOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.trails} Supertrend exit${day.trails === 1 ? "" : "s"}${day.bufferExits ? ` · ${day.bufferExits} buffer exit` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    isGoldMarket()
      ? { label: "Levels", value: "T1–T11", sub: "from the previous window" }
      : { label: "Strikes", value: `${day.strikes?.CE ?? day.atmStrike ?? "-"} / ${day.strikes?.PE ?? day.atmStrike ?? "-"}`, sub: `CE / PE · NIFTY ${day.niftyAtSelect ?? "-"} at 09:15 close` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Entry type",
      render: (t) => (
        <>
          <Badge size="xs" variant="light" color={t.entryType === "TICK" ? "grape" : t.entryType === "RETEST" ? "orange" : "blue"}>
            {t.entryType ?? "CANDLE"}
          </Badge>
          <Text size="xs" c="dimmed">
            {t.levelName ?? "BUY ABOVE"} {t.levelPrice ?? t.buyAbove}
          </Text>
        </>
      ),
    },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">
            entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}
          </Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    {
      header: "Targets hit",
      render: (t) => (
        <Badge variant="light" color={t.targetsHit > 0 ? "teal" : "gray"}>
          {t.targetsHit > 0 ? `T${t.targetsHit}` : "none"}
        </Badge>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day, result) => (
    <>
      {day.levels?.CE && day.levels?.PE && (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          <LevelsTable side="CE" L={day.levels.CE} trades={day.trades} />
          <LevelsTable side="PE" L={day.levels.PE} trades={day.trades} />
        </SimpleGrid>
      )}
      <SupertrendPanel supertrend={day.supertrend} trades={day.trades} />
      <TargetsReachedPanel byTargetsHit={result.summary?.byTargetsHit} />
    </>
  ),
};

// ---------- nifty_hourly_range_touch ----------
const NIFTY_HOURLY_RANGE_TOUCH = {
  dateRange: true,
  subtitle:
    "NIFTY hourly High / Low (first 5 hours), each traded in the next hour. Touch a line → 3-min NIFTY close beyond it with " +
    "line < avg < close → buy ATM CE / PE, 1 lot. SL 3-min close back through the line. Cycle limits −₹3,500 / +₹5,000, max 2 entries.",

  stats: (day, result) => {
    const stopped = (day.cycles || []).filter((c) => c.stoppedBy);
    return [
      { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
      { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
      { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
      { label: "Trades", value: day.totalTrades, sub: `${day.targets} cycle target · ${day.stopLosses} SL` },
      {
        label: "Win rate",
        value: `${result.summary?.winRatePct ?? 0}%`,
        sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
      },
      {
        label: "Cycles stopped",
        value: `${stopped.length} / ${day.cycles?.length ?? 5}`,
        sub: stopped.map((c) => `C${c.cycle} ${c.stoppedBy.toLowerCase()}`).join(" · ") || "none",
      },
    ];
  },

  tradeColumns: [
    { header: "Cycle", render: (t) => <Badge variant="outline" radius="sm">C{t.cycle}</Badge> },
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          {t.strikeType && t.strikeType !== "ATM" && (
            <Text size="xs" c="dimmed">
              {t.strikeType}
            </Text>
          )}
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Line",
      render: (t) => (
        <Text size="sm" c={t.line === "HIGH" ? "teal" : "red"}>
          {t.line} {t.lineValue}
        </Text>
      ),
    },
    {
      header: "Signal candle",
      render: (t) => (
        <>
          <Text size="sm">close {t.signalCandle.close}</Text>
          <Text size="xs" c="dimmed">
            avg {t.signalCandle.avg}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Cycle P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.cyclePnlAfter)}>{inr(t.cyclePnlAfter)}</Text> },
  ],

  extraPanels: (day, result) => <HourlyCyclesPanel cycles={day.cycles} params={result.params} />,
};

// ---------- nifty_hourly_range_touch_1m (same view, 1-min entry candles) ----------
const NIFTY_HOURLY_RANGE_TOUCH_1M = NIFTY_HOURLY_RANGE_TOUCH;

// ---------- nifty_hourly_range_touch_custom (same view + settings form) ----------
const NIFTY_HOURLY_RANGE_TOUCH_CUSTOM = {
  ...NIFTY_HOURLY_RANGE_TOUCH,
  goldSubtitle:
    "Gold hourly High / Low, ranges from the start of your window (up to 5, each traded in the next hour; the last one until your window end). Touch a line → candle close beyond it with line < avg < close → BUY or SELL gold. SL = a candle close back through the line; a tick on the cycle's other line exits. Cycle / day SL and profit and per-trade profit in dollars, all set below. The window needs at least 2 hours.",
  goldHideColumns: ["Strike"],
  goldDefaultOptions: HOURLY_GOLD_OPTIONS,
  dateRange: true,
  defaultOptions: HOURLY_DEFAULT_OPTIONS,
  OptionsForm: HourlyOptionsForm,
  optionsValid: hourlyOptionsValid,
  bottomPanels: (day, result) => (
    <IndexCandlesPanel candles={day.indexCandles} trades={day.trades} timeframe={result.params?.candleMinutes} />
  ),
};

// ---------- nifty_hourly_open_close_touch (custom view, range = hour's open / close) ----------
const NIFTY_HOURLY_OPEN_CLOSE_TOUCH = {
  ...NIFTY_HOURLY_RANGE_TOUCH_CUSTOM,
  subtitle: "NIFTY hourly Open / Close (first 5 hours; upper = the larger of the hour's open and close, lower = the smaller), each traded in the next hour, with your settings below. Line touch → candle close beyond it with line < avg < close → CE / PE at the chosen strike (ATM / ITM / OTM), 1 lot. Exits: candle close back through the entry line, a NIFTY touch of the cycle's other line (that line stays armed for the next entry in the same cycle) or the limits below. A line counts as touched within the touch buffer and stays touched until an entry uses it; after a stop loss that line stays armed, after a target a fresh touch is needed. No entry limit. Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  goldSubtitle:
    "Gold hourly Open / Close (upper = the larger of the hour's open and close, lower = the smaller), ranges from the start of your window, each traded in the next hour. Line touch → candle close beyond it with line < avg < close → BUY or SELL gold; SL, other-line exit and the dollar limits as in the High / Low version, set below.",
};

// ---------- nifty_bearish_breakout_option_buying ----------
const NIFTY_BEARISH_BREAKOUT_OPTION_BUYING = {
  goldSubtitle:
    "BUY and SELL sides run independently on the gold series. The latest bearish 15-min candle (candles from your window start) marks its high; a tick above high + 4 buys, SL = low of that 15-min candle, then the stop follows the low − 2 of every completed 5-min Heikin Ashi candle. After an exit a fresh bearish 15-min candle is needed. Trading starts 15 minutes into your window and everything closes at the window end. Lot size and spread come from Gold settings.",
  goldHideColumns: ["Strike"],
  dateRange: true,
  defaultOptions: BEARISH_DEFAULT_OPTIONS,
  OptionsForm: BearishOptionsForm,
  optionsValid: bearishOptionsValid,
  subtitle:
    "CE and PE run independently, each on one strike priced at or just above 200 at 09:30. The latest bearish 15-min candle marks its high; a tick above high + 4 buys 1 lot, " +
    "SL = low of that 15-min candle, then the stop follows the low − 2 of every completed 5-min Heikin Ashi candle (up or down). After an exit a fresh bearish 15-min candle is needed. Square off 15:14.",

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.trails} trail · ${day.stopLosses} candle-low SL` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: isGoldMarket() ? "Candles" : "Strikes", value: isGoldMarket() ? "15m / 5m HA" : `${day.selection?.CE?.strike ?? "-"} / ${day.selection?.PE?.strike ?? "-"}`, sub: isGoldMarket() ? "entry / trail" : "CE / PE at 09:30" },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Bearish candle",
      render: (t) => (
        <>
          <Text size="sm">{t.bearishCandle?.start}</Text>
          <Text size="xs" c="dimmed">
            high {t.markedHigh} → above {t.entryLevel}
          </Text>
        </>
      ),
    },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">
            entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}
          </Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    {
      header: "Last stop",
      render: (t) => (
        <>
          <Text size="sm">{t.finalSl}</Text>
          <Badge size="xs" variant="light" color={t.slMoves?.length ? "orange" : "gray"}>
            {t.slMoves?.length ? `${t.slMoves.length} HA move${t.slMoves.length === 1 ? "" : "s"}` : "candle low"}
          </Badge>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day) => (
    <>
      <BearishSelectionPanel selection={day.selection} />
      <BearishCandlesPanel legCandles={day.legCandles} trades={day.trades} />
    </>
  ),
};

// ---------- nifty_hull_ma_option_buying ----------
const NIFTY_HULL_MA_OPTION_BUYING = {
  dateRange: true,
  goldSubtitle:
    "Hull MA 24 on gold candles (your timeframe, starting at your window start). The colour 15 minutes after the window start is the starting colour; every later candle close with a new colour is a signal: green buys gold (BUY), red sells it (SELL), and the other side is closed. Your lots, optional per-trade target / SL (price points; flat until the next colour change), optional day target and day SL (dollars), everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "Hull MA 24 on NIFTY candles (your timeframe). The colour at 09:30 is the starting colour; every later candle close with a new colour is a signal — " +
    "green buys CE, red buys PE (ATM or ITM1–ITM5 from that candle's close), and the other side is closed. 1 lot, optional per-trade target / SL (option points; flat until the next colour change), optional day MTM target and day MTM SL, square off 15:14.",
  defaultOptions: HULL_DEFAULT_OPTIONS,
  OptionsForm: HullOptionsForm,
  optionsValid: hullOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.flips} colour change${day.flips === 1 ? "" : "s"}${day.tradeTargets || day.tradeStops ? ` · ${day.tradeTargets} target · ${day.tradeStops} SL` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Day stopped by", value: day.dayStoppedBy ? day.dayStoppedBy.replace("DAY MTM ", "") : "none", sub: day.dayStoppedBy ? "day MTM limit" : `ran to ${result.params?.tradeEnd || "15:14"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          <Text size="xs" c="dimmed">
            {t.strikeType}
          </Text>
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Signal candle",
      render: (t) => (
        <>
          <Badge size="xs" variant="light" color={t.signalColor === "green" ? "teal" : "red"}>
            {t.signalColor}
          </Badge>
          <Text size="xs" c="dimmed">
            {t.signalCandle.start}–{t.signalCandle.end} · {isGoldMarket() ? "Gold" : "NIFTY"} {t.signalCandle.close}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Day P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.dayPnlAfter)}>{inr(t.dayPnlAfter)}</Text> },
  ],

  bottomPanels: (day, result) => (
    <HullCandlesPanel candles={day.hmaCandles} trades={day.trades} timeframe={result.params?.candleMinutes} warmup={day.warmup} />
  ),
};

// ---------- nifty_ema_crossover_retest_option_buying ----------
const NIFTY_EMA_CROSSOVER_RETEST_OPTION_BUYING = {
  goldSubtitle:
    "EMA 5 / EMA 10 on gold candles of your timeframe. EMA 5 crosses EMA 10, a later candle closes beyond EMA 10, a later candle retests EMA 5, then entry: bullish buys gold (BUY), bearish sells it (SELL). The reverse crossover is both the stop and the target. Optional day target / SL (dollars); everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "NIFTY EMA 5 / EMA 10 on your timeframe. EMA 5 crosses EMA 10 → a later candle closes beyond EMA 10 → a later candle retests EMA 5 → entry: bullish buys CE, bearish buys PE " +
    "(ATM or ITM1–ITM4, 1 lot). Exit on the reverse crossover. Optional day MTM target and day MTM SL, square off 15:14. Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  dateRange: true,
  defaultOptions: EMA_DEFAULT_OPTIONS,
  OptionsForm: EmaOptionsForm,
  optionsValid: emaOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.reverseExits} reverse crossover${day.reverseExits === 1 ? "" : "s"}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Day stopped by", value: day.dayStoppedBy ? day.dayStoppedBy.replace("DAY MTM ", "") : "none", sub: day.dayStoppedBy ? "day MTM limit" : `ran to ${result.params?.tradeEnd || "15:14"}` },
  ],

  tradeColumns: [
    {
      header: "Side",
      render: (t) => (
        <>
          <SideBadge side={t.side} />
          <Text size="xs" c="dimmed">
            {t.signalType} setup
          </Text>
        </>
      ),
    },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          <Text size="xs" c="dimmed">
            {t.strikeType}
          </Text>
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Setup",
      render: (t) => (
        <>
          <Text size="xs">cross {t.crossTime} · close {t.confirmTime}</Text>
          <Badge size="xs" variant="light" color="grape">
            retest {t.retestCandle?.start}–{t.retestCandle?.end} · EMA5 {t.retestCandle?.ema5}
          </Badge>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Day P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.dayPnlAfter)}>{inr(t.dayPnlAfter)}</Text> },
  ],

  bottomPanels: (day, result) => (
    <EmaCandlesPanel candles={day.emaCandles} trades={day.trades} timeframe={result.params?.candleMinutes} warmup={day.warmup} />
  ),
};

// ---------- nifty_ema_supertrend_option_buying ----------
const NIFTY_EMA_SUPERTREND_OPTION_BUYING = {
  goldSubtitle:
    "EMA 5 / EMA 10 crossover with retest, filtered by Supertrend (10, 1.5) on gold candles of your timeframe. A candle must close beyond EMA 10 with the Supertrend on the trade's side, then EMA 5 is retested: bullish buys gold (BUY), bearish sells it (SELL). Exit on the reverse crossover or the Supertrend turning. Optional day target / SL (dollars); everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "EMA 5 / EMA 10 crossover with retest, filtered by Supertrend (10, 1.5) on NIFTY candles of your timeframe. A candle must close beyond EMA 10 with the Supertrend on the trade's side, " +
    "then a candle retests EMA 5 with the Supertrend still on its side → entry: bullish buys CE, bearish buys PE (ATM or ITM1–ITM4, 1 lot). Exit when the Supertrend turns against the trade. " +
    "Optional day MTM target and day MTM SL, square off 15:14. Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  dateRange: true,
  defaultOptions: EMA_DEFAULT_OPTIONS,
  OptionsForm: EmaSupertrendOptionsForm,
  optionsValid: emaOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.supertrendExits} Supertrend exit${day.supertrendExits === 1 ? "" : "s"}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Day stopped by", value: day.dayStoppedBy ? day.dayStoppedBy.replace("DAY MTM ", "") : "none", sub: day.dayStoppedBy ? "day MTM limit" : `ran to ${result.params?.tradeEnd || "15:14"}` },
  ],

  tradeColumns: [
    {
      header: "Side",
      render: (t) => (
        <>
          <SideBadge side={t.side} />
          <Text size="xs" c="dimmed">
            {t.signalType} setup
          </Text>
        </>
      ),
    },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          <Text size="xs" c="dimmed">
            {t.strikeType}
          </Text>
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Setup",
      render: (t) => (
        <>
          <Text size="xs">cross {t.crossTime} · close {t.confirmTime}</Text>
          <Badge size="xs" variant="light" color="grape">
            retest {t.retestCandle?.start}–{t.retestCandle?.end} · EMA5 {t.retestCandle?.ema5}
          </Badge>
        </>
      ),
    },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}</Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Day P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.dayPnlAfter)}>{inr(t.dayPnlAfter)}</Text> },
  ],

  bottomPanels: (day, result) => (
    <EmaCandlesPanel candles={day.emaCandles} trades={day.trades} timeframe={result.params?.candleMinutes} warmup={day.warmup} />
  ),
};

// ---------- nifty_ema_supertrend_rejection_option_buying ----------
const NIFTY_EMA_SUPERTREND_REJECTION_OPTION_BUYING = {
  goldSubtitle:
    "EMA 5 / EMA 10 with Supertrend (10, 1.5) rejection on gold candles of your timeframe: bullish buys gold (BUY), bearish sells it (SELL). Optional day target / SL (dollars); everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "EMA 5 / EMA 10 crossover with Supertrend (10, 1.5) confirmation, entered on a Supertrend LINE retest with rejection: after the confirming close, a candle touches the line and closes on the trade's side of it " +
    "(its colour does not matter) → entry at the next candle open: bullish buys CE, bearish buys PE (ATM or ITM1–ITM4, 1 lot). Exit at the close of the candle where the Supertrend turns against the trade. " +
    "Optional day MTM target and day MTM SL, square off 15:14. Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  dateRange: true,
  defaultOptions: EMA_DEFAULT_OPTIONS,
  OptionsForm: EmaRejectionOptionsForm,
  optionsValid: emaOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.supertrendExits} Supertrend exit${day.supertrendExits === 1 ? "" : "s"}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Day stopped by", value: day.dayStoppedBy ? day.dayStoppedBy.replace("DAY MTM ", "") : "none", sub: day.dayStoppedBy ? "day MTM limit" : `ran to ${result.params?.tradeEnd || "15:14"}` },
  ],

  tradeColumns: [
    {
      header: "Side",
      render: (t) => (
        <>
          <SideBadge side={t.side} />
          <Text size="xs" c="dimmed">
            {t.signalType} setup
          </Text>
        </>
      ),
    },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          <Text size="xs" c="dimmed">
            {t.strikeType}
          </Text>
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Setup",
      render: (t) => (
        <>
          <Text size="xs">cross {t.crossTime} · close {t.confirmTime}</Text>
          <Badge size="xs" variant="light" color="grape">
            rejection {t.retestCandle?.start}–{t.retestCandle?.end} · line {t.retestCandle?.supertrendLine}
          </Badge>
        </>
      ),
    },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}</Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Day P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.dayPnlAfter)}>{inr(t.dayPnlAfter)}</Text> },
  ],

  bottomPanels: (day, result) => (
    <EmaCandlesPanel candles={day.emaCandles} trades={day.trades} timeframe={result.params?.candleMinutes} warmup={day.warmup} />
  ),
};

// ---------- nifty_supertrend_ema_buying_1min ----------
const NIFTY_SUPERTREND_EMA_BUYING_1MIN = {
  goldSubtitle:
    "EMA 5 / EMA 10 and Supertrend (10, 1.5) on gold candles of your timeframe. The first entry of the day needs the close beyond the reference line (close of the first 1-minute candle of your window) with Supertrend and the EMA order on the same side; later entries only need Supertrend and the EMA order to agree. Lots alternate between your lots and double that. At about 23 points of trade profit half the lots are booked, the rest ride until Supertrend flips. Day target / SL (dollars) can each be switched off; everything is closed at the window end. Results in USD.",
  goldHideColumns: ["Strike"],
  subtitle:
    "NIFTY option buying on EMA 5 / EMA 10 and Supertrend (10, 1.5) of the NIFTY index, on candles of your timeframe (1 / 3 / 5 / 15 min). The first entry of the day needs the close beyond the 09:16 line (close of the first 1-minute candle) with Supertrend and the EMA order on the same side; later entries only need Supertrend and the EMA order to agree. Buys the 200-points-in-the-money option (ITM4), lots alternate 2, 4, 2, 4. At ₹3,000 trade profit half the lots are booked, the rest ride until Supertrend flips (before ₹3,000 a flip exits everything). Day MTM target and SL can each be switched off, square off 15:14. Pick one date or a range; a range shows overall analysis with one dropdown per day.",
  dateRange: true,
  defaultOptions: ST1M_DEFAULT_OPTIONS,
  OptionsForm: SupertrendEma1minOptionsForm,
  optionsValid: emaOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Entries", value: day.entries, sub: `${day.partials} half-booked · ${day.supertrendExits} Supertrend exit${day.supertrendExits === 1 ? "" : "s"}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: "Day stopped by", value: day.dayStoppedBy ? day.dayStoppedBy.replace("DAY MTM ", "") : "none", sub: day.dayStoppedBy ? "day MTM limit" : `ran to ${result.params?.tradeEnd || "15:14"}` },
  ],

  tradeColumns: [
    {
      header: "Side / lots",
      render: (t) => (
        <>
          <SideBadge side={t.side} />
          <Text size="xs" c="dimmed">
            {t.lot} of {t.entryLots} lots
          </Text>
        </>
      ),
    },
    {
      header: "Strike",
      render: (t) => (
        <>
          <Text size="sm" fw={600}>
            {t.strike}
          </Text>
          <Text size="xs" c="dimmed">
            {t.strikeType}
          </Text>
        </>
      ),
    },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    { header: "Entry signal", wrap: true, render: (t) => <Text size="xs">{t.entryReason}</Text> },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}</Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Day P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.dayPnlAfter)}>{inr(t.dayPnlAfter)}</Text> },
  ],

  bottomPanels: (day, result) => (
    <EmaCandlesPanel candles={day.emaCandles} trades={day.trades} timeframe={result.params?.candleMinutes} warmup={day.warmup} />
  ),
};

// ---------- nifty_sd_fib_buy_above_st ----------
const NIFTY_SD_FIB_BUY_ABOVE_ST = {
  subtitle:
    "NIFTY ATM CE and PE of the day, each on its own. Levels come from a one-year NIFTY daily volatility (average + 1 SD of the daily log returns) × the option's 09:15 open; only BUY ABOVE (0.2611 × the 1SD range) trades, the other 14 levels are reference. Entry: a close above the chosen level (BUY ABOVE by default; any of the 15) on the entry timeframe, plus a tick through BUY ABOVE + 8, with the option's Supertrend bullish; optional retest of the level. Exits: Supertrend bearish on a close of the exit timeframe, 15:14, and an optional buffer exit on a tick a set number of points below the entry level. Inputs: entry / exit timeframes, Supertrend scale, strike (ATM / ITM / OTM or by LTP at 09:16), entry level, retest, day MTM target / SL and an option-gap shift. 1 lot, re-entries allowed. Pick one date or a range.",
  goldSubtitle:
    "BUY and SELL sides on the gold series. Levels come from gold's daily volatility (average + 1 SD of the daily log returns of the completed daily closes of your window) applied to the price itself: 1SD = the side's open × that volatility, and only BUY ABOVE (0.2611 × the 1SD range) trades. Supertrend of its own chart, candle-close and / or tick (level + 8) entry, retest, buffer exit, target level, no-entry ranges, max trades and day target / SL in points or dollars. Exit on the Supertrend turning sell; everything closes at your window end. Needs about 60+ days of gold data before the first day tested.",
  goldHideColumns: ["Strike"],
  dateRange: true,
  defaultOptions: SDFIB_DEFAULT_OPTIONS,
  OptionsForm: SdFibOptionsForm,
  optionsValid: sdFibOptionsValid,

  stats: (day, result) => [
    { label: "Day P&L", value: inr(day.dayPnl), color: pnlColor(day.dayPnl) },
    { label: isGoldMarket() ? "BUY P&L" : "CE P&L", value: inr(day.ce.pnl), color: pnlColor(day.ce.pnl) },
    { label: isGoldMarket() ? "SELL P&L" : "PE P&L", value: inr(day.pe.pnl), color: pnlColor(day.pe.pnl) },
    { label: "Trades", value: day.totalTrades, sub: `${day.tickEntries} tick · ${day.candleEntries} candle${day.retestEntries ? ` · ${day.retestEntries} retest` : ""}${day.bufferExits ? ` · ${day.bufferExits} buffer exit` : ""}` },
    {
      label: "Win rate",
      value: `${result.summary?.winRatePct ?? 0}%`,
      sub: `avg win ${inr(result.summary?.avgWin)} · avg loss ${inr(result.summary?.avgLoss)}`,
    },
    { label: isGoldMarket() ? "Volatility" : "ATM strike", value: isGoldMarket() ? `${day.volatility?.dailyVolPct ?? "-"}%` : day.atmStrike ?? "-", sub: isGoldMarket() ? "daily, average + 1 SD" : `option vol ${day.volatility?.optionVol ?? "-"}` },
  ],

  tradeColumns: [
    { header: "Side", render: (t) => <SideBadge side={t.side} /> },
    { header: "Strike", render: (t) => <Text size="sm" fw={600}>{t.strike}</Text> },
    { header: "Entry", render: (t) => <PriceTime price={t.entryPrice} time={t.entryTime} /> },
    { header: "Exit", render: (t) => <PriceTime price={t.exitPrice} time={t.exitTime} /> },
    {
      header: "Entry type",
      render: (t) => (
        <>
          <Badge size="xs" variant="light" color={t.entryType === "TICK" ? "grape" : t.entryType === "RETEST" ? "orange" : "blue"}>
            {t.entryType}
          </Badge>
          <Text size="xs" c="dimmed">
            {t.levelName ?? "BUY ABOVE"} {t.levelPrice ?? t.buyAbove}
          </Text>
        </>
      ),
    },
    {
      header: "Supertrend",
      render: (t) => (
        <>
          <Text size="xs">entry: {t.supertrendAtEntry ? `${t.supertrendAtEntry.trend} ${t.supertrendAtEntry.value}` : "-"}</Text>
          <Text size="xs" c="dimmed">
            exit: {t.supertrendAtExit ? `${t.supertrendAtExit.trend} ${t.supertrendAtExit.value}` : "-"}
          </Text>
        </>
      ),
    },
    { header: "Exit type", wrap: true, render: (t) => <ExitCell t={t} /> },
    { header: "Points", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.points)}>{t.points}</Text> },
    { header: "P&L", align: "right", render: (t) => <Text size="sm" fw={700} c={pnlColor(t.pnl)}>{inr(t.pnl)}</Text> },
    { header: "Side P&L", align: "right", render: (t) => <Text size="sm" c={pnlColor(t.sidePnlAfter)}>{inr(t.sidePnlAfter)}</Text> },
  ],

  extraPanels: (day) => <SdLevelsPanel day={day} />,
  bottomPanels: (day) => <SdSupertrendPanel supertrend={day.supertrend} trades={day.trades} />,
};

export const STRATEGY_VIEWS = {
  pivot_option_buying_cum: PIVOT_OPTION_BUYING_CUM,
  range_tracing_strategy: RANGE_TRACING_STRATEGY,
  nifty_supertrend_option_buying: NIFTY_SUPERTREND_OPTION_BUYING,
  nifty_heikin_ashi_option_buying: NIFTY_HEIKIN_ASHI_OPTION_BUYING,
  multi_indicator_holding_strategy: MULTI_INDICATOR_VIEW,
  nifty_gann_levels_strategy: GANN_VIEW,
  nifty_vas_levels_strategy: VAS_VIEW,
  nifty_reversal_levels_option_buying: NIFTY_REVERSAL_LEVELS_OPTION_BUYING,
  nifty_option_pivot_buffer: NIFTY_OPTION_PIVOT_BUFFER,
  nifty_option_pivot_fixed_target: NIFTY_OPTION_PIVOT_FIXED_TARGET,
  nifty_option_level_breakout: NIFTY_OPTION_LEVEL_BREAKOUT,
  nifty_hourly_range_touch: NIFTY_HOURLY_RANGE_TOUCH,
  nifty_hourly_range_touch_1m: NIFTY_HOURLY_RANGE_TOUCH_1M,
  nifty_hourly_range_touch_custom: NIFTY_HOURLY_RANGE_TOUCH_CUSTOM,
  nifty_hourly_open_close_touch: NIFTY_HOURLY_OPEN_CLOSE_TOUCH,
  nifty_futures_pivot_vwap_option_buying: FUTURES_PIVOT_VWAP_VIEW,
  nifty_first_candle_line_option_buying: FIRST_CANDLE_LINE_VIEW,
  nifty_rsi_ema_crossover_option_buying: RSI_EMA_VIEW,
  nifty_range_lines_option_selling: RANGE_LINES_VIEW,
  nifty_bearish_breakout_option_buying: NIFTY_BEARISH_BREAKOUT_OPTION_BUYING,
  nifty_hull_ma_option_buying: NIFTY_HULL_MA_OPTION_BUYING,
  nifty_ema_crossover_retest_option_buying: NIFTY_EMA_CROSSOVER_RETEST_OPTION_BUYING,
  nifty_ema_supertrend_option_buying: NIFTY_EMA_SUPERTREND_OPTION_BUYING,
  nifty_ema_supertrend_rejection_option_buying: NIFTY_EMA_SUPERTREND_REJECTION_OPTION_BUYING,
  nifty_supertrend_ema_buying_1min: NIFTY_SUPERTREND_EMA_BUYING_1MIN,
  nifty_sd_fib_buy_above_st: NIFTY_SD_FIB_BUY_ABOVE_ST,
};
