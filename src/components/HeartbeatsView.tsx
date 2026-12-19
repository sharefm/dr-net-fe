import { useMemo, useState } from "react";
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  AlertCircle,
  ArrowUpDown,
  Cable,
  Cpu,
  Download,
  Globe,
  HeartPulse,
  Network,
  Package,
  Radio,
  Search,
  Shield,
  Signal,
  Smartphone,
  Wifi,
  X,
} from "lucide-react";
import {
  exportHeartbeatsToCsv,
  formatCompact,
  formatDateTime,
  formatDecimal,
  formatLanguageLabel,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  triggerFileDownload,
  truncateUuid,
} from "@/lib/format";
import type {
  CountItem,
  HeartbeatSummaryResponse,
  StoredHeartbeatOut,
} from "@/types/analytics";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#94a3b8",
];

const CONNECTION_LABELS: Record<string, string> = {
  wifi: "Wi-Fi",
  cellular: "Cellular",
  vpn: "VPN",
  ethernet: "Ethernet",
  other: "Other",
  unknown: "Unknown",
};

function formatConnectionLabel(type: string): string {
  return CONNECTION_LABELS[type.toLowerCase()] ?? type;
}

function getConnectionBadgeVariant(type: string): BadgeProps["variant"] {
  switch (type.toLowerCase()) {
    case "wifi":
      return "info";
    case "cellular":
      return "success";
    case "vpn":
      return "warning";
    case "ethernet":
      return "default";
    default:
      return "secondary";
  }
}

function ConnectionIcon({ type }: { type: string }) {
  switch (type.toLowerCase()) {
    case "wifi":
      return <Wifi className="h-3 w-3" />;
    case "cellular":
      return <Signal className="h-3 w-3" />;
    case "vpn":
      return <Shield className="h-3 w-3" />;
    case "ethernet":
      return <Cable className="h-3 w-3" />;
    default:
      return <Radio className="h-3 w-3" />;
  }
}

interface HeartbeatsViewProps {
  summary?: HeartbeatSummaryResponse;
  heartbeats: StoredHeartbeatOut[];
  days: number;
  isSummaryLoading: boolean;
  isListLoading: boolean;
  isFetching: boolean;
  unsupportedBackend?: boolean;
  installIdFilter: string;
  onInstallIdFilterChange: (value: string) => void;
  sourceIpFilter: string;
  onSourceIpFilterChange: (value: string) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
}

