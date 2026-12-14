import {
  Activity,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Timer,
} from "lucide-react";
import type { ThemeMode } from "@/lib/auth-store";
import { formatRelativeTime } from "@/lib/format";
import type { DaysRange, HealthResponse } from "@/types/analytics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const DAY_RANGES: DaysRange[] = [7, 14, 30, 90, 365];

interface DashboardHeaderProps {
  days: DaysRange;
  onDaysChange: (days: DaysRange) => void;
  refreshMs: number | false;
  onRefreshMsChange: (ms: number | false) => void;
  isFetching: boolean;
  lastUpdatedAt: number | null;
  onManualRefresh: () => void;
  health?: HealthResponse;
  healthError: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLock: () => void;
}

export function DashboardHeader({
  days,
  onDaysChange,
  refreshMs,
  onRefreshMsChange,
  isFetching,
  lastUpdatedAt,
  onManualRefresh,
  health,
  healthError,
  theme,
  onToggleTheme,
  onLock,
}: DashboardHeaderProps) {
  const isHealthy = health?.status === "ok" && health?.database === "ok" && !healthError;

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Brand & Health */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight">Dr. Net Analytics</h1>
              <Badge
                variant={isHealthy ? "success" : healthError ? "destructive" : "secondary"}
                className="hidden gap-1.5 text-[11px] sm:inline-flex"
                title={
                  health
                    ? `API: ${health.status} | DB: ${health.database} | Version: ${health.version}`
                    : "Backend health status"
                }
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    isHealthy
                      ? "bg-emerald-400"
                      : healthError
                        ? "bg-rose-400"
                        : "bg-muted-foreground",
                  )}
                />
                {health ? `v${health.version} · ${health.database}` : healthError ? "API Error" : "…"}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {lastUpdatedAt
                ? `Updated ${formatRelativeTime(new Date(lastUpdatedAt).toISOString())}`
                : "Android telemetry & diagnostics"}
            </p>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Selector */}
          <div
            className="inline-flex items-center rounded-lg border border-border/80 bg-muted/60 p-0.5"
            role="group"
            aria-label="Date range"
          >
            {DAY_RANGES.map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => onDaysChange(range)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  days === range
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {range}d
              </button>
            ))}
          </div>

          {/* Auto Refresh Interval */}
          <Select
            value={refreshMs === false ? "off" : String(refreshMs)}
            onValueChange={(v) => onRefreshMsChange(v === "off" ? false : Number(v))}
          >
            <SelectTrigger className="h-8 w-[108px] text-xs" aria-label="Auto refresh interval">
              <Timer className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="off">Auto: Off</SelectItem>
              <SelectItem value="30000">Every 30s</SelectItem>
              <SelectItem value="60000">Every 60s</SelectItem>
            </SelectContent>
          </Select>

          {/* Manual Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={onManualRefresh}
            disabled={isFetching}
            title="Refresh data"
            className="h-8 px-2.5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            <span className="hidden md:inline">Refresh</span>
          </Button>

          {/* Theme Toggle */}
          <Button
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="h-8 w-8"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </Button>

          {/* Lock / Sign Out */}
          <Button
            variant="outline"
            size="sm"
            onClick={onLock}
            title="Lock dashboard & clear stored key"
            className="h-8 px-2.5 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lock</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
