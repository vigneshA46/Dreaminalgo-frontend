/*
 * Browser cache for the market charts (IndexedDB), on top of the normal HTTP cache.
 * Stored history never changes, so it is kept until it is pushed out; only data that can still grow (the latest day, the running
 * expiry, the daily list) gets a short life. Index data is cached per trading day, so scrolling back, changing the date or coming
 * back tomorrow only fetches the days that are really missing. If IndexedDB is unavailable everything simply loads from the server.
 */
import { apiRequest } from "../../utils/api";

const DB = "marketCharts";
const STORE = "kv";
const VERSION = "v1:"; // bump to drop everything cached by an older data format
const MAX_ENTRIES = 600;
const SHORT = 5 * 60 * 1000;

let dbp = null;
const open = () => {
  dbp ||= new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "k" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
};

const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const res = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(res?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
};

const getEntry = (k) => tx("readonly", (s) => s.get(VERSION + k)).catch(() => undefined);

const putEntry = async (k, data, ttl) => {
  try {
    const now = Date.now();
    await tx("readwrite", (s) => s.put({ k: VERSION + k, data, exp: ttl ? now + ttl : null, used: now }));
    prune();
  } catch {
    /* full or blocked: the data just is not remembered */
  }
};

let pruning = false;
const prune = async () => {
  if (pruning || Math.random() > 0.1) return; // check now and then, not on every write
  pruning = true;
  try {
    const all = await tx("readonly", (s) => s.getAll());
    if (all.length > MAX_ENTRIES) {
      const drop = all.sort((a, b) => a.used - b.used).slice(0, all.length - Math.floor(MAX_ENTRIES * 0.8));
      await tx("readwrite", (s) => drop.forEach((e) => s.delete(e.k)));
    }
  } catch {
    /* ignore */
  } finally {
    pruning = false;
  }
};

const fresh = (e) => e && (e.exp === null || e.exp > Date.now());

/** cached value of `key`, else load() it and keep it. ttl = ms the value stays valid, null = until pushed out */
export const cached = async (key, load, ttl = null) => {
  const e = await getEntry(key);
  if (fresh(e)) return e.data;
  const data = await load();
  putEntry(key, data, ttl);
  return data;
};

/* ---------- index days: one entry per trading day ---------- */

const BLOCK = 5; // the backend's block size

/**
 * The 1-minute index bars of the `count` trading days that end on `to`, oldest first: [{ date, bars }].
 * `days` is the list of stored trading days (needed to know which days a block covers); `latest` is the newest of them.
 */
export const loadIndexDays = async (indexKey, days, to, count, latest, fetcher = apiRequest) => {
  const end = days.indexOf(to);
  if (end < 0) return [];
  const wanted = days.slice(Math.max(0, end - count + 1), end + 1);
  const have = new Map();
  await Promise.all(
    wanted.map(async (d) => {
      const e = await getEntry(`idx:${indexKey}:${d}`);
      if (fresh(e)) have.set(d, e.data);
    })
  );
  // fetch the missing days newest-first in blocks that end on a missing day
  const missing = wanted.filter((d) => !have.has(d));
  while (missing.length) {
    const last = missing[missing.length - 1];
    const run = [];
    for (let i = missing.length - 1; i >= 0 && run.length < BLOCK; i--) {
      // only a run of consecutive trading days can be asked for in one call
      if (run.length && days.indexOf(missing[i]) !== days.indexOf(run[0]) - 1) break;
      run.unshift(missing[i]);
    }
    const r = await fetcher("GET", `/api/market-data/${indexKey}/index-days?to=${last}&count=${run.length}`);
    for (const day of r.days) {
      have.set(day.date, day.bars);
      putEntry(`idx:${indexKey}:${day.date}`, day.bars, day.date >= latest ? SHORT : null);
    }
    for (const d of run) missing.splice(missing.indexOf(d), 1);
  }
  return wanted.filter((d) => have.has(d)).map((date) => ({ date, bars: have.get(date) }));
};

export const SHORT_TTL = SHORT;
