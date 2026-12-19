export interface HealthResponse {
  status: "ok" | "degraded" | string;
  database: "ok" | "error" | string;
  version: string;
}

export interface CountItem {
  key: string;
  count: number;
}

export interface SpeedtestSummary {
  completed_count: number;
  avg_download_mbps: number | null;
  avg_upload_mbps: number | null;
  avg_ping_ms: number | null;
}

export interface OverviewStatsResponse {
  days: number;
  total_events: number;
  unique_installs: number;
  unique_sessions: number;
  events_by_name: CountItem[];
  tabs_viewed: CountItem[];
  languages: CountItem[];
  app_versions: CountItem[];
  os_versions: CountItem[];
  auto_test_issues: CountItem[];
  source_ips?: CountItem[];
  client_ips?: CountItem[];
  speedtest: SpeedtestSummary;
}

export interface DailyStatsPoint {
  date: string; // YYYY-MM-DD (UTC)
  events: number;
  unique_installs: number;
  unique_sessions: number;
}

export interface DailyStatsResponse {
  days: number;
  series: DailyStatsPoint[];
}

export interface StoredEventOut {
  event_id: string;
  install_id: string;
  session_id: string;
  event_name: string;
  screen: string;
  app_version: string;
  platform: string;
  os_version: string;
  language: string;
  source_ip?: string | null;
  client_ip?: string | null;
  ip_address?: string | null;
  remote_ip?: string | null;
  ip?: string | null;
  properties: Record<string, unknown>;
  client_ts: string;
  received_at: string;
}

export type DaysRange = 7 | 14 | 30 | 90 | 365;

export interface EventsQueryParams {
  limit?: number;
  event_name?: string;
  install_id?: string;
  source_ip?: string;
}

export interface StoredHeartbeatOut {
  heartbeat_id: string;
  install_id: string;
  app_version: string;
  platform: string;
  os_version: string;
  language: string;
  connection_type: string;
  source_ip?: string | null;
  client_ts: string;
  received_at: string;
}

export interface HeartbeatSummaryResponse {
  days: number;
  total_heartbeats: number;
  unique_installs: number;
  active_last_24h: number;
  connection_types: CountItem[];
  app_versions: CountItem[];
  os_versions: CountItem[];
  languages: CountItem[];
}

export interface HeartbeatsQueryParams {
  limit?: number;
  install_id?: string;
  source_ip?: string;
}
