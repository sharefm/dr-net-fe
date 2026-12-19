import {
  Activity,
  ArrowDown,
  ArrowUp,
  Gauge,
  HeartPulse,
  Layers,
  Smartphone,
} from "lucide-react";
import { formatCompact, formatDecimal, formatNumber } from "@/lib/format";
import type { HeartbeatSummaryResponse, OverviewStatsResponse } from "@/types/analytics";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface KpiCardsProps {
  overview?: OverviewStatsResponse;
  heartbeatSummary?: HeartbeatSummaryResponse;
  isLoading: boolean;
  onOpenHeartbeats?: () => void;
}

export function KpiCards({
  overview,
  heartbeatSummary,
  isLoading,
  onOpenHeartbeats,
}: KpiCardsProps) {
  if (isLoading && !overview) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Card key={idx}>
            <CardContent className="p-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-8 w-24" />
              <Skeleton className="mt-3 h-3.5 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const totalEvents = overview?.total_events ?? 0;
  const uniqueInstalls = overview?.unique_installs ?? 0;
  const uniqueSessions = overview?.unique_sessions ?? 0;
  const days = overview?.days ?? 30;
  const speed = overview?.speedtest;

  const eventsPerDay = days > 0 ? totalEvents / days : 0;
  const eventsPerInstall = uniqueInstalls > 0 ? totalEvents / uniqueInstalls : 0;
  const sessionsPerInstall = uniqueInstalls > 0 ? uniqueSessions / uniqueInstalls : 0;
  const active24h = heartbeatSummary?.active_last_24h ?? 0;
  const heartbeatInstalls = heartbeatSummary?.unique_installs ?? 0;
  const totalHeartbeats = heartbeatSummary?.total_heartbeats ?? 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {/* Total Events */}
      <Card className="relative overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Events</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-500 dark:text-cyan-400">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
            {formatCompact(totalEvents)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {formatDecimal(eventsPerDay, 1)} avg / day · last {days}d
          </p>
        </CardContent>
      </Card>

      {/* Unique Installs */}
      <Card className="relative overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Unique Installs</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500 dark:text-indigo-400">
              <Smartphone className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
            {formatNumber(uniqueInstalls)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {formatDecimal(eventsPerInstall, 1)} events / install
          </p>
        </CardContent>
      </Card>

      {/* Unique Sessions */}
      <Card className="relative overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Unique Sessions</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500 dark:text-emerald-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
            {formatNumber(uniqueSessions)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {formatDecimal(sessionsPerInstall, 2)} sessions / install
          </p>
        </CardContent>
      </Card>

      {/* Active Devices (24h Heartbeats) */}
      <Card
        onClick={onOpenHeartbeats}
        className={
          onOpenHeartbeats
            ? "relative overflow-hidden transition-colors hover:border-primary/50 cursor-pointer"
            : "relative overflow-hidden"
        }
      >
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Active Devices (24h)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500 dark:text-rose-400">
              <HeartPulse className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
            {heartbeatSummary ? formatNumber(active24h) : "—"}
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {heartbeatSummary
              ? `${formatNumber(heartbeatInstalls)} installs · ${formatCompact(totalHeartbeats)} beats`
              : "Awaiting /v1/heartbeat data"}
          </p>
        </CardContent>
      </Card>

      {/* Speedtest Averages */}
      <Card className="relative overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Speedtest Avg</span>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="text-[11px] tabular-nums">
                {formatNumber(speed?.completed_count ?? 0)} runs
              </Badge>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500 dark:text-amber-400">
                <Gauge className="h-4 w-4" />
              </div>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <div>
              <div className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <ArrowDown className="h-3 w-3 text-cyan-500 dark:text-cyan-400" />
                Down
              </div>
              <div className="mt-0.5 text-lg font-bold tracking-tight tabular-nums">
                {formatDecimal(speed?.avg_download_mbps, 1)}
              </div>
              <div className="text-[10px] text-muted-foreground">Mbps</div>
            </div>

            <div>
              <div className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <ArrowUp className="h-3 w-3 text-indigo-500 dark:text-indigo-400" />
                Up
              </div>
              <div className="mt-0.5 text-lg font-bold tracking-tight tabular-nums">
                {formatDecimal(speed?.avg_upload_mbps, 1)}
              </div>
              <div className="text-[10px] text-muted-foreground">Mbps</div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground">Ping</div>
              <div className="mt-0.5 text-lg font-bold tracking-tight tabular-nums">
                {formatDecimal(speed?.avg_ping_ms, 0)}
              </div>
              <div className="text-[10px] text-muted-foreground">ms</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
