import type { DailyStatsPoint, StoredEventOut, StoredHeartbeatOut } from "@/types/analytics";

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatCompact(value: number): string {
  if (value < 10_000) {
    return formatNumber(value);
  }
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDecimal(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toFixed(digits);
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = (part / total) * 100;
  if (pct > 0 && pct < 0.1) return "<0.1%";
  return `${pct >= 10 ? pct.toFixed(0) : pct.toFixed(1)}%`;
}

export function formatShortDate(isoDay: string): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  if (!y || !m || !d) return isoDay;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(dt);
}

export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const diffSec = Math.round((nowMs - dt.getTime()) / 1000);

  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatShortDate(iso.slice(0, 10));
}

export function truncateUuid(uuid: string): string {
  if (uuid.length <= 13) return uuid;
  return `${uuid.slice(0, 8)}…${uuid.slice(-4)}`;
}

export function getEventSourceIp(event: StoredEventOut): string | null {
  const candidates = [
    event.source_ip,
    event.client_ip,
    event.ip_address,
    event.remote_ip,
    event.ip,
  ];
  for (const val of candidates) {
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]+:[0-9a-fA-F:]+$/;

export function isCompleteIpAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (IPV4_REGEX.test(trimmed)) {
    return trimmed.split(".").every((octet) => Number(octet) <= 255);
  }
  return trimmed.includes(":") && IPV6_REGEX.test(trimmed);
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  ar: "Arabic",
  de: "German",
  fr: "French",
  es: "Spanish",
  tr: "Turkish",
  ru: "Russian",
  zh: "Chinese",
  pt: "Portuguese",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  id: "Indonesian",
  hi: "Hindi",
  ur: "Urdu",
  fa: "Persian",
  ku: "Kurdish",
  he: "Hebrew",
  ja: "Japanese",
  ko: "Korean",
};

export function formatLanguageLabel(code: string): string {
  const normalized = code.toLowerCase();
  const base = normalized.split(/[-_]/)[0];
  const label = LANGUAGE_LABELS[normalized] || LANGUAGE_LABELS[base];
  return label ? `${label} (${code})` : code.toUpperCase();
}

export function formatSnakeLabel(key: string): string {
  return key
    .replace(/[_.-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Pads missing UTC days with zeros so the daily time-series chart shows true gaps.
 */
export function fillDailySeriesGaps(series: DailyStatsPoint[], days: number): DailyStatsPoint[] {
  const byDate = new Map<string, DailyStatsPoint>();
  for (const pt of series) {
    byDate.set(pt.date, pt);
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const result: DailyStatsPoint[] = [];

  for (let offset = days - 1; offset >= 0; offset--) {
    const dt = new Date(todayUtc - offset * 86_400_000);
    const key = dt.toISOString().slice(0, 10);
    const existing = byDate.get(key);
    result.push(
      existing ?? {
        date: key,
        events: 0,
        unique_installs: 0,
        unique_sessions: 0,
      },
    );
  }

  return result;
}

export function exportEventsToCsv(events: StoredEventOut[]): string {
  const headers = [
    "received_at",
    "client_ts",
    "event_name",
    "screen",
    "source_ip",
    "install_id",
    "session_id",
    "event_id",
    "app_version",
    "platform",
    "os_version",
    "language",
    "properties",
  ];

  const escapeCell = (val: unknown): string => {
    const str = typeof val === "string" ? val : JSON.stringify(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = events.map((ev) =>
    [
      ev.received_at,
      ev.client_ts,
      ev.event_name,
      ev.screen,
      getEventSourceIp(ev) ?? "",
      ev.install_id,
      ev.session_id,
      ev.event_id,
      ev.app_version,
      ev.platform,
      ev.os_version,
      ev.language,
      JSON.stringify(ev.properties),
    ]
      .map(escapeCell)
      .join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}

export function exportHeartbeatsToCsv(heartbeats: StoredHeartbeatOut[]): string {
  const headers = [
    "received_at",
    "client_ts",
    "heartbeat_id",
    "install_id",
    "connection_type",
    "source_ip",
    "app_version",
    "platform",
    "os_version",
    "language",
  ];

  const escapeCell = (val: unknown): string => {
    const str = typeof val === "string" ? val : JSON.stringify(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = heartbeats.map((hb) =>
    [
      hb.received_at,
      hb.client_ts,
      hb.heartbeat_id,
      hb.install_id,
      hb.connection_type,
      hb.source_ip ?? "",
      hb.app_version,
      hb.platform,
      hb.os_version,
      hb.language,
    ]
      .map(escapeCell)
      .join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
