import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, BarChart3, HeartPulse, ListFilter } from "lucide-react";
import { ApiError } from "@/lib/api";
import { isCompleteIpAddress } from "@/lib/format";
import {
  clearStoredAuth,
  loadStoredAuth,
  loadStoredTheme,
  saveStoredAuth,
  saveStoredTheme,
  type StoredAuth,
  type ThemeMode,
} from "@/lib/auth-store";
import type { DaysRange } from "@/types/analytics";
import {
  useDailyStatsQuery,
  useHealthQuery,
  useHeartbeatSummaryQuery,
  useOverviewQuery,
  useRecentEventsQuery,
  useRecentHeartbeatsQuery,
} from "@/hooks/useAnalyticsQueries";
import { AdminKeyGate } from "@/components/AdminKeyGate";
import { BreakdownGrid } from "@/components/BreakdownGrid";
import { DailyActivityChart } from "@/components/DailyActivityChart";
import { DashboardHeader } from "@/components/DashboardHeader";
import { DiagnosticsRow } from "@/components/DiagnosticsRow";
import { EventsExplorer } from "@/components/EventsExplorer";
import { HeartbeatsView } from "@/components/HeartbeatsView";
import { KpiCards } from "@/components/KpiCards";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function App() {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());
  const [authError, setAuthError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveStoredTheme(theme);
  }, [theme]);

  function handleUnlock(nextAuth: StoredAuth) {
    saveStoredAuth(nextAuth);
    setAuthError(null);
    setAuth(nextAuth);
  }

  function handleLock(reason?: string) {
    clearStoredAuth();
    setAuth(null);
    setAuthError(reason ?? null);
  }

  if (!auth) {
    return <AdminKeyGate initialError={authError} onUnlock={handleUnlock} />;
  }

  return (
    <DashboardView
      auth={auth}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
      onLock={handleLock}
    />
  );
}

interface DashboardViewProps {
  auth: StoredAuth;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLock: (reason?: string) => void;
}

