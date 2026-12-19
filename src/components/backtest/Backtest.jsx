import React, { useEffect, useState } from "react";
import { Alert, Box, Card, Center, Group, Loader, SegmentedControl, SimpleGrid, Text, ThemeIcon } from "@mantine/core";
import { IconAlertCircle, IconArrowRight, IconChartCandle, IconLock } from "@tabler/icons-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../../utils/api";
import { DEFAULT_MARKET, MARKETS, marketOf, strategyMarkets } from "./markets";
import { useMyBacktests } from "./useMyBacktests";

const Backtest = () => {
  const navigate = useNavigate();
  const { loading, strategies, error } = useMyBacktests();
  const [params, setParams] = useSearchParams();

  // markets that need a user flag (gold = forex) only show for users an admin has enabled them for
  const [flags, setFlags] = useState({ forex: false });
  useEffect(() => {
    apiRequest("GET", "/api/market-data/access")
      .then((r) => setFlags({ forex: !!r?.forex }))
      .catch(() => setFlags({ forex: false }));
  }, []);
  const markets = MARKETS.filter((m) => !m.needs || flags[m.needs]);
  const picked = params.get("market");
  const market = markets.some((m) => m.key === picked) ? picked : DEFAULT_MARKET;
  const shown = strategies.filter((s) => strategyMarkets(s).includes(market));

  return (
    <Box p="md">
      <Text size="xl" fw={700}>
        Backtest
      </Text>
      <Text size="sm" c="dimmed" mb="lg">
        See how a strategy would have traded on any past day
      </Text>

      {markets.length > 1 && (
        <SegmentedControl
          mb="lg"
          value={market}
          onChange={(v) => setParams(v === DEFAULT_MARKET ? {} : { market: v })}
          data={markets.map((m) => ({ label: m.label, value: m.key }))}
        />
      )}

      {loading && (
        <Center py="xl">
          <Loader />
        </Center>
      )}

      {error && (
        <Alert color="red" icon={<IconAlertCircle />}>
          {error}
        </Alert>
      )}

      {!loading && !error && strategies.length > 0 && shown.length === 0 && (
        <Card withBorder radius="md" padding="xl" maw={560}>
          <Text fw={600}>No strategies on {marketOf(market).label} yet</Text>
          <Text size="sm" c="dimmed">Strategies are being added to this market one by one.</Text>
        </Card>
      )}

      {!loading && !error && strategies.length === 0 && (
        <Card withBorder radius="md" padding="xl" maw={560}>
          <Group gap="md" wrap="nowrap" align="flex-start">
            <ThemeIcon size={42} radius="md" variant="light" color="gray">
              <IconLock size={22} />
            </ThemeIcon>
            <div>
              <Text fw={600}>No backtests available yet</Text>
              <Text size="sm" c="dimmed">
                Backtesting is enabled per strategy. Contact support to get access to a strategy's backtest.
              </Text>
            </div>
          </Group>
        </Card>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
        {shown.map((s) => (
          <Card
            key={s.key}
            withBorder
            radius="md"
            padding="lg"
            style={{ cursor: "pointer" }}
            onClick={() => navigate(market === DEFAULT_MARKET ? `/backtest/${s.key}` : `/backtest/${s.key}?market=${market}`)}
          >
            <Group justify="space-between" mb="sm">
              <ThemeIcon size={42} radius="md" variant="light">
                <IconChartCandle size={24} />
              </ThemeIcon>
              <IconArrowRight size={20} color="gray" />
            </Group>
            <Text fw={600} mb={6} style={{ wordBreak: "break-word" }}>
              {s.title}
            </Text>
            <Text size="sm" c="dimmed">
              {s.description}
            </Text>
          </Card>
        ))}
      </SimpleGrid>
    </Box>
  );
};

export default Backtest;
