# Dr. Net Analytics Dashboard (`dr-net-fe`)

Admin analytics frontend for the **Dr. Net** Android app backend (`dr-net-be`).

Built with **Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + TanStack Query + TanStack Table + Recharts**.

## Features

- **Admin Key Unlock Gate**: Authenticates via `X-Admin-Key` against `/v1/stats/overview?days=1` before loading the dashboard. Supports session-only storage (default) or `localStorage` persistence, plus an optional API Base URL override and live `/health` probe.
- **Overview KPIs**: Total events, unique installs, unique sessions, engagement ratios, and Speedtest averages (download, upload, ping, completed count).
- **Daily Activity Trend**: Interactive UTC daily area chart for events, unique installs (DAU), and sessions with automatic gap-filling and combined/split scale modes.
- **Dr. Net Diagnostics & Breakdowns**:
  - Auto Test issue codes (`healthy` vs network/DNS issue codes)
  - Tabs viewed horizontal bar chart
  - Events by name (click any event to jump straight to the Events Explorer)
  - App languages donut chart, App versions, and Android OS versions
- **Recent Events Explorer**: Filter by `event_name`, `install_id`, and result `limit` (`50` / `100` / `200`), instant client-side search, CSV/JSON export, and a slide-over JSON properties inspector drawer.
- **Controls**: Date range selector (`7d`, `14d`, `30d`, `90d`, `365d`), auto-refresh (`Off`, `30s`, `60s`), manual refresh, dark/light theme toggle, and one-click Lock/Sign-out.

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Edit .env.local if your backend is not at http://127.0.0.1:8000
npm run dev
```

By default, Vite proxies `/v1/*` and `/health` to `VITE_DEV_PROXY_TARGET` (`http://127.0.0.1:8000`). To develop against your deployed backend without modifying CORS, set:

```env
VITE_DEV_PROXY_TARGET=https://drnet.dnskube.com
```

---

## Docker Deployment (Alongside `dr-net-be` + Caddy)

`dr-net-fe` attaches to the same external `caddy` Docker network as `drnet-analytics-api` (`dr-net-be`), and its built-in Nginx proxies `/v1/` and `/health` to `http://drnet-analytics-api:8000` so the dashboard works same-origin with zero CORS configuration.

### 1. Start the container

Pull the prebuilt image from GitHub Container Registry (built automatically via [docker-publish.yml](.github/workflows/docker-publish.yml) on pushes to `main` and `v*.*.*` tags):

```bash
docker compose pull
docker compose up -d
```

Or build locally:

```bash
docker compose up -d --build
```

### 2. Add to your `Caddyfile`

**Option A — Dedicated subdomain (recommended):**

```caddy
analytics.drnet.dnskube.com {
    reverse_proxy drnet-analytics-fe:80
}
```

**Option B — Same domain (`drnet.dnskube.com`):**

```caddy
drnet.dnskube.com {
    # Ingestion & docs go directly to FastAPI
    handle /v1/* {
        reverse_proxy drnet-analytics-api:8000
    }
    handle /health {
        reverse_proxy drnet-analytics-api:8000
    }
    handle /docs* {
        reverse_proxy drnet-analytics-api:8000
    }
    handle /openapi.json {
        reverse_proxy drnet-analytics-api:8000
    }

    # Everything else serves the dashboard SPA
    handle {
        reverse_proxy drnet-analytics-fe:80
    }
}
```

> **Note:** If you instead host the SPA on a separate origin that calls `https://drnet.dnskube.com` directly from the browser (without Nginx/Caddy proxying `/v1/`), add the frontend origin to `DRNET_CORS_ORIGINS` in `dr-net-be`'s `.env`.
