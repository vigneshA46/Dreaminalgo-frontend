import React, { useEffect, useMemo, useState } from "react";
import { ActionIcon, Badge, Box, Button, ColorInput, Divider, Group, Menu, NumberInput, Popover, ScrollArea, Select, Text, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconChartCandle, IconEye, IconEyeOff, IconPlus, IconSearch, IconTrash, IconActivity } from "@tabler/icons-react";
import { CANDLE_TYPES, PALETTE, REGISTRY, defaultParams, titleOf } from "./indicators";

/* Candle type + indicators for the chart top bar. The choice is kept in the browser (localStorage), same for every chart. */

const KEY = "marketCharts.prefs.v1";

const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v === "object") return { candleType: v.candleType || "candles", indicators: Array.isArray(v.indicators) ? v.indicators.filter((i) => REGISTRY[i.type]) : [] };
  } catch {
    /* ignore */
  }
  return { candleType: "candles", indicators: [] };
};

export const useChartPrefs = () => {
  const [prefs, setPrefs] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage full or blocked: the choice just is not remembered */
    }
  }, [prefs]);

  const api = useMemo(
    () => ({
      setCandleType: (candleType) => setPrefs((p) => ({ ...p, candleType })),
      add: (type) =>
        setPrefs((p) => ({
          ...p,
          indicators: [...p.indicators, { uid: `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`, type, params: defaultParams(type), color: PALETTE[p.indicators.length % PALETTE.length], hidden: false }],
        })),
      update: (uid, patch) => setPrefs((p) => ({ ...p, indicators: p.indicators.map((i) => (i.uid === uid ? { ...i, ...patch, params: patch.params ? { ...i.params, ...patch.params } : i.params } : i)) })),
      remove: (uid) => setPrefs((p) => ({ ...p, indicators: p.indicators.filter((i) => i.uid !== uid) })),
      clear: () => setPrefs((p) => ({ ...p, indicators: [] })),
    }),
    []
  );
  return { ...prefs, ...api };
};

const GROUPS = [
  ["overlay", "On the price chart"],
  ["panel", "In its own panel"],
];

/** candleType, indicators: from useChartPrefs; intraday / hasVolume say what this chart can show */
export const ChartControls = ({ prefs, intraday = true, hasVolume = true }) => {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const typeLabel = CANDLE_TYPES.find((t) => t.value === prefs.candleType)?.label || "Candles";

  const reason = (def) => (def.intradayOnly && !intraday ? "Intraday charts only" : def.needsVolume && !hasVolume ? "Needs volume (option charts)" : null);
  const ql = q.trim().toLowerCase();

  return (
    <Group gap="xs">
      <Menu shadow="md" width={190} position="bottom-end">
        <Menu.Target>
          <Button size="xs" variant="default" leftSection={<IconChartCandle size={15} />}>{typeLabel}</Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>Candle type</Menu.Label>
          {CANDLE_TYPES.map((t) => (
            <Menu.Item key={t.value} onClick={() => prefs.setCandleType(t.value)} rightSection={prefs.candleType === t.value ? <IconCheck size={14} /> : null}>
              {t.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>

      <Popover opened={open} onChange={setOpen} width={380} position="bottom-end" shadow="md" withinPortal>
        <Popover.Target>
          <Button size="xs" variant="default" leftSection={<IconActivity size={15} />} onClick={() => setOpen((o) => !o)}>
            Indicators{prefs.indicators.length ? ` (${prefs.indicators.length})` : ""}
          </Button>
        </Popover.Target>
        <Popover.Dropdown p="sm">
          {prefs.indicators.length > 0 && (
            <>
              <Group justify="space-between" mb={6}>
                <Text size="xs" fw={600} c="dimmed">ON THIS CHART</Text>
                <Button size="compact-xs" variant="subtle" color="red" onClick={prefs.clear}>Remove all</Button>
              </Group>
              <ScrollArea.Autosize mah={240} mb="xs">
                {prefs.indicators.map((ind) => {
                  const def = REGISTRY[ind.type];
                  const why = reason(def);
                  return (
                    <Box key={ind.uid} mb={8} style={{ opacity: ind.hidden || why ? 0.55 : 1 }}>
                      <Group justify="space-between" wrap="nowrap" gap={4}>
                        <Group gap={6} wrap="nowrap">
                          <Box w={10} h={10} style={{ background: ind.color, borderRadius: 2, flexShrink: 0 }} />
                          <Text size="sm" fw={500}>{titleOf(ind)}</Text>
                          {why && <Badge size="xs" color="gray" variant="light">{why}</Badge>}
                        </Group>
                        <Group gap={2} wrap="nowrap">
                          <Tooltip label={ind.hidden ? "Show" : "Hide"}>
                            <ActionIcon size="sm" variant="subtle" color="gray" onClick={() => prefs.update(ind.uid, { hidden: !ind.hidden })} aria-label="Show or hide">
                              {ind.hidden ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Remove">
                            <ActionIcon size="sm" variant="subtle" color="red" onClick={() => prefs.remove(ind.uid)} aria-label="Remove"><IconTrash size={15} /></ActionIcon>
                          </Tooltip>
                        </Group>
                      </Group>
                      <Group gap={6} mt={4} wrap="wrap">
                        {def.params.map((pd) =>
                          pd.options ? (
                            <Select key={pd.key} size="xs" w={120} allowDeselect={false} label={pd.label} data={pd.options.map(([value, label]) => ({ value, label }))} value={ind.params[pd.key]} onChange={(v) => prefs.update(ind.uid, { params: { [pd.key]: v } })} />
                          ) : (
                            <NumberInput key={pd.key} size="xs" w={86} label={pd.label} min={pd.min} max={pd.max} step={pd.step} value={ind.params[pd.key]} onChange={(v) => v !== "" && Number.isFinite(Number(v)) && prefs.update(ind.uid, { params: { [pd.key]: Number(v) } })} />
                          )
                        )}
                        {ind.type !== "supertrend" && ind.type !== "prevday" && ind.type !== "pivots" && ind.type !== "orb" && (
                          <ColorInput size="xs" w={100} label="Colour" swatches={PALETTE} format="hex" value={ind.color} onChange={(v) => prefs.update(ind.uid, { color: v })} />
                        )}
                      </Group>
                    </Box>
                  );
                })}
              </ScrollArea.Autosize>
              <Divider mb="xs" />
            </>
          )}

          <TextInput size="xs" placeholder="Search indicators" leftSection={<IconSearch size={14} />} value={q} onChange={(e) => setQ(e.currentTarget.value)} mb="xs" />
          <ScrollArea.Autosize mah={300}>
            {GROUPS.map(([group, title]) => {
              const items = Object.entries(REGISTRY).filter(([, d]) => d.group === group && (!ql || `${d.label} ${d.full}`.toLowerCase().includes(ql)));
              if (!items.length) return null;
              return (
                <Box key={group} mb="xs">
                  <Text size="xs" fw={600} c="dimmed" mb={4}>{title.toUpperCase()}</Text>
                  {items.map(([type, d]) => {
                    const why = reason(d);
                    return (
                      <Group key={type} justify="space-between" wrap="nowrap" py={3}>
                        <div>
                          <Text size="sm">{d.label}</Text>
                          <Text size="xs" c="dimmed">{why || d.full}</Text>
                        </div>
                        <ActionIcon size="sm" variant="light" onClick={() => prefs.add(type)} aria-label={`Add ${d.label}`}><IconPlus size={15} /></ActionIcon>
                      </Group>
                    );
                  })}
                </Box>
              );
            })}
          </ScrollArea.Autosize>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
};
