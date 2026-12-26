# BugTrace

**Detect. Debug. Resolve.** — A full-stack application error monitoring platform.

BugTrace helps developers automatically capture runtime errors, group repeated exceptions into issues, inspect stack traces, track affected pseudonymous users and releases, receive alerts, and record fixes. Its dashboard is powered by actual captured events, not fabricated analytics.

## Quick start (local demo)

Requires Node.js 22+ and npm.

```bash
git clone https://github.com/Harsh496-rajput/bugtrace.git
cd bugtrace
npm ci
cp .env.example .env
npm run dev
```

On Windows PowerShell use `Copy-Item .env.example .env`. Open http://localhost:3000, select **Open local workspace**, create an application, copy the write-only key, and click **Send test error**. Open Issues to inspect the stack trace, resolve it, and send a second error to observe a regression. The data persists in `data/demo.json`. The documented local demo binds both the web UI and API to loopback. Demo mode is disabled in production. Never expose the local demo through a public tunnel or reverse proxy.

## Features

- Real browser and Node.js exception capture SDK; authenticated, rate-limited ingestion
- Application-specific write-only keys stored as SHA-256 hashes
- Issue grouping, severity, stack traces, release versions, per-issue event and pseudonymous user counts
- Resolve, ignore, reopen and automatically detect regressions
- Investigation notes and assignment labels
- Real-time Socket.IO dashboard updates (polling fallback)
- Application management, filters, search, hourly event chart, recent releases
- In-app alert notifications and optional server-configured email alerts
- Optional OpenRouter debugging suggestions on explicit request
- Supabase authentication and isolated PostgreSQL workspace storage in production
- Redis rate limit support, Docker Compose and GitHub Actions
- Responsive light/dark dashboard

## Architecture & flowchart

```mermaid
flowchart TD
  A[Browser or Node application] --> B[BugTrace SDK captures exception]
  B --> C[POST /ingest with application ingestion key]
  C --> D{Key valid and quota available?}
  D -- No --> E[Reject request]
  D -- Yes --> F[Redact common sensitive strings]
  F --> G[Fingerprint and group issue]
  G --> H[(PostgreSQL or local demo store)]
  G --> I{New critical issue or regression?}
  I -- Yes --> J[In-app alert / optional email]
  H --> K[Socket.IO updated event]
  K --> L[Next.js dashboard]
  M[Developer signs in via Supabase] --> L
  L --> N[Inspect trace, events and release]
  N --> O[Resolve, ignore, or add note]
  O --> H
  N --> P[Optional AI debugging suggestion]
```

```mermaid
sequenceDiagram
 participant App
 participant SDK
 participant API
 participant DB
 participant Dashboard
 App->>SDK: Runtime exception
 SDK->>API: Sanitized fields + write-only key
 API->>API: Validate, rate limit, redact, fingerprint
 API->>DB: Atomic issue and event update
 DB-->>API: Issue ID
 API-->>SDK: 202 Accepted
 API-->>Dashboard: updated
 Dashboard->>API: GET /api/state (authenticated)
 API-->>Dashboard: Owner-scoped data
 Dashboard->>API: PATCH issue status
 API->>DB: Persist resolution
```

## Integration

### Browser (JavaScript)
Create an application in BugTrace and copy its key immediately. Replace the endpoint with your deployed API HTTPS URL.

```html
<script src="http://localhost:4000/sdk.js"></script>
<script>
  BugTrace.init({
    endpoint: "http://localhost:4000",
    key: "YOUR_WRITE_ONLY_INGESTION_KEY",
    environment: "development",
    version: "1.0.0"
  });
  BugTrace.capture(new Error("Checkout failed"));
</script>
```

Use `BugTrace.setUser("opaque-id")` only if permitted by your privacy notice; never pass an email or other directly identifying value. The SDK automatically listens for window errors and unhandled promise rejections. Error messages and stack traces can still contain unexpected sensitive data; review and sanitize at source.

### Node / Express
Copy `public/sdk/node.mjs` to your application (or import from your own checked-out source).
```js
import { createBugTrace } from './node.mjs';
const bugtrace = createBugTrace({
 endpoint: process.env.BUGTRACE_ENDPOINT,
 key: process.env.BUGTRACE_KEY,
 version: '1.0.0'
});
app.use(bugtrace.middleware); // place before your existing error middleware
```

### Direct ingestion API
```bash
curl -X POST http://localhost:4000/ingest \
 -H "Content-Type: application/json" \
 -H "X-BugTrace-Key: YOUR_KEY" \
 -d '{"message":"Test error","type":"Error","version":"1.0.0","environment":"test"}'
```

## Production configuration

