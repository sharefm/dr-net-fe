import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ArrowUpRight, Cpu, Globe, Network, Package, Zap } from "lucide-react";
import { formatLanguageLabel, formatNumber, formatPercent } from "@/lib/format";
import type { CountItem, OverviewStatsResponse } from "@/types/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#94a3b8",
];

interface BreakdownListCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  items: CountItem[];
  barColorClass: string;
  isLoading: boolean;
  onSelectKey?: (key: string) => void;
  formatKey?: (key: string) => string;
}

function BreakdownListCard({
  title,
  description,
  icon,
  items,
  barColorClass,
  isLoading,
  onSelectKey,
  formatKey,
}: BreakdownListCardProps) {
  const total = items.reduce((sum, i) => sum + i.count, 0);
  const max = items[0]?.count ?? 1;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          {icon}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && items.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-7 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted-foreground">
            No data in selected range
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.slice(0, 8).map((item) => {
              const widthPct = Math.max(4, Math.round((item.count / max) * 100));
              const label = formatKey ? formatKey(item.key) : item.key;
              const clickable = Boolean(onSelectKey);

              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!clickable}
                  onClick={() => onSelectKey?.(item.key)}
                  className={
                    clickable
                      ? "group block w-full rounded-md p-1 -mx-1 text-left transition hover:bg-accent/60 cursor-pointer"
                      : "block w-full text-left cursor-default"
                  }
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1 truncate font-mono text-foreground">
                      <span className="truncate">{label}</span>
                      {clickable && (
                        <ArrowUpRight className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-80 text-primary" />
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="font-semibold text-foreground">
                        {formatNumber(item.count)}
                      </span>
                      <span className="w-10 text-right text-muted-foreground">
                        {formatPercent(item.count, total)}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${barColorClass}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface BreakdownGridProps {
  overview?: OverviewStatsResponse;
  isLoading: boolean;
  onSelectEventName: (eventName: string) => void;
  onSelectSourceIp?: (sourceIp: string) => void;
}

export function BreakdownGrid({
  overview,
  isLoading,
  onSelectEventName,
  onSelectSourceIp,
}: BreakdownGridProps) {
  const languages = overview?.languages ?? [];
  const totalLang = languages.reduce((sum, l) => sum + l.count, 0);
  const sourceIps = overview?.source_ips ?? overview?.client_ips ?? [];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Events by Name (clickable to jump to Events Explorer) */}
      <BreakdownListCard
        title="Events by Name"
        description="Click any event to filter the Recent Events Explorer"
        icon={<Zap className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />}
        items={overview?.events_by_name ?? []}
        barColorClass="bg-cyan-500/80"
        isLoading={isLoading}
        onSelectKey={onSelectEventName}
      />

      {/* Languages Donut */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Globe className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            App Languages
          </CardTitle>
          <CardDescription>Distribution by unique installs</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && languages.length === 0 ? (
            <Skeleton className="h-48 w-full" />
          ) : languages.length === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted-foreground">
              No language data in selected range
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={languages.slice(0, 6)}
                      dataKey="count"
                      nameKey="key"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {languages.slice(0, 6).map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as CountItem;
                        return (
                          <div className="rounded-lg border border-border bg-popover px-2.5 py-2 text-xs shadow-lg">
                            <div className="font-semibold">{formatLanguageLabel(row.key)}</div>
                            <div className="mt-0.5 text-muted-foreground tabular-nums">
                              {formatNumber(row.count)} installs ({formatPercent(row.count, totalLang)})
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full flex-1 space-y-2">
                {languages.slice(0, 6).map((item, idx) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate text-foreground">
                        {formatLanguageLabel(item.key)}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        {formatNumber(item.count)}
                      </strong>{" "}
                      ({formatPercent(item.count, totalLang)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* App Versions */}
      <BreakdownListCard
        title="App Versions"
        description="Latest reported Dr. Net version per unique install"
        icon={<Package className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
        items={overview?.app_versions ?? []}
        barColorClass="bg-emerald-500/80"
        isLoading={isLoading}
      />

      {/* Android OS Versions */}
      <BreakdownListCard
        title="Android OS Versions"
        description="OS distribution per unique install"
        icon={<Cpu className="h-4 w-4 text-violet-500 dark:text-violet-400" />}
        items={overview?.os_versions ?? []}
        barColorClass="bg-indigo-500/80"
        isLoading={isLoading}
        formatKey={(key) => (/^\d/.test(key) ? `Android ${key}` : key)}
      />

      {/* Top Source IPs (shown when returned by /v1/stats/overview) */}
      {sourceIps.length > 0 && (
        <BreakdownListCard
          title="Top Source IPs"
          description="Click any IP to inspect its events in the Explorer"
          icon={<Network className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />}
          items={sourceIps}
          barColorClass="bg-sky-500/80"
          isLoading={isLoading}
          onSelectKey={onSelectSourceIp}
        />
      )}
    </div>
  );
}
