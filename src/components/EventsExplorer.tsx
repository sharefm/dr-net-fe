import { useMemo, useState } from "react";
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Download,
  Filter,
  Network,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import {
  exportEventsToCsv,
  formatDateTime,
  formatRelativeTime,
  getEventSourceIp,
  triggerFileDownload,
  truncateUuid,
} from "@/lib/format";
import type { StoredEventOut } from "@/types/analytics";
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
import { EventDetailDrawer } from "@/components/EventDetailDrawer";

interface EventsExplorerProps {
  events: StoredEventOut[];
  isLoading: boolean;
  isFetching: boolean;
  knownEventNames: string[];
  eventNameFilter: string;
  onEventNameFilterChange: (value: string) => void;
  installIdFilter: string;
  onInstallIdFilterChange: (value: string) => void;
  sourceIpFilter: string;
  onSourceIpFilterChange: (value: string) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
}

function getEventBadgeVariant(name: string): BadgeProps["variant"] {
  if (name.includes("error") || name.includes("fail")) return "destructive";
  if (name === "auto_test_completed") return "warning";
  if (name === "speedtest_completed") return "success";
  if (name === "tab_viewed") return "info";
  return "default";
}

function formatPropValue(val: unknown): string {
  if (Array.isArray(val)) return val.join(", ") || "[]";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (val === null || val === undefined) return "null";
  return String(val);
}

