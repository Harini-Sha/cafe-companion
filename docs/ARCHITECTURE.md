# Architecture

```
 Guest phone / Staff laptop
        │  HTTPS + WSS
        ▼
 ┌──────────────── Cloud Run (single container) ────────────────┐
 │ Express  ── /api/cafes/:slug/*  (tenant resolved from slug)  │
 │   ├─ zod validation, JWT roles, rate limits, helmet CSP      │
 │   ├─ domain.ts   wait estimates · pulse aggregation · KPIs   │
 │   ├─ ai/         Gemini REST (structured JSON) + fallback    │
 │   └─ store       demo store today → Prisma/Cloud SQL next    │
 │ ws    ── /ws     tenant-scoped fan-out (orders, pulse, …)    │
 │ static ── web/dist (React SPA)                               │
 └──────────────────────────────────────────────────────────────┘
        │ Secret Manager: JWT_SECRET, GEMINI_API_KEY, DATABASE_URL
        ▼
   Cloud SQL (PostgreSQL)  ·  Cloud Logging (JSON logs)  ·  Monitoring
```

## Key decisions

- **One container** for API, WebSockets and the SPA keeps deployment, CORS and auth simple. The web app can be split onto its own Cloud Run service or Cloud Storage + CDN later without code changes (it only talks to relative `/api` and `/ws`).
- **Tenant isolation in three layers**: (1) the café is resolved from the URL slug and every token is bound to a `cafeId` — mismatches are rejected; (2) every store query filters by `cafeId`; (3) the SQL migration enables PostgreSQL row-level security keyed on `app.cafe_id`, so a missed `WHERE` can't leak data once the Prisma store sets it per request.
- **Server-side pricing**: the client sends item ids and choices; totals are recomputed from the menu.
- **AI is optional and grounded**: the menu guide gets only the current menu JSON and must answer with known item ids (filtered server-side). Owner summaries receive aggregated stats only. On any failure the rule-based engine answers, so the UI never dead-ends.
- **Real-time** via `ws`. Clients resync with a REST fetch on every (re)connect, so missed events never leave stale screens.
- **Privacy**: Connect exposes a hashed profile id, alias, interests and status — never session ids, names, tables or location.

## Stage 6 — what remains

The Prisma schema and initial migration (`server/prisma`) model every entity: users, cafés, tables, categories, items, orders, order items, payments, sessions, customer interests, interest matches, connection requests, feedback, sentiment summaries and staff.

The runtime still uses the seeded in-memory store (`server/src/store/store.ts`). To finish:

1. Add `@prisma/client` and a `PrismaStore` with the same methods as `Store` (make them async), wrapping each request in a transaction that runs `SET LOCAL app.cafe_id = $1`.
2. Select the store by `DATABASE_URL`; move seeding to `prisma/seed.ts`.
3. Store uploaded images in Cloud Storage (signed upload URLs) instead of data URLs.
4. Fan out WebSocket events through Pub/Sub or Postgres `LISTEN/NOTIFY`, then raise Cloud Run `max-instances` above 1.
5. Add a real payment provider (Razorpay/Stripe) behind `Payment.provider`; the demo methods never touch money.
