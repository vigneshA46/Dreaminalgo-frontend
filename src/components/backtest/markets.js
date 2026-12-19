/*
 * The markets a backtest can be run on. The user picks the market once, on the Backtest page, and every strategy then runs on it.
 * `needs` = the user flag that unlocks it (null = everyone who has the backtest). A strategy lists the markets it supports in
 * `markets` (backtest registry); a strategy without that list is a NIFTY options strategy.
 * To add a market (SENSEX, BTCUSD, EURUSD ...) add one entry here and give the strategies it supports that key.
 */
export const MARKETS = [
  { key: "nifty", label: "NIFTY", needs: null },
  { key: "xauusd", label: "Gold (XAUUSD)", needs: "forex" },
];

export const DEFAULT_MARKET = "nifty";
export const marketOf = (key) => MARKETS.find((m) => m.key === key) || MARKETS[0];
export const strategyMarkets = (s) => (Array.isArray(s?.markets) && s.markets.length ? s.markets : ["nifty"]);
