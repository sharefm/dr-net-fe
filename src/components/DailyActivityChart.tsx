import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { fillDailySeriesGaps, formatNumber, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DailyStatsPoint } from "@/types/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type ChartView = "users" | "events" | "combined";

interface DailyActivityChartProps {
  series: DailyStatsPoint[];
  days: number;
  isLoading: boolean;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;

  return (
    <div className="rounded-lg border border-border bg-popover/95 p-3 text-xs shadow-lg backdrop-blur-xs">
      <div className="mb-1.5 font-semibold text-foreground">{label} (UTC)</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              {formatNumber(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DailyActivityChart({ series, days, isLoading }: DailyActivityChartProps) {
  const [view, setView] = useState<ChartView>("combined");

  const data = useMemo(() => fillDailySeriesGaps(series, days), [series, days]);
  const hasAnyData = series.length > 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-primary" />
            Daily Activity
          </CardTitle>
          <CardDescription>
            UTC daily active installs (DAU), sessions, and total ingested events over the last{" "}
            {days} days
          </CardDescription>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border/80 bg-muted/60 p-0.5">
          {(
            [
              { id: "combined", label: "Combined" },
              { id: "users", label: "DAU & Sessions" },
              { id: "events", label: "Events" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                view === item.id
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        {isLoading && !hasAnyData ? (
          <Skeleton className="h-72 w-full rounded-lg" />
        ) : !hasAnyData ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 text-center">
            <TrendingUp className="mb-2 h-7 w-7 text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground">No daily activity yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Events received via <code>POST /v1/events</code> will appear here grouped by UTC day.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              {(view === "combined" || view === "events") && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-1)]" />
                  Events
                </span>
              )}
              {(view === "combined" || view === "users") && (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-2)]" />
                    Unique Installs (DAU)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-3)]" />
                    Unique Sessions
                  </span>
                </>
              )}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fillEvents" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="fillInstalls" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="fillSessions" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-3)" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="var(--chart-3)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.6}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />

                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />

                  {view === "combined" && (
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      allowDecimals={false}
                      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                  )}

                  <Tooltip content={<CustomTooltip />} />

                  {(view === "combined" || view === "events") && (
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="events"
                      name="Events"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      fill="url(#fillEvents)"
                      activeDot={{ r: 4 }}
                    />
                  )}

                  {(view === "combined" || view === "users") && (
                    <>
                      <Area
                        yAxisId={view === "combined" ? "right" : "left"}
                        type="monotone"
                        dataKey="unique_installs"
                        name="Unique Installs"
                        stroke="var(--chart-2)"
                        strokeWidth={2}
                        fill="url(#fillInstalls)"
                        activeDot={{ r: 4 }}
                      />
                      <Area
                        yAxisId={view === "combined" ? "right" : "left"}
                        type="monotone"
                        dataKey="unique_sessions"
                        name="Unique Sessions"
                        stroke="var(--chart-3)"
                        strokeWidth={2}
                        fill="url(#fillSessions)"
                        activeDot={{ r: 4 }}
                      />
                    </>
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