function CompactBreakdownCard({
  title,
  description,
  icon,
  items,
  barColorClass,
  isLoading,
  formatKey,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  items: CountItem[];
  barColorClass: string;
  isLoading: boolean;
  formatKey?: (key: string) => string;
}) {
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
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-7 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted-foreground">
            No heartbeat data in selected range
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.slice(0, 6).map((item) => {
              const widthPct = Math.max(4, Math.round((item.count / max) * 100));
              const label = formatKey ? formatKey(item.key) : item.key;
              return (
                <div key={item.key} className="block w-full text-left">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-mono text-foreground">{label}</span>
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
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function HeartbeatsView({
  summary,
  heartbeats,
  days,
  isSummaryLoading,
  isListLoading,
  isFetching,
  unsupportedBackend = false,
  installIdFilter,
  onInstallIdFilterChange,
  sourceIpFilter,
  onSourceIpFilterChange,
  limit,
  onLimitChange,
}: HeartbeatsViewProps) {
  const [connectionFilter, setConnectionFilter] = useState("");
  const [searchText, setSearchText] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "received_at", desc: true }]);

  const connectionTypes = summary?.connection_types ?? [];
  const totalConnCount = connectionTypes.reduce((sum, c) => sum + c.count, 0);
  const topConnection = connectionTypes[0];

  const totalHeartbeats = summary?.total_heartbeats ?? 0;
  const uniqueInstalls = summary?.unique_installs ?? 0;
  const active24h = summary?.active_last_24h ?? 0;
  const beatsPerInstall = uniqueInstalls > 0 ? totalHeartbeats / uniqueInstalls : 0;

  const filteredHeartbeats = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const ipQuery = sourceIpFilter.trim().toLowerCase();
    const connQuery = connectionFilter.trim().toLowerCase();

    return heartbeats.filter((hb) => {
      if (connQuery && hb.connection_type.toLowerCase() !== connQuery) {
        return false;
      }
      if (ipQuery && !(hb.source_ip ?? "").toLowerCase().includes(ipQuery)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        hb.heartbeat_id,
        hb.install_id,
        hb.connection_type,
        hb.app_version,
        hb.os_version,
        hb.language,
        hb.source_ip ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [heartbeats, connectionFilter, searchText, sourceIpFilter]);

  const uniqueIpCount = useMemo(() => {
    const ips = new Set<string>();
    for (const hb of filteredHeartbeats) {
      if (hb.source_ip) ips.add(hb.source_ip);
    }
    return ips.size;
  }, [filteredHeartbeats]);

  const columns = useMemo<ColumnDef<StoredHeartbeatOut>[]>(
    () => [
      {
        accessorKey: "received_at",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="flex items-center gap-1 hover:text-foreground cursor-pointer"
          >
            Received
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <div className="text-xs font-medium text-foreground tabular-nums">
              {formatRelativeTime(row.original.received_at)}
            </div>
            <div className="text-[11px] text-muted-foreground tabular-nums">
              {formatDateTime(row.original.received_at)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "connection_type",
        header: "Network",
        cell: ({ row }) => (
          <Badge
            variant={getConnectionBadgeVariant(row.original.connection_type)}
            className="inline-flex items-center gap-1 text-[11px]"
          >
            <ConnectionIcon type={row.original.connection_type} />
            {formatConnectionLabel(row.original.connection_type)}
          </Badge>
        ),
      },
      {
        accessorKey: "install_id",
        header: "Install",
        cell: ({ row }) => (
          <button
            type="button"
            title={`Filter by install ${row.original.install_id}`}
            onClick={() => onInstallIdFilterChange(row.original.install_id)}
            className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground transition hover:border-primary/50 hover:text-primary cursor-pointer"
          >
            <Smartphone className="h-3 w-3 text-muted-foreground" />
            {truncateUuid(row.original.install_id)}
          </button>
        ),
      },
      {
        accessorKey: "source_ip",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="flex items-center gap-1 hover:text-foreground cursor-pointer"
          >
            Source IP
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const ip = row.original.source_ip;
          if (!ip) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <button
              type="button"
              title={`Filter by source IP ${ip}`}
              onClick={() => onSourceIpFilterChange(ip)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border/70 bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground transition hover:border-primary/50 hover:text-primary cursor-pointer"
            >
              <Network className="h-3 w-3 text-cyan-500 dark:text-cyan-400" />
              {ip}
            </button>
          );
        },
      },
      {
        id: "client",
        header: "Client",
        cell: ({ row }) => (
          <div className="whitespace-nowrap text-xs">
            <div className="font-mono text-foreground">{row.original.app_version}</div>
            <div className="text-[11px] text-muted-foreground">
              Android {row.original.os_version} · {row.original.language.toUpperCase()}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "client_ts",
        header: "Client Time",
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
            {formatDateTime(row.original.client_ts)}
          </span>
        ),
      },
    ],
    [onInstallIdFilterChange, onSourceIpFilterChange],
  );

  const table = useReactTable({
    data: filteredHeartbeats,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const hasActiveFilters = Boolean(
    installIdFilter || sourceIpFilter || connectionFilter || searchText,
  );

  function handleExportCsv() {
    const csv = exportHeartbeatsToCsv(filteredHeartbeats);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerFileDownload(`drnet-heartbeats-${stamp}.csv`, csv, "text/csv;charset=utf-8;");
  }

  function handleExportJson() {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerFileDownload(
      `drnet-heartbeats-${stamp}.json`,
      JSON.stringify(filteredHeartbeats, null, 2),
      "application/json",
    );
  }

  if (unsupportedBackend) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
          <AlertCircle className="h-7 w-7 text-amber-500" />
          <div className="text-sm font-semibold">Heartbeat endpoints not available on backend</div>
          <p className="max-w-md text-xs text-muted-foreground">
            Deploy the latest <code>dr-net-be</code> build with <code>POST /v1/heartbeat</code>,{" "}
            <code>GET /v1/stats/heartbeats</code>, and{" "}
            <code>GET /v1/stats/heartbeats/summary</code> to enable background device healthcheck
            monitoring.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top 4 Heartbeat KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Active Installs (24h)
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500 dark:text-rose-400">
                <HeartPulse className="h-4 w-4" />
              </div>
            </div>
            {isSummaryLoading && !summary ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                {formatNumber(active24h)}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              Checked in via background heartbeat
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Unique Installs ({days}d)
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500 dark:text-indigo-400">
                <Smartphone className="h-4 w-4" />
              </div>
            </div>
            {isSummaryLoading && !summary ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                {formatNumber(uniqueInstalls)}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {uniqueInstalls > 0
                ? `${formatPercent(active24h, uniqueInstalls)} active in last 24h`
                : `Last ${days} days`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Heartbeats</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-500 dark:text-cyan-400">
                <Radio className="h-4 w-4" />
              </div>
            </div>
            {isSummaryLoading && !summary ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                {formatCompact(totalHeartbeats)}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {formatDecimal(beatsPerInstall, 1)} avg beats / install
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Primary Transport</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500 dark:text-emerald-400">
                <Wifi className="h-4 w-4" />
              </div>
            </div>
            {isSummaryLoading && !summary ? (
              <Skeleton className="mt-3 h-8 w-24" />
            ) : (
              <div className="mt-2 text-3xl font-bold tracking-tight">
                {topConnection ? formatConnectionLabel(topConnection.key) : "—"}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {topConnection
                ? `${formatPercent(topConnection.count, totalConnCount)} of ${formatCompact(totalConnCount)} beats`
                : "No transport breakdown yet"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Breakdown Row: Connection Types Donut + App Versions + OS Versions + Languages */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Connection Types Donut */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Wifi className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
              Network Transport Mix
            </CardTitle>
            <CardDescription>Coarse connection type reported by hourly heartbeats</CardDescription>
          </CardHeader>
          <CardContent>
            {isSummaryLoading && connectionTypes.length === 0 ? (
              <Skeleton className="h-44 w-full" />
            ) : connectionTypes.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted-foreground">
                No heartbeat data in selected range
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="h-40 w-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={connectionTypes}
                        dataKey="count"
                        nameKey="key"
                        innerRadius={40}
                        outerRadius={66}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {connectionTypes.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0].payload as CountItem;
                          return (
                            <div className="rounded-lg border border-border bg-popover px-2.5 py-2 text-xs shadow-lg">
                              <div className="font-semibold">{formatConnectionLabel(row.key)}</div>
                              <div className="mt-0.5 text-muted-foreground tabular-nums">
                                {formatNumber(row.count)} beats (
                                {formatPercent(row.count, totalConnCount)})
                              </div>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="w-full flex-1 space-y-2">
                  {connectionTypes.map((item, idx) => (
                    <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span className="truncate text-foreground">
                          {formatConnectionLabel(item.key)}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        <strong className="font-semibold text-foreground">
                          {formatNumber(item.count)}
                        </strong>{" "}
                        ({formatPercent(item.count, totalConnCount)})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <CompactBreakdownCard
          title="Heartbeat App Versions"
          description="Dr. Net versions sending periodic heartbeats"
          icon={<Package className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
          items={summary?.app_versions ?? []}
          barColorClass="bg-emerald-500/80"
          isLoading={isSummaryLoading}
        />

        <CompactBreakdownCard
          title="Android OS Versions"
          description="OS distribution of active heartbeat installs"
          icon={<Cpu className="h-4 w-4 text-violet-500 dark:text-violet-400" />}
          items={summary?.os_versions ?? []}
          barColorClass="bg-indigo-500/80"
          isLoading={isSummaryLoading}
          formatKey={(key) => (/^\d/.test(key) ? `Android ${key}` : key)}
        />

        <CompactBreakdownCard
          title="Languages"
          description="App language per active heartbeat install"
          icon={<Globe className="h-4 w-4 text-amber-500 dark:text-amber-400" />}
          items={summary?.languages ?? []}
          barColorClass="bg-amber-500/80"
          isLoading={isSummaryLoading}
          formatKey={formatLanguageLabel}
        />
      </div>

      {/* Recent Heartbeats Explorer Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <HeartPulse className="h-4 w-4 text-rose-500 dark:text-rose-400" />
              Recent Background Heartbeats
            </CardTitle>
            <CardDescription>
              Live periodic device check-ins from <code>GET /v1/stats/heartbeats</code> (retained
              for 30 days).
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={filteredHeartbeats.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportJson}
              disabled={filteredHeartbeats.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Filter controls */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            {/* Connection Type */}
            <div className="lg:col-span-2">
              <Select
                value={connectionFilter || "__all__"}
                onValueChange={(v) => setConnectionFilter(v === "__all__" ? "" : v)}
              >
                <SelectTrigger aria-label="Filter by connection type" className="text-xs">
                  <SelectValue placeholder="All networks" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All networks</SelectItem>
                  <SelectItem value="wifi">Wi-Fi</SelectItem>
                  <SelectItem value="cellular">Cellular</SelectItem>
                  <SelectItem value="vpn">VPN</SelectItem>
                  <SelectItem value="ethernet">Ethernet</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="unknown">Unknown</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Install ID */}
            <div className="relative lg:col-span-3">
              <Smartphone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={installIdFilter}
                onChange={(e) => onInstallIdFilterChange(e.target.value)}
                placeholder="Filter by install_id UUID…"
                className="pl-8 pr-8 font-mono text-xs"
              />
              {installIdFilter && (
                <button
                  type="button"
                  onClick={() => onInstallIdFilterChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear install ID filter"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Source IP */}
            <div className="relative lg:col-span-3">
              <Network className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={sourceIpFilter}
                onChange={(e) => onSourceIpFilterChange(e.target.value)}
                placeholder="Filter by source IP…"
                className="pl-8 pr-8 font-mono text-xs"
              />
              {sourceIpFilter && (
                <button
                  type="button"
                  onClick={() => onSourceIpFilterChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear source IP filter"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Quick Search */}
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search version, OS…"
                className="pl-8 text-xs"
              />
            </div>

            {/* Limit */}
            <div className="lg:col-span-2">
              <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
                <SelectTrigger aria-label="Result limit" className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="50">Limit: 50</SelectItem>
                  <SelectItem value="100">Limit: 100</SelectItem>
                  <SelectItem value="200">Limit: 200</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filter summary */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Showing <strong className="text-foreground">{filteredHeartbeats.length}</strong> of{" "}
              <strong className="text-foreground">{heartbeats.length}</strong> fetched heartbeats
              {uniqueIpCount > 0 && (
                <>
                  {" "}
                  · <strong className="text-foreground">{uniqueIpCount}</strong> unique{" "}
                  {uniqueIpCount === 1 ? "IP" : "IPs"}
                </>
              )}
              {isFetching && " · updating…"}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onInstallIdFilterChange("");
                  onSourceIpFilterChange("");
                  setConnectionFilter("");
                  setSearchText("");
                }}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-primary hover:underline cursor-pointer"
              >
                <X className="h-3 w-3" />
                Reset filters
              </button>
            )}
          </div>

          {/* Table */}
          {isListLoading && heartbeats.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredHeartbeats.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 text-center">
              <p className="text-sm font-medium text-foreground">No matching heartbeats</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Devices running Dr. Net v1.0.19+ check in roughly once per hour when connected.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border/80">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border/80 bg-muted/50 text-xs font-medium text-muted-foreground">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <th key={header.id} className="px-3.5 py-2.5 font-medium">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border/60">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.original.heartbeat_id}
                      className="transition-colors hover:bg-accent/50"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-3.5 py-2.5 align-middle">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
