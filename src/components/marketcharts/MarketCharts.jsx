import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Badge, Box, Button, Card, Center, Group, Loader, NumberInput, Progress, ScrollArea, SegmentedControl,
  Select, SimpleGrid, Switch, Table, Tabs, Text, TextInput, ThemeIcon,
} from "@mantine/core";
import { IconAlertCircle, IconArrowLeft, IconChartCandle, IconChevronLeft, IconChevronRight, IconLock, IconSearch } from "@tabler/icons-react";
import dayjs from "dayjs";
import { apiRequest } from "../../utils/api";
import { MarketChart, aggregate } from "./MarketChart";
import { ChartControls, useChartPrefs } from "./ChartControls";
import { SHORT_TTL, cached, loadIndexDays } from "./marketCache";

const TFS = [
  { label: "1m", value: "1" },
  { label: "3m", value: "3" },
  { label: "5m", value: "5" },
  { label: "15m", value: "15" },
  { label: "30m", value: "30" },
];

const BASE = "/api/market-data";
const errText = (e) => (String(e?.message || "").includes("403") ? "Market charts are not enabled for your account." : "Could not load the data. Please try again.");
const fmtDate = (d) => dayjs(d).format("DD MMM YYYY");
const useDebounced = (value, ms) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

/* ---------------- index chart ---------------- */

const NONE = [];
const BLOCK = 5; // trading days loaded at a time while scrolling back
const WARM_DAILY = 40; // extra daily candles fetched only to seed Heikin Ashi

