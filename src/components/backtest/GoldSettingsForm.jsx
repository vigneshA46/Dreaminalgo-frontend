import React from "react";
import { Group, NumberInput, Paper, SimpleGrid, Stack, Switch, Text, TextInput } from "@mantine/core";
import { goldSettingsError } from "./goldSettings";

/*
 * Settings every strategy needs when it runs on gold (XAUUSD): the trading window (UTC), the lots and the spread cost.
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
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <Stack gap={4}>
          <Text size="sm" fw={500}>Trading window start (UTC)</Text>
          <TextInput type="time" value={value.windowStart} onChange={(e) => set({ windowStart: e.currentTarget.value })} disabled={disabled} aria-label="Window start" />
          <Text size="xs" c="dimmed">The first minute of each day. Gann lines and candles start here.</Text>
        </Stack>
        <Stack gap={4}>
          <Text size="sm" fw={500}>Trading window end (UTC)</Text>
          <TextInput type="time" value={value.windowEnd} onChange={(e) => set({ windowEnd: e.currentTarget.value })} disabled={disabled} aria-label="Window end" />
          <Text size="xs" c="dimmed">No new trades from here; open trades are closed.</Text>
        </Stack>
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
      {err && (
        <Text size="xs" c="red" mt="xs">
          {err}
        </Text>
      )}
    </Paper>
  );
};
