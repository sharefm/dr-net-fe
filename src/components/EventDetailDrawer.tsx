import { useState } from "react";
import { Check, Clock, Copy, Filter, Network, Smartphone, Terminal } from "lucide-react";
import { formatDateTime, formatLanguageLabel, getEventSourceIp } from "@/lib/format";
import type { StoredEventOut } from "@/types/analytics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle, SheetContent } from "@/components/ui/dialog";

interface EventDetailDrawerProps {
  event: StoredEventOut | null;
  onClose: () => void;
  onFilterInstallId: (installId: string) => void;
  onFilterEventName: (eventName: string) => void;
  onFilterSourceIp: (sourceIp: string) => void;
}

function formatDeliveryDelay(clientTs: string, receivedAt: string): string {
  const c = new Date(clientTs).getTime();
  const r = new Date(receivedAt).getTime();
  if (Number.isNaN(c) || Number.isNaN(r)) return "—";
  const diffMs = r - c;
  const absSec = Math.abs(diffMs) / 1000;
  const sign = diffMs < 0 ? "-" : "+";
  if (absSec < 60) return `${sign}${absSec.toFixed(1)}s`;
  if (absSec < 3600) return `${sign}${(absSec / 60).toFixed(1)}m`;
  return `${sign}${(absSec / 3600).toFixed(1)}h`;
}

export function EventDetailDrawer({
  event,
  onClose,
  onFilterInstallId,
  onFilterEventName,
  onFilterSourceIp,
}: EventDetailDrawerProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const sourceIp = event ? getEventSourceIp(event) : null;

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <Dialog open={Boolean(event)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto">
        {event && (
          <div className="flex h-full flex-col gap-5">
            <div className="pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="font-mono text-base">{event.event_name}</DialogTitle>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {event.screen}
                </Badge>
              </div>
              <DialogDescription className="mt-1.5 flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" />
                Received {formatDateTime(event.received_at)} · Delivery delta{" "}
                <span className="font-mono text-foreground">
                  {formatDeliveryDelay(event.client_ts, event.received_at)}
                </span>
              </DialogDescription>
            </div>

            {/* Quick actions */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onFilterInstallId(event.install_id);
                  onClose();
                }}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Filter this Install
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onFilterEventName(event.event_name);
                  onClose();
                }}
              >
                <Filter className="h-3.5 w-3.5" />
                Filter this Event
              </Button>
              {sourceIp && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onFilterSourceIp(sourceIp);
                    onClose();
                  }}
                >
                  <Network className="h-3.5 w-3.5" />
                  Filter this IP
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyText("full", JSON.stringify(event, null, 2))}
              >
                {copiedField === "full" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedField === "full" ? "Copied JSON" : "Copy Raw Event"}
              </Button>
            </div>

            {/* Metadata grid */}
            <div className="rounded-lg border border-border bg-muted/25 p-3.5">
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Envelope Metadata
              </h4>
              <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                {[
                  { label: "Event ID", value: event.event_id, mono: true, copy: true },
                  { label: "Install ID", value: event.install_id, mono: true, copy: true },
                  { label: "Session ID", value: event.session_id, mono: true, copy: true },
                  {
                    label: "Source IP",
                    value: sourceIp ?? "—",
                    mono: true,
                    copy: Boolean(sourceIp),
                  },
                  { label: "Screen", value: event.screen, mono: true },
                  { label: "App Version", value: event.app_version, mono: true },
                  {
                    label: "Platform / OS",
                    value: `${event.platform} · Android ${event.os_version}`,
                  },
                  { label: "Language", value: formatLanguageLabel(event.language) },
                  { label: "Client Timestamp", value: formatDateTime(event.client_ts), mono: true },
                  { label: "Received At", value: formatDateTime(event.received_at), mono: true },
                ].map((row) => (
                  <div key={row.label} className="space-y-0.5">
                    <dt className="text-[11px] text-muted-foreground">{row.label}</dt>
                    <dd className="flex items-center gap-1.5 break-all text-foreground">
                      <span className={row.mono ? "font-mono text-[11px]" : "text-xs"}>
                        {row.value}
                      </span>
                      {row.copy && (
                        <button
                          type="button"
                          onClick={() => copyText(row.label, row.value)}
                          className="shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
                          title={`Copy ${row.label}`}
                        >
                          {copiedField === row.label ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Properties JSON */}
            <div className="flex flex-1 flex-col rounded-lg border border-border bg-muted/25">
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Terminal className="h-3.5 w-3.5" />
                  Properties ({Object.keys(event.properties ?? {}).length} keys)
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => copyText("props", JSON.stringify(event.properties ?? {}, null, 2))}
                >
                  {copiedField === "props" ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedField === "props" ? "Copied" : "Copy"}
                </Button>
              </div>
              <pre className="flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-foreground">
                {JSON.stringify(event.properties ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
