import type {
  DailyStatsResponse,
  EventsQueryParams,
  HealthResponse,
  HeartbeatsQueryParams,
  HeartbeatSummaryResponse,
  OverviewStatsResponse,
  StoredEventOut,
  StoredHeartbeatOut,
} from "@/types/analytics";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiCredentials {
  adminKey: string;
  baseUrl?: string;
}

export function normalizeBaseUrl(raw?: string): string {
  const value = (raw ?? import.meta.env.VITE_API_BASE_URL ?? "").trim();
  return value.replace(/\/+$/, "");
}

async function requestJson<T>(
  path: string,
  options: {
    baseUrl?: string;
    adminKey?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const base = normalizeBaseUrl(options.baseUrl);
  const url = `${base}${path}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.adminKey) {
    headers["X-Admin-Key"] = options.adminKey;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers,
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      0,
      `Could not reach ${base || window.location.origin}. Verify the API server is running and CORS allows this origin.`,
    );
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string" && body.detail.trim()) {
        detail = body.detail;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export function fetchHealth(baseUrl?: string, signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health", { baseUrl, signal });
}

export function fetchOverviewStats(
  creds: ApiCredentials,
  days: number,
  signal?: AbortSignal,
): Promise<OverviewStatsResponse> {
  return requestJson<OverviewStatsResponse>(`/v1/stats/overview?days=${encodeURIComponent(days)}`, {
    baseUrl: creds.baseUrl,
    adminKey: creds.adminKey,
    signal,
  });
}

export function fetchDailyStats(
  creds: ApiCredentials,
  days: number,
  signal?: AbortSignal,
): Promise<DailyStatsResponse> {
  return requestJson<DailyStatsResponse>(`/v1/stats/daily?days=${encodeURIComponent(days)}`, {
    baseUrl: creds.baseUrl,
    adminKey: creds.adminKey,
    signal,
  });
}

export function fetchRecentEvents(
  creds: ApiCredentials,
  params: EventsQueryParams = {},
  signal?: AbortSignal,
): Promise<StoredEventOut[]> {
  const qs = new URLSearchParams();
  if (params.limit) {
    qs.set("limit", String(params.limit));
  }
  if (params.event_name?.trim()) {
    qs.set("event_name", params.event_name.trim());
  }
  if (params.install_id?.trim()) {
    qs.set("install_id", params.install_id.trim());
  }
  if (params.source_ip?.trim()) {
    qs.set("source_ip", params.source_ip.trim());
  }
  const query = qs.toString();
  const path = query ? `/v1/stats/events?${query}` : "/v1/stats/events";

  return requestJson<StoredEventOut[]>(path, {
    baseUrl: creds.baseUrl,
    adminKey: creds.adminKey,
    signal,
  });
}

export function fetchHeartbeatSummary(
  creds: ApiCredentials,
  days: number,
  signal?: AbortSignal,
): Promise<HeartbeatSummaryResponse> {
  return requestJson<HeartbeatSummaryResponse>(
    `/v1/stats/heartbeats/summary?days=${encodeURIComponent(days)}`,
    {
      baseUrl: creds.baseUrl,
      adminKey: creds.adminKey,
      signal,
    },
  );
}

export function fetchRecentHeartbeats(
  creds: ApiCredentials,
  params: HeartbeatsQueryParams = {},
  signal?: AbortSignal,
): Promise<StoredHeartbeatOut[]> {
  const qs = new URLSearchParams();
  if (params.limit) {
    qs.set("limit", String(params.limit));
  }
  if (params.install_id?.trim()) {
    qs.set("install_id", params.install_id.trim());
  }
  if (params.source_ip?.trim()) {
    qs.set("source_ip", params.source_ip.trim());
  }
  const query = qs.toString();
  const path = query ? `/v1/stats/heartbeats?${query}` : "/v1/stats/heartbeats";

  return requestJson<StoredHeartbeatOut[]>(path, {
    baseUrl: creds.baseUrl,
    adminKey: creds.adminKey,
    signal,
  });
}