const IndexView = ({ index }) => {
  const [days, setDays] = useState(null); // all stored trading days
  const [date, setDate] = useState(null); // the chart opens on this day
  const [mode, setMode] = useState("intraday");
  const [tf, setTf] = useState("5");
  const [range, setRange] = useState("250");
  const [loaded, setLoaded] = useState({ days: [], loading: true, error: null, key: 0 }); // 1-minute bars per day, oldest first
  const [daily, setDaily] = useState({ candles: [], loading: false, error: null });
  const busy = useRef(false);
  const prefs = useChartPrefs();

  useEffect(() => {
    let alive = true;
    apiRequest("GET", `${BASE}/${index.key}/days`)
      .then((r) => {
        if (!alive) return;
        setDays(r.days);
        setDate(r.days.at(-1));
      })
      .catch((e) => alive && setLoaded({ days: [], loading: false, error: errText(e), key: 0 }));
    return () => {
      alive = false;
    };
  }, [index.key]);

  // intraday: the block of days that ends on `date`
  useEffect(() => {
    if (!days || !date || mode !== "intraday") return;
    let alive = true;
    setLoaded((l) => ({ ...l, loading: true, error: null }));
    loadIndexDays(index.key, days, date, BLOCK, days.at(-1))
      .then((list) => alive && setLoaded((l) => ({ days: list, loading: false, error: null, key: l.key + 1 })))
      .catch((e) => alive && setLoaded({ days: [], loading: false, error: errText(e), key: 0 }));
    return () => {
      alive = false;
    };
  }, [days, date, mode, index.key]);

  // daily candles
  useEffect(() => {
    if (!days || mode !== "daily") return;
    let alive = true;
    setDaily((d) => ({ ...d, loading: true, error: null }));
    const from = days[Math.max(0, days.length - Number(range) - WARM_DAILY)];
    cached(`daily:${index.key}:${from}:${days.at(-1)}`, () => apiRequest("GET", `${BASE}/${index.key}/daily?from=${from}`), 30 * 60 * 1000)
      .then((r) => {
        if (!alive) return;
        const all = r.candles.map((c) => ({ time: c[0], open: c[1], high: c[2], low: c[3], close: c[4] }));
        const cut = Math.max(0, all.length - Number(range));
        setDaily({ loading: false, error: null, candles: all.slice(cut), warm: all.slice(0, cut) });
      })
      .catch((e) => alive && setDaily({ candles: [], loading: false, error: errText(e) }));
    return () => {
      alive = false;
    };
  }, [days, mode, range, index.key]);

  const oldest = loaded.days[0]?.date;

  // Heikin Ashi only: the five trading days before the loaded ones, used just to seed the calculation
  const [warmDays, setWarmDays] = useState({ key: "", list: [] });
  const warmKey = `${index.key}:${oldest}`;
  useEffect(() => {
    const i = days && oldest ? days.indexOf(oldest) : -1;
    if (prefs.candleType !== "heikin" || i <= 0) return;
    let alive = true;
    loadIndexDays(index.key, days, days[i - 1], BLOCK, days.at(-1))
      .then((list) => alive && setWarmDays({ key: warmKey, list }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [days, oldest, prefs.candleType, index.key, warmKey]);
  const warmup = useMemo(
    () => (prefs.candleType === "heikin" && warmDays.key === warmKey ? warmDays.list.flatMap((d) => aggregate(d.date, d.bars, Number(tf))) : NONE),
    [warmDays, warmKey, prefs.candleType, tf]
  );
  const hasMore = !!days && !!oldest && days.indexOf(oldest) > 0;

  // scrolled to the left edge: load the five trading days before the oldest loaded one
  const loadOlder = useCallback(() => {
    if (busy.current || !days || !oldest) return;
    const i = days.indexOf(oldest);
    if (i <= 0) return;
    busy.current = true;
    loadIndexDays(index.key, days, days[i - 1], BLOCK, days.at(-1))
      .then((list) => setLoaded((l) => (l.days[0]?.date === oldest ? { ...l, days: [...list, ...l.days] } : l)))
      .catch(() => {})
      .finally(() => {
        busy.current = false;
      });
  }, [days, oldest, index.key]);

  const candles = useMemo(() => loaded.days.flatMap((d) => aggregate(d.date, d.bars, Number(tf))), [loaded.days, tf]);
  const lastDayBars = useMemo(() => (loaded.days.length ? aggregate(loaded.days.at(-1).date, loaded.days.at(-1).bars, Number(tf)).length : 0), [loaded.days, tf]);
  const pos = days && date ? days.indexOf(date) : -1;
  const err = mode === "intraday" ? loaded.error : daily.error;
  const busyNow = mode === "intraday" ? loaded.loading && !candles.length : daily.loading;

  return (
    <Card withBorder radius="md" padding="md">
      <Group justify="space-between" mb="sm" wrap="wrap">
        <Group gap="sm">
          <Text fw={600}>{index.label}</Text>
          <SegmentedControl value={mode} onChange={setMode} data={[{ label: "Intraday", value: "intraday" }, { label: "Daily", value: "daily" }]} />
        </Group>
        {mode === "intraday" ? (
          <Group gap="xs">
            <Button variant="default" size="xs" disabled={pos <= 0} onClick={() => setDate(days[pos - 1])} aria-label="Previous trading day"><IconChevronLeft size={16} /></Button>
            <TextInput
              type="date"
              size="xs"
              value={date || ""}
              min={days?.[0]}
              max={days?.at(-1)}
              onChange={(e) => {
                const v = e.currentTarget.value;
                if (days?.includes(v)) setDate(v);
              }}
              aria-label="Show data up to this date"
            />
            <Button variant="default" size="xs" disabled={pos < 0 || pos >= days.length - 1} onClick={() => setDate(days[pos + 1])} aria-label="Next trading day"><IconChevronRight size={16} /></Button>
            <SegmentedControl size="xs" value={tf} onChange={setTf} data={TFS} />
            <ChartControls prefs={prefs} intraday hasVolume={false} />
          </Group>
        ) : (
          <Group gap="xs">
            <SegmentedControl size="xs" value={range} onChange={setRange} data={[{ label: "60 days", value: "60" }, { label: "120 days", value: "120" }, { label: "250 days", value: "250" }, { label: "500 days", value: "500" }]} />
            <ChartControls prefs={prefs} intraday={false} hasVolume={false} />
          </Group>
        )}
      </Group>

      {err && <Alert color="red" icon={<IconAlertCircle />}>{err}</Alert>}
      {busyNow && <Center py="xl"><Loader /></Center>}
      {!err && !busyNow && mode === "intraday" && candles.length > 0 && (
        <MarketChart candles={candles} resetKey={`i${index.key}-${loaded.key}-${tf}`} initialBars={lastDayBars} hasMore={hasMore} onNeedMore={loadOlder} showVolume={false} candleType={prefs.candleType} indicators={prefs.indicators} warmup={warmup} />
      )}
      {!err && !busyNow && mode === "daily" && daily.candles.length > 0 && (
        <MarketChart candles={daily.candles} warmup={daily.warm} resetKey={`d${index.key}-${range}`} intraday={false} showVolume={false} candleType={prefs.candleType} indicators={prefs.indicators} />
      )}
    </Card>
  );
};

/* ---------------- forex (gold) chart: 24h market, UTC candles loaded in blocks while scrolling back ---------------- */

const FX_TFS = [
  { label: "1m", value: "1" },
  { label: "5m", value: "5" },
  { label: "15m", value: "15" },
  { label: "30m", value: "30" },
  { label: "1h", value: "60" },
  { label: "4h", value: "240" },
  { label: "1D", value: "1440" },
];
const FX_BLOCK = 1000; // candles per request
const fxCandle = (c) => ({ time: c[0] / 1000, open: c[1], high: c[2], low: c[3], close: c[4] }); // time = UTC seconds (the chart shows the UTC clock)

const ForexView = ({ instrument }) => {
  const [tf, setTf] = useState("15");
  const [upTo, setUpTo] = useState(""); // YYYY-MM-DD, empty = latest
  const [data, setData] = useState({ candles: [], first: null, loading: true, error: null, key: 0 });
  const busy = useRef(false);
  const prefs = useChartPrefs();

  useEffect(() => {
    let alive = true;
    const to = upTo ? `&to=${Date.parse(`${upTo}T23:59:59Z`) + 1000}` : "";
    apiRequest("GET", `${BASE}/forex/${instrument.key}/bars?tf=${tf}&count=${FX_BLOCK}${to}`)
      .then((r) => alive && setData((d) => ({ candles: r.candles.map(fxCandle), first: r.first, loading: false, error: null, key: d.key + 1 })))
      .catch((e) => alive && setData({ candles: [], first: null, loading: false, error: errText(e), key: 0 }));
    return () => {
      alive = false;
    };
  }, [instrument.key, tf, upTo]);

  const oldestMs = data.candles.length ? data.candles[0].time * 1000 : null;
  const hasMore = oldestMs !== null && data.first !== null && oldestMs > data.first + Number(tf) * 60000;

  const loadOlder = useCallback(() => {
    if (busy.current || oldestMs === null) return;
    busy.current = true;
    apiRequest("GET", `${BASE}/forex/${instrument.key}/bars?tf=${tf}&count=${FX_BLOCK}&to=${oldestMs}`)
      .then((r) => setData((d) => (d.candles[0]?.time * 1000 === oldestMs ? { ...d, candles: [...r.candles.map(fxCandle), ...d.candles] } : d)))
      .catch(() => {})
      .finally(() => {
        busy.current = false;
      });
  }, [instrument.key, tf, oldestMs]);

  const daily = tf === "1440";
  const candles = useMemo(() => (daily ? data.candles.map((c) => ({ ...c, time: new Date(c.time * 1000).toISOString().slice(0, 10) })) : data.candles), [data.candles, daily]);

  return (
    <Card withBorder radius="md" padding="md">
      <Group justify="space-between" mb="sm" wrap="wrap">
        <Group gap="sm">
          <Text fw={600}>{instrument.label}</Text>
          <Badge variant="light" color="gray">UTC</Badge>
        </Group>
        <Group gap="xs">
          <TextInput
            type="date"
            size="xs"
            value={upTo}
            min={instrument.from ? new Date(instrument.from).toISOString().slice(0, 10) : undefined}
            max={instrument.to ? new Date(instrument.to).toISOString().slice(0, 10) : undefined}
            onChange={(e) => setUpTo(e.currentTarget.value)}
            aria-label="Show data up to this date"
          />
          {upTo && <Button variant="subtle" size="xs" onClick={() => setUpTo("")}>Latest</Button>}
          <SegmentedControl size="xs" value={tf} onChange={setTf} data={FX_TFS} />
          <ChartControls prefs={prefs} intraday={!daily} hasVolume={false} />
        </Group>
      </Group>
      {data.error && <Alert color="red" icon={<IconAlertCircle />}>{data.error}</Alert>}
      {data.loading && !candles.length && <Center py="xl"><Loader /></Center>}
      {!data.error && candles.length > 0 && (
        <MarketChart candles={candles} resetKey={`f${instrument.key}-${tf}-${upTo}-${data.key}`} intraday={!daily} initialBars={daily ? 0 : 150} hasMore={hasMore} onNeedMore={loadOlder} showVolume={false} candleType={prefs.candleType} indicators={prefs.indicators} />
      )}
    </Card>
  );
};

/* ---------------- option chart of one expiry / leg / strike ---------------- */

const OptionChart = ({ index, expiry, strike, leg }) => {
  const [clean, setClean] = useState(true);
  const [tf, setTf] = useState("1");
  const [day, setDay] = useState("all");
  const prefs = useChartPrefs();
  const [data, setData] = useState({ loading: true, error: null, chart: null });

  useEffect(() => {
    let alive = true;
    setData({ loading: true, error: null, chart: null });
    setDay("all");
    // a finished expiry never changes: kept until pushed out. The running expiry is still growing: 5 minutes
    cached(`opt:${index.key}:${expiry}:${leg}:${strike}:${clean ? 1 : 0}`, () => apiRequest("GET", `${BASE}/${index.key}/option-chart?expiry=${expiry}&strike=${strike}&leg=${leg}&clean=${clean ? 1 : 0}`), expiry === "current" ? SHORT_TTL : null)
      .then((chart) => alive && setData({ loading: false, error: null, chart }))
      .catch((e) =>
        alive &&
        setData({
          loading: false,
          error: String(e?.message || "").includes("404") ? `No ${leg} ${strike} data for this expiry.` : errText(e),
          chart: null,
        })
      );
    return () => {
      alive = false;
    };
  }, [index.key, expiry, strike, leg, clean]);

  const chart = data.chart;
  const candles = useMemo(() => {
    if (!chart) return [];
    const list = day === "all" ? chart.days : chart.days.filter((d) => d.date === day);
    return list.flatMap((d) => aggregate(d.date, d.bars, Number(tf)));
  }, [chart, day, tf]);

  // a single day selected: the days before it still seed Heikin Ashi
  const warmup = useMemo(() => {
    if (!chart || day === "all") return [];
    const i = chart.days.findIndex((d) => d.date === day);
    return chart.days.slice(Math.max(0, i - 5), Math.max(0, i)).flatMap((d) => aggregate(d.date, d.bars, Number(tf)));
  }, [chart, day, tf]);

  return (
    <Card withBorder radius="md" padding="md">
      <Group justify="space-between" mb="sm" wrap="wrap">
        <Group gap="xs">
          <Text fw={600}>{index.label} {strike} {leg}</Text>
          <Badge variant="light">{expiry === "current" ? "Running expiry" : `Expiry ${fmtDate(expiry)}`}</Badge>
        </Group>
        <Group gap="md">
          <Switch size="xs" checked={clean} onChange={(e) => setClean(e.currentTarget.checked)} label="Hide no-trade bars" />
          <SegmentedControl size="xs" value={tf} onChange={setTf} data={TFS} />
          <ChartControls prefs={prefs} intraday hasVolume />
        </Group>
      </Group>

      {data.error && <Alert color="red" icon={<IconAlertCircle />}>{data.error}</Alert>}
      {data.loading && <Center py="xl"><Loader /></Center>}
      {chart && (
        <>
          <ScrollArea type="auto" mb="xs">
            <SegmentedControl
              size="xs"
              value={day}
              onChange={setDay}
              data={[{ label: "All days", value: "all" }, ...chart.days.map((d) => ({ label: dayjs(d.date).format("ddd DD MMM"), value: d.date }))]}
            />
          </ScrollArea>
          {chart.days.some((d) => d.contract === "next") && (
            <Text size="xs" c="dimmed" mb="xs">
              {fmtDate(chart.days[0].date)} is the previous expiry day: this contract traded as the next expiry that day.
            </Text>
          )}
          <MarketChart candles={candles} resetKey={`o${index.key}-${expiry}-${strike}-${leg}-${day}-${clean}-${tf}`} candleType={prefs.candleType} indicators={prefs.indicators} warmup={warmup} />
        </>
      )}
    </Card>
  );
};

/* ---------------- options: search + expiries + strike pick ---------------- */

const PAGE = 15;

const OptionsView = ({ index }) => {
  const [strikeText, setStrikeText] = useState("");
  const [legFilter, setLegFilter] = useState("ALL");
  const strikeQ = useDebounced(strikeText, 500);
  const [res, setRes] = useState({ loading: true, error: null, expiries: [], search: null });
  const [shown, setShown] = useState(PAGE);
  const [sel, setSel] = useState(null); // { expiry, leg, strike }
  const [strikes, setStrikes] = useState({ loading: false, info: null });

  const searching = strikeQ !== "" && Number(strikeQ) > 0;

  useEffect(() => {
    let alive = true;
    let timer;
    const load = (first) => {
      if (first) setRes((r) => ({ ...r, loading: true, error: null }));
      const q = searching ? `?strike=${Number(strikeQ)}${legFilter !== "ALL" ? `&leg=${legFilter}` : ""}` : "";
      apiRequest("GET", `${BASE}/${index.key}/expiries${q}`)
        .then((r) => {
          if (!alive) return;
          setRes({ loading: false, error: null, expiries: r.expiries, search: r.search });
          if (r.search && !r.search.ready) timer = setTimeout(() => load(false), 4000); // strike index still building
        })
        .catch((e) => alive && setRes({ loading: false, error: errText(e), expiries: [], search: null }));
    };
    load(true);
    setShown(PAGE);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [index.key, strikeQ, legFilter, searching]);

  const pick = (g) => {
    const wantLeg = legFilter !== "ALL" ? legFilter : g.legs?.[0] || "CE";
    setSel({ expiry: g.expiry, leg: wantLeg, strike: searching ? Number(strikeQ) : null });
    setStrikes({ loading: true, info: null });
    cached(`strikes:${index.key}:${g.expiry}`, () => apiRequest("GET", `${BASE}/${index.key}/expiries/${g.expiry}/strikes`), g.expiry === "current" ? SHORT_TTL : null)
      .then((info) => {
        setStrikes({ loading: false, info });
        setSel((s) => {
          if (!s || s.expiry !== g.expiry || s.strike) return s;
          const list = info[s.leg];
          return { ...s, strike: list[Math.floor(list.length / 2)]?.strike ?? null }; // nearest to the middle of the range
        });
      })
      .catch(() => setStrikes({ loading: false, info: null }));
  };

  const legList = strikes.info && sel ? strikes.info[sel.leg] : [];

  return (
    <Box>
      <Card withBorder radius="md" padding="md" mb="md">
        <Group align="flex-end" wrap="wrap">
          <NumberInput
            label="Strike price"
            placeholder="e.g. 25000"
            min={0}
            step={50}
            hideControls
            value={strikeText === "" ? "" : Number(strikeText)}
            onChange={(v) => setStrikeText(v === "" || v === null ? "" : String(v))}
            leftSection={<IconSearch size={16} />}
            w={190}
          />
          <Box>
            <Text size="sm" fw={500} mb={4}>Option leg</Text>
            <SegmentedControl value={legFilter} onChange={setLegFilter} data={[{ label: "Both", value: "ALL" }, { label: "CE (Call)", value: "CE" }, { label: "PE (Put)", value: "PE" }]} />
          </Box>
          {strikeText !== "" && <Button variant="subtle" onClick={() => setStrikeText("")}>Clear</Button>}
        </Group>
        <Text size="xs" c="dimmed" mt="xs">
          {searching ? `Expiries that traded the ${strikeQ} strike` : "Leave the strike empty to browse every expiry, or type a strike to see only the expiries that have it."}
        </Text>
        {searching && res.search && !res.search.ready && (
          <Box mt="xs">
            <Text size="xs" c="orange">Indexing strikes ({res.search.done}/{res.search.total}). The list fills in as it goes.</Text>
            <Progress value={(res.search.done / Math.max(1, res.search.total)) * 100} size="xs" mt={4} animated />
          </Box>
        )}
      </Card>

      {res.error && <Alert color="red" icon={<IconAlertCircle />} mb="md">{res.error}</Alert>}
      {res.loading && <Center py="xl"><Loader /></Center>}

      {!res.loading && !res.error && (
        <SimpleGrid cols={{ base: 1, md: sel ? 2 : 1 }} spacing="md">
          <Card withBorder radius="md" padding="sm">
            <Text size="sm" fw={600} mb="xs">{res.expiries.length} expiries</Text>
            {res.expiries.length === 0 ? (
              <Text size="sm" c="dimmed" p="sm">{searching && res.search && !res.search.ready ? "Searching…" : "No expiry has data for this strike."}</Text>
            ) : (
              <ScrollArea.Autosize mah={sel ? 520 : 640}>
                <Table highlightOnHover verticalSpacing={6}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Expiry</Table.Th>
                      <Table.Th>Days stored</Table.Th>
                      {searching && <Table.Th>Legs</Table.Th>}
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {res.expiries.slice(0, shown).map((g) => (
                      <Table.Tr key={g.expiry} onClick={() => pick(g)} style={{ cursor: "pointer", background: sel?.expiry === g.expiry ? "var(--mantine-color-blue-light)" : undefined }}>
                        <Table.Td>
                          {g.pending ? <Text size="sm">Running expiry</Text> : <Text size="sm">{dayjs(g.expiry).format("ddd, DD MMM YYYY")}</Text>}
                          <Text size="xs" c="dimmed">{fmtDate(g.from)} – {fmtDate(g.to)}</Text>
                        </Table.Td>
                        <Table.Td>{searching ? g.legs.map((l) => g.strikeDays[l].length).join(" / ") : g.days}</Table.Td>
                        {searching && (
                          <Table.Td>
                            <Group gap={4}>{g.legs.map((l) => <Badge key={l} size="sm" color={l === "CE" ? "green" : "red"} variant="light">{l}</Badge>)}</Group>
                          </Table.Td>
                        )}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
                {shown < res.expiries.length && (
                  <Center py="xs"><Button variant="subtle" size="xs" onClick={() => setShown((s) => s + PAGE * 2)}>Show more</Button></Center>
                )}
              </ScrollArea.Autosize>
            )}
          </Card>

          {sel && (
            <Card withBorder radius="md" padding="md">
              <Text size="sm" fw={600} mb="xs">
                {sel.expiry === "current" ? "Running expiry" : `Expiry ${fmtDate(sel.expiry)}`}
              </Text>
              {strikes.loading && <Loader size="sm" />}
              {strikes.info && (
                <>
                  <Group align="flex-end" wrap="wrap">
                    <SegmentedControl
                      value={sel.leg}
                      onChange={(leg) => {
                        const list = strikes.info[leg];
                        const keep = list.some((s) => s.strike === sel.strike);
                        setSel({ ...sel, leg, strike: keep ? sel.strike : list[Math.floor(list.length / 2)]?.strike ?? null });
                      }}
                      data={[{ label: "CE (Call)", value: "CE" }, { label: "PE (Put)", value: "PE" }]}
                    />
                    <Select
                      label="Strike"
                      searchable
                      allowDeselect={false}
                      w={200}
                      data={legList.map((s) => ({ value: String(s.strike), label: `${s.strike}  ·  ${s.days}d` }))}
                      value={sel.strike ? String(sel.strike) : null}
                      onChange={(v) => setSel({ ...sel, strike: Number(v) })}
                      nothingFoundMessage="No such strike"
                    />
                  </Group>
                  <Text size="xs" c="dimmed" mt="xs">
                    {strikes.info.CE.length + strikes.info.PE.length > 0 ? `Spot ranged ${strikes.info.spotLow?.toFixed(0)} – ${strikes.info.spotHigh?.toFixed(0)} this expiry. The number after the strike is how many of the ${strikes.info.totalDays} days have its data.` : ""}
                  </Text>
                </>
              )}
            </Card>
          )}
        </SimpleGrid>
      )}

      {sel?.strike && (
        <Box mt="md">
          <OptionChart index={index} expiry={sel.expiry} strike={sel.strike} leg={sel.leg} />
        </Box>
      )}
    </Box>
  );
};

/* ---------------- page ---------------- */

const MarketCharts = () => {
  const [state, setState] = useState({ loading: true, allowed: false, indices: [], error: null });
  const [index, setIndex] = useState(null);
  const [tab, setTab] = useState("index");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await apiRequest("GET", `${BASE}/access`);
        if (!a.allowed) return alive && setState({ loading: false, allowed: false, indices: [], error: null });
        // NIFTY / SENSEX need the market data flag, gold needs the forex flag; either one opens the page
        const r = a.marketData === false ? { indices: [] } : await apiRequest("GET", `${BASE}/indices`);
        // forex (gold) lives in its own bucket: if it cannot be read the other cards still show
        const fx = a.forex ? await apiRequest("GET", `${BASE}/forex/instruments`).then((x) => x.instruments).catch(() => []) : [];
        const forex = fx.map((f) => ({ ...f, kind: "forex", days: f.months }));
        alive && setState({ loading: false, allowed: true, indices: [...r.indices, ...forex], error: null });
      } catch {
        alive && setState({ loading: false, allowed: false, indices: [], error: "Could not load market charts. Please refresh." });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (state.loading) return <Center py="xl"><Loader /></Center>;

  if (state.error) return <Box p="md"><Alert color="red" icon={<IconAlertCircle />}>{state.error}</Alert></Box>;

  if (!state.allowed) {
    return (
      <Box p="md">
        <Text size="xl" fw={700} mb="lg">Market Charts</Text>
        <Card withBorder radius="md" padding="xl" maw={560}>
          <Group gap="md" wrap="nowrap" align="flex-start">
            <ThemeIcon size={42} radius="md" variant="light" color="gray"><IconLock size={22} /></ThemeIcon>
            <div>
              <Text fw={600}>Premium feature</Text>
              <Text size="sm" c="dimmed">Market charts are not enabled for your account. Contact support to get access.</Text>
            </div>
          </Group>
        </Card>
      </Box>
    );
  }

  return (
    <Box p="md">
      <Group justify="space-between" mb="lg" wrap="wrap">
        <div>
          <Text size="xl" fw={700}>Market Charts</Text>
          <Text size="sm" c="dimmed">Explore the stored 1-minute index, option and gold data</Text>
        </div>
        {index && (
          <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => setIndex(null)}>All indices</Button>
        )}
      </Group>

      {!index && (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
          {state.indices.map((i) => (
            <Card
              key={i.key}
              withBorder
              radius="md"
              padding="lg"
              style={{ cursor: i.available ? "pointer" : "not-allowed", opacity: i.available ? 1 : 0.6 }}
              onClick={() => {
                if (!i.available) return;
                setIndex(i);
                setTab("index");
              }}
            >
              <Group justify="space-between" mb="sm">
                <ThemeIcon size={42} radius="md" variant="light"><IconChartCandle size={24} /></ThemeIcon>
                {!i.available && <Badge color="gray" variant="light">Coming soon</Badge>}
              </Group>
              <Text fw={600} mb={4}>{i.label}</Text>
              <Text size="sm" c="dimmed">
                {i.available ? `${fmtDate(i.from)} – ${fmtDate(i.to)} · ${i.kind === "forex" ? "1-minute bars, 24h market (UTC)" : `${i.days} trading days`}` : "Data is not available yet"}
              </Text>
            </Card>
          ))}
        </SimpleGrid>
      )}

      {index && (
        <>
          <Text fw={600} size="lg" mb="sm">{index.label}</Text>
          {index.kind === "forex" ? (
            <ForexView instrument={index} />
          ) : (
            <Tabs value={tab} onChange={setTab} keepMounted={false}>
              <Tabs.List mb="md">
                <Tabs.Tab value="index">Index chart</Tabs.Tab>
                <Tabs.Tab value="options">Options</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="index"><IndexView index={index} /></Tabs.Panel>
              <Tabs.Panel value="options"><OptionsView index={index} /></Tabs.Panel>
            </Tabs>
          )}
        </>
      )}
    </Box>
  );
};

export default MarketCharts;
