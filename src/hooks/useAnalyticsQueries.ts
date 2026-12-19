import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ApiError,
  type ApiCredentials,
  fetchDailyStats,
  fetchHealth,
  fetchHeartbeatSummary,
  fetchOverviewStats,
  fetchRecentEvents,
  fetchRecentHeartbeats,
} from "@/lib/api";
import type { DaysRange, EventsQueryParams, HeartbeatsQueryParams } from "@/types/analytics";

export function useHealthQuery(baseUrl?: string, refetchInterval: number | false = 60_000) {
  return useQuery({
    queryKey: ["health", baseUrl ?? ""],
    queryFn: ({ signal }) => fetchHealth(baseUrl, signal),
    refetchInterval,
    retry: 1,
    staleTime: 20_000,
  });
}

export function useOverviewQuery(
  creds: ApiCredentials,
  days: DaysRange,
  refetchInterval: number | false,
) {
  return useQuery({
    queryKey: ["stats", "overview", creds.baseUrl ?? "", days],
    queryFn: ({ signal }) => fetchOverviewStats(creds, days, signal),
    placeholderData: keepPreviousData,
    refetchInterval,
    staleTime: 15_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 503)) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useDailyStatsQuery(
  creds: ApiCredentials,
  days: DaysRange,
  refetchInterval: number | false,
) {
  return useQuery({
    queryKey: ["stats", "daily", creds.baseUrl ?? "", days],
    queryFn: ({ signal }) => fetchDailyStats(creds, days, signal),
    placeholderData: keepPreviousData,
    refetchInterval,
    staleTime: 15_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 503)) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useRecentEventsQuery(
  creds: ApiCredentials,
  params: EventsQueryParams,
  refetchInterval: number | false,
) {
  return useQuery({
    queryKey: [
      "stats",
      "events",
      creds.baseUrl ?? "",
      params.limit ?? 50,
      params.event_name ?? "",
      params.install_id ?? "",
      params.source_ip ?? "",
    ],
    queryFn: ({ signal }) => fetchRecentEvents(creds, params, signal),
    placeholderData: keepPreviousData,
    refetchInterval,
    staleTime: 10_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 503)) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useHeartbeatSummaryQuery(
  creds: ApiCredentials,
  days: DaysRange,
  refetchInterval: number | false,
) {
  return useQuery({
    queryKey: ["stats", "heartbeats", "summary", creds.baseUrl ?? "", days],
    queryFn: ({ signal }) => fetchHeartbeatSummary(creds, days, signal),
    placeholderData: keepPreviousData,
    refetchInterval,
    staleTime: 15_000,
    retry: (failureCount, error) => {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 404 || error.status === 503)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useRecentHeartbeatsQuery(
  creds: ApiCredentials,
  params: HeartbeatsQueryParams,
  refetchInterval: number | false,
) {
  return useQuery({
    queryKey: [
      "stats",
      "heartbeats",
      "list",
      creds.baseUrl ?? "",
      params.limit ?? 50,
      params.install_id ?? "",
      params.source_ip ?? "",
    ],
    queryFn: ({ signal }) => fetchRecentHeartbeats(creds, params, signal),
    placeholderData: keepPreviousData,
    refetchInterval,
    staleTime: 10_000,
    retry: (failureCount, error) => {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 404 || error.status === 503)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}
