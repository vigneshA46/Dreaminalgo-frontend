import React from "react";
import { Group, NumberInput, Paper, Select, SimpleGrid, Stack, Switch, Text, TextInput } from "@mantine/core";
import { GOLD_TIMEZONES, defaultSessions, goldSettingsError } from "./goldSettings";

/*
 * Settings every strategy needs when it runs on gold (XAUUSD): the clock, the trading window, the lots and the spread cost.
 * Shared by all strategies; the run page shows it when the Backtest page's market is Gold and sends it as body.marketSettings.
 * No default window: each user types their own.
 */

export const GoldSettingsForm = ({ value, onChange, disabled }) => {
  const set = (patch) => onChange({ ...value, ...patch });
  const err = goldSettingsError(value);
  return (
    <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-yellow-0)">
      <Text size="sm" fw={600} mb={6}>
        Gold (XAUUSD) settings
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }} spacing="md">
        <Stack gap={4}>
          <Text size="sm" fw={500}>Time zone</Text>
          <Select value={value.timezone || "IST"} onChange={(v) => v && set({ timezone: v, sessions: defaultSessions(v, value.sessions) })} data={GOLD_TIMEZONES} allowDeselect={false} disabled={disabled} aria-label="Time zone" />
          <Text size="xs" c="dimmed">Every time you type and every time in the results uses this clock.</Text>
        </Stack>
        <Stack gap={4}>
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm" fw={500}>Trade by session</Text>
            <Switch size="sm" checked={!!value.useSessions} onChange={(e) => set({ useSessions: e.currentTarget.checked })} disabled={disabled} aria-label="Trade by session" />
          </Group>
          <Text size="xs" c="dimmed">{value.useSessions ? "Each session below is run on its own (own range, entries and limits); results add up." : "Off: one trading window for the whole day."}</Text>
        </Stack>
        {!value.useSessions && (
          <>
        <Stack gap={4}>
          <Text size="sm" fw={500}>Trading window start</Text>
          <TextInput type="time" value={value.windowStart} onChange={(e) => set({ windowStart: e.currentTarget.value })} disabled={disabled} aria-label="Window start" />
          <Text size="xs" c="dimmed">The first minute of each day. Gann lines and candles start here.</Text>
        </Stack>
        <Stack gap={4}>
          <Text size="sm" fw={500}>Trading window end</Text>
          <TextInput type="time" value={value.windowEnd} onChange={(e) => set({ windowEnd: e.currentTarget.value })} disabled={disabled} aria-label="Window end" />
          <Text size="xs" c="dimmed">No new trades from here; open trades are closed.</Text>
        </Stack>
          </>
        )}
        <Stack gap={4}>
          <Text size="sm" fw={500}>Lots</Text>
          <NumberInput value={value.lots} onChange={(v) => set({ lots: v })} min={0.01} max={100} step={0.01} decimalScale={2} disabled={disabled} aria-label="Lots" />
          <Text size="xs" c="dimmed">1 lot = 100 oz, so $1 of price = $100 per lot.</Text>
        </Stack>
        <Stack gap={4}>
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm" fw={500}>Spread cost</Text>
            <Switch size="sm" checked={value.spread.enabled} onChange={(e) => set({ spread: { ...value.spread, enabled: e.currentTarget.checked } })} disabled={disabled} aria-label="Spread cost" />
          </Group>
          <NumberInput value={value.spread.value} onChange={(v) => set({ spread: { ...value.spread, value: v } })} min={0} max={100} step={0.1} decimalScale={2} leftSection="pts" disabled={disabled || !value.spread.enabled} aria-label="Spread points" />
          <Text size="xs" c="dimmed">{value.spread.enabled ? "Price points your broker charges on every trade." : "Off: results are before spread."}</Text>
        </Stack>
      </SimpleGrid>
      {value.useSessions && (
        <Stack gap="xs" mt="sm">
          {value.sessions.map((x, i) => {
            const patch = (p) => set({ sessions: value.sessions.map((y, k) => (k === i ? { ...y, ...p } : y)) });
            return (
              <Group key={x.key} gap="md" wrap="wrap" align="flex-end">
                <Switch size="sm" label={x.label} checked={x.enabled} onChange={(e) => patch({ enabled: e.currentTarget.checked })} disabled={disabled} style={{ width: 110 }} />
                <TextInput type="time" label="Start" value={x.start} onChange={(e) => patch({ start: e.currentTarget.value })} disabled={disabled || !x.enabled} w={120} />
                <TextInput type="time" label="End" value={x.end} onChange={(e) => patch({ end: e.currentTarget.value })} disabled={disabled || !x.enabled} w={120} />
                <Switch size="sm" label="Mark range" checked={x.markRange} onChange={(e) => patch({ markRange: e.currentTarget.checked })} disabled={disabled || !x.enabled} />
              </Group>
            );
          })}
          <Text size="xs" c="dimmed">
            Sessions may overlap; each one trades independently. A session is cut at midnight of the chosen clock. With Mark range off, a strategy that trades on a range (Range tracing, Range lines, First candle line, Hourly range) skips that session. Leave the strategy's own time boxes blank so they follow each session.
          </Text>
        </Stack>
      )}
      {err && (
        <Text size="xs" c="red" mt="xs">
          {err}
        </Text>
      )}
    </Paper>
  );
};
