import React from "react";
import { NumberInput, Paper, SimpleGrid, Stack, Text } from "@mantine/core";

const Field = ({ title, hint, children }) => (
  <Stack gap={4}>
    <Text size="sm" fw={500}>
      {title}
    </Text>
    {children}
    <Text size="xs" c="dimmed">
      {hint}
    </Text>
  </Stack>
);

/** Gold settings of Pivot buffer: the two shares of the gap to the next pivot. */
export const PivotBufferGoldForm = ({ value: v, onChange, disabled }) => (
  <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-gray-0)">
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
      <Field title="Entry buffer" hint="Entry when gold reaches the touched pivot + this share of the gap to the next pivot (the SL is the pivot).">
        <NumberInput value={v.bufferPct} onChange={(x) => onChange({ ...v, bufferPct: x })} min={1} max={500} step={5} decimalScale={2} rightSection="%" disabled={disabled} aria-label="Entry buffer %" error={Number(v.bufferPct) > 0 ? null : "Enter a percentage"} />
      </Field>
      <Field title="Target" hint="Target = entry + this share of the same gap.">
        <NumberInput value={v.targetPct} onChange={(x) => onChange({ ...v, targetPct: x })} min={1} max={500} step={5} decimalScale={2} rightSection="%" disabled={disabled} aria-label="Target %" error={Number(v.targetPct) > 0 ? null : "Enter a percentage"} />
      </Field>
    </SimpleGrid>
  </Paper>
);

/** Gold settings of Pivot fixed target: the target and the tick-entry distance, in price points (dollars per oz). */
export const PivotFixedGoldForm = ({ value: v, onChange, disabled }) => (
  <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-gray-0)">
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
      <Field title="Target (points)" hint="Exit when gold is this far above the entry. The stop is a candle close below the pivot.">
        <NumberInput value={v.targetPoints} onChange={(x) => onChange({ ...v, targetPoints: x })} min={0.1} step={0.5} decimalScale={2} leftSection="$" disabled={disabled} aria-label="Target points" error={Number(v.targetPoints) > 0 ? null : "Enter a distance"} />
      </Field>
      <Field title="Tick entry (points)" hint="After a pivot touch, a tick this far above the pivot enters straight away (0 = at the pivot).">
        <NumberInput value={v.tickEntryPoints} onChange={(x) => onChange({ ...v, tickEntryPoints: x })} min={0} step={0.5} decimalScale={2} leftSection="$" disabled={disabled} aria-label="Tick entry points" error={Number(v.tickEntryPoints) >= 0 ? null : "Enter a distance"} />
      </Field>
    </SimpleGrid>
  </Paper>
);