1. Provision PostgreSQL and run `db/schema.sql` using a dedicated server-only DB owner role. The tables are not exposed to public Supabase clients.
2. Create a Supabase project, enable email/password authentication, and configure allowed site URLs. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The server validates the access token against Supabase on protected requests. Never put database credentials or a service-role key in frontend code.
3. Set `DEMO_MODE=false`, `DATABASE_URL`, `WEB_ORIGIN` (actual UI origin), `PUBLIC_API_BASE` (actual HTTPS API URL), optionally `REDIS_URL`.
4. Build the Next.js app with `API_BASE` pointing at the backend URL. Run `npm run build && npm start` and run `npm run start:api` in a separate process. Configure HTTPS and host firewall. The API must support WebSockets for real-time updates; otherwise the UI polls.
5. Optional: configure `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` for AI suggestions. Suggestions send the sanitized error/stack to the external service only when requested. Optional email: `RESEND_API_KEY`, `ALERT_FROM` (verified sender), `ALERT_TO` (operator-controlled recipient).
6. Docker Compose: supply `POSTGRES_PASSWORD` and Supabase settings in the ignored `.env`, then `docker compose up --build`. Docker Compose config is intended for local production-like testing; configure TLS and secrets for public deployment.

**Hosting on Vercel:** The Next.js deployment now includes the Express API through `/backend/*`; a separate API host is optional. Set `DATABASE_URL` (a pooled PostgreSQL connection), `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (random, at least 32 characters), and `WEB_ORIGIN` in the project's environment variables, apply `db/schema.sql`, and redeploy. Leave `API_BASE` unset to use the bundled backend. Set `PUBLIC_API_BASE=https://your-domain/backend` if you need an explicit SDK endpoint. Production never enables demo access.

The bundled backend refreshes dashboard data every 12 seconds. For a separately hosted Express/Socket.IO server, set `API_BASE` and `PUBLIC_API_BASE` to that server; the existing live socket updates remain available. Register the production origin in Neon Better Auth trusted domains. The app uses same-origin HTTP-only session cookies; the SDK obtains short-lived JWTs for the Express API, which checks their signature, issuer, audience and expiry. Reload restores the session and sign-out clears it. The database connection string stays server-only. Existing Supabase deployments can still use `SUPABASE_URL` and `SUPABASE_ANON_KEY` instead of Neon settings. Optional Redis, AI, and email settings are not required to sign in or capture errors.

## API reference

| Method | Endpoint | Access |
|---|---|---|
| GET | /health | Public |
| GET | /api/config | Public configuration (no private keys) |
| POST | /ingest | Application write-only key |
| GET | /api/state | Authenticated |
| POST | /api/projects | Authenticated |
| PATCH | /api/projects/:id | Authenticated |
| POST | /api/projects/:id/test | Authenticated |
| PATCH | /api/issues/:id | Authenticated |
| PATCH | /api/alerts/read | Authenticated |
| POST | /api/issues/:id/suggest | Authenticated + AI configuration |

## Testing

```bash
npm test
npm run typecheck
npm run build
```

The API integration test starts an actual Express service, checks unauthenticated access, creates an application, sends synthetic errors using its key, observes a WebSocket update, verifies issue grouping, persists a resolution/note, and verifies regression detection. Unit tests also verify local file persistence and best-effort redaction. A local Chromium smoke test verified application creation, duplicate event grouping, resolution, regression reopening, alerts and retained state after reload using a synthetic example.

Production Supabase sign-in, PostgreSQL, Redis, OpenRouter suggestions, Resend email delivery and public hosting have **not** been end-to-end verified here; they are optional/configuration-dependent integrations, not a claim of production readiness.

## Design decisions and limits

This is a working single-owner MVP, not a hosted production monitoring service. Assignment labels and investigation notes are implemented; multi-user team invitations and workspace roles are not yet implemented. The dashboard shows actual recorded counts; an error-rate percentage is not shown because total successful request telemetry is not captured. Events are retained up to 5,000 per workspace, up to 2,000 issues, and user counts are capped at 1,000 distinct pseudonymous IDs per issue. PostgreSQL uses transactional workspace JSON records and is appropriate for small projects; larger installations should migrate to normalized event tables and a queue. Local rate limit fallback is process-local. Redis supports shared ingestion quotas; Socket.IO updates are instance-local with polling fallback. Supabase access-token expiry requires sign-in again. Privacy redaction is best effort, not a guarantee of removing all sensitive data. Rotate a compromised ingestion key by creating a new monitored application. External service integrations require real credentials and deployment testing; no credentials are included.

## Tech stack
Next.js · TypeScript · React · Express · PostgreSQL · Supabase Auth · Socket.IO · Redis · Docker · GitHub Actions

Built as an original portfolio project by Harsh Raj.