function DashboardView({ auth, theme, onToggleTheme, onLock }: DashboardViewProps) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"overview" | "heartbeats" | "events">("overview");
  const [days, setDays] = useState<DaysRange>(30);
  const [refreshMs, setRefreshMs] = useState<number | false>(60_000);

  // Events Explorer filters
  const [eventNameFilter, setEventNameFilter] = useState("");
  const [installIdFilter, setInstallIdFilter] = useState("");
  const [sourceIpFilter, setSourceIpFilter] = useState("");
  const [eventsLimit, setEventsLimit] = useState(50);

  // Heartbeats Explorer filters
  const [hbInstallIdFilter, setHbInstallIdFilter] = useState("");
  const [hbSourceIpFilter, setHbSourceIpFilter] = useState("");
  const [hbLimit, setHbLimit] = useState(50);

  const creds = useMemo(
    () => ({ adminKey: auth.adminKey, baseUrl: auth.baseUrl }),
    [auth.adminKey, auth.baseUrl],
  );

  const serverSourceIp = isCompleteIpAddress(sourceIpFilter) ? sourceIpFilter.trim() : undefined;
  const serverHbSourceIp = isCompleteIpAddress(hbSourceIpFilter)
    ? hbSourceIpFilter.trim()
    : undefined;

  const healthQuery = useHealthQuery(auth.baseUrl, refreshMs || 60_000);
  const overviewQuery = useOverviewQuery(creds, days, refreshMs);
  const dailyQuery = useDailyStatsQuery(creds, days, refreshMs);
  const eventsQuery = useRecentEventsQuery(
    creds,
    {
      limit: eventsLimit,
      event_name: eventNameFilter || undefined,
      install_id: installIdFilter || undefined,
      source_ip: serverSourceIp,
    },
    refreshMs,
  );
  const heartbeatSummaryQuery = useHeartbeatSummaryQuery(creds, days, refreshMs);
  const heartbeatsQuery = useRecentHeartbeatsQuery(
    creds,
    {
      limit: hbLimit,
      install_id: hbInstallIdFilter || undefined,
      source_ip: serverHbSourceIp,
    },
    refreshMs,
  );

  // If any protected endpoint returns 401, bounce back to Admin Key gate cleanly.
  useEffect(() => {
    const errors = [
      overviewQuery.error,
      dailyQuery.error,
      eventsQuery.error,
      heartbeatSummaryQuery.error,
      heartbeatsQuery.error,
    ];
    const unauthorized = errors.find((e) => e instanceof ApiError && e.status === 401);
    if (unauthorized) {
      queryClient.clear();
      onLock("Your X-Admin-Key was rejected (401). Please unlock again.");
    }
  }, [
    overviewQuery.error,
    dailyQuery.error,
    eventsQuery.error,
    heartbeatSummaryQuery.error,
    heartbeatsQuery.error,
    onLock,
    queryClient,
  ]);

  const heartbeatsUnsupported =
    (heartbeatSummaryQuery.error instanceof ApiError &&
      heartbeatSummaryQuery.error.status === 404) ||
    (heartbeatsQuery.error instanceof ApiError && heartbeatsQuery.error.status === 404);

  const isFetching =
    overviewQuery.isFetching ||
    dailyQuery.isFetching ||
    eventsQuery.isFetching ||
    heartbeatSummaryQuery.isFetching ||
    heartbeatsQuery.isFetching;

  const lastUpdatedAt = Math.max(
    overviewQuery.dataUpdatedAt || 0,
    dailyQuery.dataUpdatedAt || 0,
    eventsQuery.dataUpdatedAt || 0,
    heartbeatSummaryQuery.dataUpdatedAt || 0,
    heartbeatsQuery.dataUpdatedAt || 0,
  );

  const primaryError =
    (overviewQuery.error instanceof ApiError && overviewQuery.error.detail) ||
    (dailyQuery.error instanceof ApiError && dailyQuery.error.detail) ||
    (eventsQuery.error instanceof ApiError && eventsQuery.error.detail) ||
    (!heartbeatsUnsupported &&
      heartbeatSummaryQuery.error instanceof ApiError &&
      heartbeatSummaryQuery.error.detail) ||
    (!heartbeatsUnsupported &&
      heartbeatsQuery.error instanceof ApiError &&
      heartbeatsQuery.error.detail) ||
    null;

  const knownEventNames = useMemo(
    () => (overviewQuery.data?.events_by_name ?? []).map((item) => item.key),
    [overviewQuery.data],
  );

  function handleJumpToEvent(eventName: string) {
    setEventNameFilter(eventName);
    setActiveTab("events");
  }

  function handleJumpToSourceIp(sourceIp: string) {
    setSourceIpFilter(sourceIp);
    setActiveTab("events");
  }

  function handleManualRefresh() {
    void queryClient.invalidateQueries();
  }

  function handleSignOut() {
    queryClient.clear();
    onLock();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <DashboardHeader
        days={days}
        onDaysChange={setDays}
        refreshMs={refreshMs}
        onRefreshMsChange={setRefreshMs}
        isFetching={isFetching}
        lastUpdatedAt={lastUpdatedAt > 0 ? lastUpdatedAt : null}
        onManualRefresh={handleManualRefresh}
        health={healthQuery.data}
        healthError={healthQuery.isError}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onLock={handleSignOut}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {primaryError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-medium">Could not refresh analytics data</div>
              <div className="mt-0.5 text-xs opacity-90">{primaryError}</div>
            </div>
          </div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "overview" | "heartbeats" | "events")}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="overview">
                <BarChart3 className="h-3.5 w-3.5" />
                Overview &amp; Diagnostics
              </TabsTrigger>
              <TabsTrigger value="heartbeats">
                <HeartPulse className="h-3.5 w-3.5" />
                Heartbeats
                {heartbeatSummaryQuery.data && heartbeatSummaryQuery.data.active_last_24h > 0 && (
                  <span className="ml-1 rounded-full bg-rose-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-rose-500 dark:text-rose-400 tabular-nums">
                    {heartbeatSummaryQuery.data.active_last_24h}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="events">
                <ListFilter className="h-3.5 w-3.5" />
                Events Explorer
                {(eventNameFilter || installIdFilter || sourceIpFilter) && (
                  <span className="ml-1 h-1.5 w-1.5 rounded-full bg-primary" />
                )}
              </TabsTrigger>
            </TabsList>

            <div className="text-xs text-muted-foreground">
              Range: <strong className="text-foreground">Last {days} days</strong>
              {auth.baseUrl && (
                <>
                  {" "}
                  · Target: <code className="text-foreground">{auth.baseUrl}</code>
                </>
              )}
            </div>
          </div>

          <TabsContent value="overview" className="space-y-5">
            <KpiCards
              overview={overviewQuery.data}
              heartbeatSummary={heartbeatSummaryQuery.data}
              isLoading={overviewQuery.isLoading}
              onOpenHeartbeats={() => setActiveTab("heartbeats")}
            />

            <DailyActivityChart
              series={dailyQuery.data?.series ?? []}
              days={days}
              isLoading={dailyQuery.isLoading}
            />

            <DiagnosticsRow
              autoTestIssues={overviewQuery.data?.auto_test_issues ?? []}
              tabsViewed={overviewQuery.data?.tabs_viewed ?? []}
              isLoading={overviewQuery.isLoading}
              onFilterEvent={handleJumpToEvent}
            />

            <BreakdownGrid
              overview={overviewQuery.data}
              isLoading={overviewQuery.isLoading}
              onSelectEventName={handleJumpToEvent}
              onSelectSourceIp={handleJumpToSourceIp}
            />
          </TabsContent>

          <TabsContent value="heartbeats">
            <HeartbeatsView
              summary={heartbeatSummaryQuery.data}
              heartbeats={heartbeatsQuery.data ?? []}
              days={days}
              isSummaryLoading={heartbeatSummaryQuery.isLoading}
              isListLoading={heartbeatsQuery.isLoading}
              isFetching={heartbeatSummaryQuery.isFetching || heartbeatsQuery.isFetching}
              unsupportedBackend={heartbeatsUnsupported}
              installIdFilter={hbInstallIdFilter}
              onInstallIdFilterChange={setHbInstallIdFilter}
              sourceIpFilter={hbSourceIpFilter}
              onSourceIpFilterChange={setHbSourceIpFilter}
              limit={hbLimit}
              onLimitChange={setHbLimit}
            />
          </TabsContent>

          <TabsContent value="events">
            <EventsExplorer
              events={eventsQuery.data ?? []}
              isLoading={eventsQuery.isLoading}
              isFetching={eventsQuery.isFetching}
              knownEventNames={knownEventNames}
              eventNameFilter={eventNameFilter}
              onEventNameFilterChange={setEventNameFilter}
              installIdFilter={installIdFilter}
              onInstallIdFilterChange={setInstallIdFilter}
              sourceIpFilter={sourceIpFilter}
              onSourceIpFilterChange={setSourceIpFilter}
              limit={eventsLimit}
              onLimitChange={setEventsLimit}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default App;
