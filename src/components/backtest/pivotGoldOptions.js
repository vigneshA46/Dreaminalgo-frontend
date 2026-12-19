// gold settings of Pivot buffer / Pivot fixed target (NIFTY has none: fixed 25% / 30% and +8 / +10 points)
export const PIVOT_BUFFER_GOLD_OPTIONS = { bufferPct: 25, targetPct: 30 };
export const PIVOT_FIXED_GOLD_OPTIONS = { targetPoints: 3, tickEntryPoints: 2 };

const pos = (x) => Number(x) > 0;
export const pivotBufferGoldValid = (o) => pos(o.bufferPct) && pos(o.targetPct);
export const pivotFixedGoldValid = (o) => pos(o.targetPoints) && Number(o.tickEntryPoints) >= 0;
