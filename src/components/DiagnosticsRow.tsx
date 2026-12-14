import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Compass, ShieldAlert, ShieldCheck } from "lucide-react";
import { formatNumber, formatPercent, formatSnakeLabel } from "@/lib/format";
import type { CountItem } from "@/types/analytics";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface DiagnosticsRowProps {
  autoTestIssues: CountItem[];
  tabsViewed: CountItem[];
  isLoading: boolean;
  onFilterEvent?: (eventName: string) => void;
}

const TAB_BAR_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function DiagnosticsRow({
  autoTestIssues,
  tabsViewed,
  isLoading,
  onFilterEvent,
}: DiagnosticsRowProps) {
  const totalIssueEntries = autoTestIssues.reduce((sum, item) => sum + item.count, 0);
  const healthyCount = autoTestIssues.find((i) => i.key === "healthy")?.count ?? 0;
  const maxIssue = autoTestIssues[0]?.count ?? 1;

  const tabsChartData = tabsViewed.slice(0, 10).map((item) => ({
    key: item.key,
    label: formatSnakeLabel(item.key),
    count: item.count,
  }));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Auto Test Issue Trends */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              Auto Test Outcomes &amp; Issues
            </CardTitle>
            <CardDescription>
              Issue codes reported by <code>auto_test_completed</code>
            </CardDescription>
          </div>
          {totalIssueEntries > 0 && (
            <Badge
              variant="success"
              className="shrink-0 gap-1 cursor-pointer"
              onClick={() => onFilterEvent?.("auto_test_completed")}
              title="Inspect auto_test_completed events"
            >
              <ShieldCheck className="h-3 w-3" />
              {formatPercent(healthyCount, totalIssueEntries)} healthy
            </Badge>
          )}
        </CardHeader>

        <CardContent>
          {isLoading && autoTestIssues.length === 0 ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : autoTestIssues.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 text-center">
              <p className="text-sm font-medium">No Auto Test results in this range</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Waiting for <code>auto_test_completed</code> events.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {autoTestIssues.slice(0, 10).map((item) => {
                const isHealthy = item.key === "healthy";
                const barWidth = Math.max(4, Math.round((item.count / maxIssue) * 100));
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={
                            isHealthy
                              ? "h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                              : "h-2 w-2 shrink-0 rounded-full bg-amber-500"
                          }
                        />
                        <span className="truncate font-medium text-foreground">
                          {formatSnakeLabel(item.key)}
                        </span>
                        <code className="hidden text-[11px] text-muted-foreground sm:inline">
                          {item.key}
                        </code>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="font-semibold text-foreground">
                          {formatNumber(item.count)}
                        </span>
                        <span className="w-10 text-right text-muted-foreground">
                          {formatPercent(item.count, totalIssueEntries)}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={
                          isHealthy
                            ? "h-full rounded-full bg-emerald-500/85 transition-all"
                            : "h-full rounded-full bg-amber-500/85 transition-all"
                        }
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs Viewed */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Compass className="h-4 w-4 text-primary" />
              Tabs Viewed
            </CardTitle>
            <CardDescription>
              Screen navigation from <code>tab_viewed</code> events
            </CardDescription>
          </div>
          {tabsViewed.length > 0 && onFilterEvent && (
            <Badge
              variant="secondary"
              className="shrink-0 cursor-pointer hover:bg-accent"
              onClick={() => onFilterEvent("tab_viewed")}
            >
              Inspect events
            </Badge>
          )}
        </CardHeader>

        <CardContent>
          {isLoading && tabsChartData.length === 0 ? (
            <Skeleton className="h-56 w-full" />
          ) : tabsChartData.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 text-center">
              <p className="text-sm font-medium">No tab views recorded</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Waiting for <code>tab_viewed</code> events.
              </p>
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={tabsChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="var(--border)"
                    strokeOpacity={0.6}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={96}
                    tick={{ fill: "var(--foreground)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--accent)", opacity: 0.45 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as { key: string; label: string; count: number };
                      return (
                        <div className="rounded-lg border border-border bg-popover p-2.5 text-xs shadow-lg">
                          <div className="font-semibold">{row.label}</div>
                          <div className="text-[11px] text-muted-foreground">{row.key}</div>
                          <div className="mt-1 font-semibold text-primary tabular-nums">
                            {formatNumber(row.count)} views
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {tabsChartData.map((_, idx) => (
                      <Cell key={idx} fill={TAB_BAR_COLORS[idx % TAB_BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