export function EventsExplorer({
  events,
  isLoading,
  isFetching,
  knownEventNames,
  eventNameFilter,
  onEventNameFilterChange,
  installIdFilter,
  onInstallIdFilterChange,
  sourceIpFilter,
  onSourceIpFilterChange,
  limit,
  onLimitChange,
}: EventsExplorerProps) {
  const [searchText, setSearchText] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "received_at", desc: true }]);
  const [selectedEvent, setSelectedEvent] = useState<StoredEventOut | null>(null);

  const eventOptions = useMemo(() => {
    const set = new Set<string>(knownEventNames);
    for (const ev of events) {
      set.add(ev.event_name);
    }
    if (eventNameFilter) {
      set.add(eventNameFilter);
    }
    return Array.from(set).sort();
  }, [knownEventNames, events, eventNameFilter]);

  const filteredEvents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const ipQuery = sourceIpFilter.trim().toLowerCase();

    return events.filter((ev) => {
      const sourceIp = getEventSourceIp(ev);
      if (ipQuery && !(sourceIp ?? "").toLowerCase().includes(ipQuery)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        ev.event_name,
        ev.screen,
        ev.app_version,
        ev.os_version,
        ev.language,
        ev.install_id,
        ev.session_id,
        sourceIp ?? "",
        JSON.stringify(ev.properties ?? {}),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [events, searchText, sourceIpFilter]);

  const uniqueSourceIpCount = useMemo(() => {
    const ips = new Set<string>();
    for (const ev of filteredEvents) {
      const ip = getEventSourceIp(ev);
      if (ip) ips.add(ip);
    }
    return ips.size;
  }, [filteredEvents]);

  const columns = useMemo<ColumnDef<StoredEventOut>[]>(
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
        accessorKey: "event_name",
        header: "Event",
        cell: ({ row }) => (
          <div className="space-y-1">
            <Badge
              variant={getEventBadgeVariant(row.original.event_name)}
              className="font-mono text-[11px]"
            >
              {row.original.event_name}
            </Badge>
            <div className="font-mono text-[11px] text-muted-foreground">
              screen: {row.original.screen}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "install_id",
        header: "Install",
        cell: ({ row }) => (
          <button
            type="button"
            title={`Filter by install ${row.original.install_id}`}
            onClick={(e) => {
              e.stopPropagation();
              onInstallIdFilterChange(row.original.install_id);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground transition hover:border-primary/50 hover:text-primary cursor-pointer"
          >
            <Smartphone className="h-3 w-3 text-muted-foreground" />
            {truncateUuid(row.original.install_id)}
          </button>
        ),
      },
      {
        id: "source_ip",
        accessorFn: (row) => getEventSourceIp(row) ?? "",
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
          const ip = getEventSourceIp(row.original);
          if (!ip) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <button
              type="button"
              title={`Filter by source IP ${ip}`}
              onClick={(e) => {
                e.stopPropagation();
                onSourceIpFilterChange(ip);
              }}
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
        id: "properties",
        header: "Properties",
        cell: ({ row }) => {
          const entries = Object.entries(row.original.properties ?? {});
          if (entries.length === 0) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="flex max-w-md flex-wrap gap-1">
              {entries.slice(0, 3).map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex max-w-[180px] items-center gap-1 truncate rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                >
                  <span className="text-muted-foreground">{k}=</span>
                  <span className="truncate">{formatPropValue(v)}</span>
                </span>
              ))}
              {entries.length > 3 && (
                <span className="rounded bg-muted/60 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                  +{entries.length - 3} more
                </span>
              )}
            </div>
          );
        },
      },
    ],
    [onInstallIdFilterChange, onSourceIpFilterChange],
  );

  const table = useReactTable({
    data: filteredEvents,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const hasActiveFilters = Boolean(
    eventNameFilter || installIdFilter || sourceIpFilter || searchText,
  );

  function handleExportCsv() {
    const csv = exportEventsToCsv(filteredEvents);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerFileDownload(`drnet-events-${stamp}.csv`, csv, "text/csv;charset=utf-8;");
  }

  function handleExportJson() {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerFileDownload(
      `drnet-events-${stamp}.json`,
      JSON.stringify(filteredEvents, null, 2),
      "application/json",
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Filter className="h-4 w-4 text-primary" />
              Recent Events Explorer
            </CardTitle>
            <CardDescription>
              Inspect raw anonymized events from <code>GET /v1/stats/events</code>. Click any row
              to inspect full JSON properties.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={filteredEvents.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportJson}
              disabled={filteredEvents.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Filter controls */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            {/* Event Name (server-side) */}
            <div className="lg:col-span-2">
              <Select
                value={eventNameFilter || "__all__"}
                onValueChange={(v) => onEventNameFilterChange(v === "__all__" ? "" : v)}
              >
                <SelectTrigger aria-label="Filter by event name" className="font-mono text-xs">
                  <SelectValue placeholder="All event names" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All event names</SelectItem>
                  {eventOptions.map((name) => (
                    <SelectItem key={name} value={name} className="font-mono text-xs">
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Install ID (server-side) */}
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

            {/* Source IP filter */}
            <div className="relative lg:col-span-2">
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

            {/* Quick Search (client-side) */}
            <div className="relative lg:col-span-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search properties, screen, IP…"
                className="pl-8 text-xs"
              />
            </div>

            {/* Limit (server-side) */}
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums">
                Showing <strong className="text-foreground">{filteredEvents.length}</strong> of{" "}
                <strong className="text-foreground">{events.length}</strong> fetched events
                {uniqueSourceIpCount > 0 && (
                  <>
                    {" "}
                    · <strong className="text-foreground">{uniqueSourceIpCount}</strong> unique{" "}
                    {uniqueSourceIpCount === 1 ? "IP" : "IPs"}
                  </>
                )}
                {isFetching && " · updating…"}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    onEventNameFilterChange("");
                    onInstallIdFilterChange("");
                    onSourceIpFilterChange("");
                    setSearchText("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-primary hover:underline cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Reset filters
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          {isLoading && events.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 text-center">
              <p className="text-sm font-medium text-foreground">No matching events</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try clearing filters or increasing the fetch limit.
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
                      key={row.original.event_id}
                      onClick={() => setSelectedEvent(row.original)}
                      className="cursor-pointer transition-colors hover:bg-accent/50"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-3.5 py-2.5 align-top">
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

      <EventDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onFilterInstallId={(id) => onInstallIdFilterChange(id)}
        onFilterEventName={(name) => onEventNameFilterChange(name)}
        onFilterSourceIp={(ip) => onSourceIpFilterChange(ip)}
      />
    </>
  );
}
