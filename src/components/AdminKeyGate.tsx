import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Server,
  ShieldCheck,
} from "lucide-react";
import { ApiError, fetchHealth, fetchOverviewStats, normalizeBaseUrl } from "@/lib/api";
import { loadSavedBaseUrl, type StoredAuth } from "@/lib/auth-store";
import type { HealthResponse } from "@/types/analytics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AdminKeyGateProps {
  initialError?: string | null;
  onUnlock: (auth: StoredAuth) => void;
}

export function AdminKeyGate({ initialError, onUnlock }: AdminKeyGateProps) {
  const [adminKey, setAdminKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(false);
  const [baseUrl, setBaseUrl] = useState(() => loadSavedBaseUrl());
  const [showAdvanced, setShowAdvanced] = useState(() => Boolean(loadSavedBaseUrl()));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<"checking" | "ok" | "error">("checking");

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    const controller = new AbortController();
    setHealthState("checking");

    const timer = window.setTimeout(() => {
      fetchHealth(baseUrl, controller.signal)
        .then((res) => {
          setHealth(res);
          setHealthState(res.status === "ok" && res.database === "ok" ? "ok" : "error");
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setHealth(null);
          setHealthState("error");
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [baseUrl]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedKey = adminKey.trim();
    if (!trimmedKey) {
      setError("Please enter your DRNET_ADMIN_KEY.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const normalizedUrl = normalizeBaseUrl(baseUrl);
    try {
      await fetchOverviewStats({ adminKey: trimmedKey, baseUrl: normalizedUrl }, 1);
      onUnlock({
        adminKey: trimmedKey,
        baseUrl: normalizedUrl,
        remember,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("Invalid X-Admin-Key. Double-check DRNET_ADMIN_KEY on your backend.");
        } else if (err.status === 503) {
          setError(
            "Admin stats API is disabled on the backend (DRNET_ADMIN_KEY is not configured).",
          );
        } else {
          setError(err.detail);
        }
      } else {
        setError("Unexpected error while verifying Admin Key.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      {/* Subtle diagnostic grid + radial accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.12),_transparent_55%)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary shadow-sm">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Dr. Net Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            First-party anonymous telemetry console for Android
          </p>

          <div className="mt-3">
            {healthState === "checking" && (
              <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Checking API health…
              </Badge>
            )}
            {healthState === "ok" && health && (
              <Badge variant="success" className="gap-1.5 px-2.5 py-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                API {health.status} · DB {health.database} · v{health.version}
              </Badge>
            )}
            {healthState === "error" && (
              <Badge variant="warning" className="gap-1.5 px-2.5 py-1">
                <AlertCircle className="h-3.5 w-3.5" />
                {health
                  ? `API ${health.status} · DB ${health.database}`
                  : "API unreachable on current target"}
              </Badge>
            )}
          </div>
        </div>

        <Card className="border-border/80 bg-card/90 backdrop-blur-md">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              Unlock Admin Dashboard
            </CardTitle>
            <CardDescription>
              Authenticate with your <code className="text-foreground">X-Admin-Key</code> to query{" "}
              <code className="text-foreground">/v1/stats/*</code>.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="admin-key" className="text-xs font-medium text-foreground">
                  Admin Key
                </label>
                <div className="relative">
                  <Input
                    id="admin-key"
                    type={showKey ? "text" : "password"}
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    placeholder="Enter DRNET_ADMIN_KEY"
                    autoComplete="current-password"
                    autoFocus
                    className="pr-10 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={showKey ? "Hide admin key" : "Show admin key"}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-muted-foreground select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
                />
                <span>
                  Remember key in <code className="text-foreground">localStorage</code> (otherwise
                  cleared when tab closes)
                </span>
              </label>

              {/* Optional API endpoint override */}
              <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((prev) => !prev)}
                  className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Server className="h-3.5 w-3.5" />
                    API Endpoint ({baseUrl ? normalizeBaseUrl(baseUrl) : "Same-origin / Proxy"})
                  </span>
                  {showAdvanced ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {showAdvanced && (
                  <div className="mt-2.5 space-y-1.5">
                    <Input
                      id="api-base-url"
                      type="url"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="Leave empty for same-origin, or https://drnet.dnskube.com"
                      className="h-8 font-mono text-xs"
                    />
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Empty uses relative <code>/v1/stats/*</code> (recommended behind Caddy/Nginx
                      or Vite dev proxy).
                    </p>
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying key…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Unlock Dashboard
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          The Admin Key is sent only in the <code>X-Admin-Key</code> request header to your backend.
        </p>
      </div>
    </div>
  );
}
