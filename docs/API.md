# Café Companion API

Base URL: `/api`. JSON in, JSON out. Errors return `{ "error": "<human message>", "code": "<machine code>" }` with an appropriate status (400 validation, 401 unauthenticated, 403 forbidden / `tenant_mismatch`, 404, 409 conflict, 429 rate limit, 500).

Every café-owned route is under `/api/cafes/:slug`, and every token is bound to one café: a token presented to another café's routes is rejected with `403 tenant_mismatch`.

## Authentication

| Who | How | Token claims |
| --- | --- | --- |
| Guest | `POST /cafes/:slug/sessions` → JWT (12h) | `{ sub: sessionId, cafeId, role: "customer", userId? }` |
| Guest account (optional) | `POST /cafes/:slug/auth/register|login` with the guest token → new JWT linked to the user | adds `userId` |
| Staff / admin | `POST /staff/login` → JWT (10h) | `{ sub: staffId, cafeId, role: "staff"|"admin" }` |

Send `Authorization: Bearer <token>`.

## Public & guest endpoints — `/api/cafes/:slug`

| Method & path | Auth | Description |
| --- | --- | --- |
| `GET /` | – | Café profile, live status, tables, interests list, feedback topics, `aiMode` |
| `GET /status` | – | Wait estimate, crowd, mood, now playing, sentiment |
| `GET /menu` | – | Categories, items (full explanations), `trending`, `recommended`, `daypart` |
| `POST /menu/:itemId/ask` | optional | `{ question: "what"|"sweet"|"spicy"|"inside"|"similar" }` → `{ answer, similar? }` |
| `POST /ai/assistant` | optional | `{ message, history? }` → `{ reply, recommendations:[{itemId, reason}], followUps, source }` (20/min/IP) |
| `POST /sessions` | – | `{ tableLabel?, mode? }` → `{ token, session }` (QR codes link to `/t/:slug/:table`) |
| `GET /sessions/me` · `PATCH /sessions/me` | guest | Read/update table & mode |
| `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` | guest | Optional account; links this session's orders |
| `POST /orders` | guest | `{ mode, tableLabel?, notes?, paymentMethod, items:[{menuItemId, quantity, size?, options[], removed[], instructions?}] }`. Prices are recomputed server-side. |
| `GET /orders` · `GET /orders/:id` | guest | Own orders (session, or account if signed in) |
| `POST /orders/:id/cancel` | guest | Only while `placed` |
| `PUT /connect/profile` | guest | `{ discoverable, interests[], vibe? }`. Leaving cancels pending waves. |
| `POST /connect/shuffle-alias` | guest | New anonymous alias |
| `GET /connect` | guest | `{ me, people:[{id, alias, vibe, interests, shared, connection}], interestCounts }` — people only when you are discoverable |
| `POST /connect/requests` | guest | `{ profileId }` — send a wave |
| `POST /connect/requests/:id/respond` | guest (recipient) | `{ accept }` |
| `POST /connect/requests/:id/cancel` | guest (either side) | Withdraw / disconnect |
| `POST /feedback` | guest | `{ responses:[{topic, reaction: 1|2|3}], comment? }` |
| `GET /pulse` | – | Aggregated sentiment only (no comments) |

## Staff endpoints

| Method & path | Role | Description |
| --- | --- | --- |
| `GET /api/cafes` | – | Café directory (slug, name, location, item count) |
| `POST /api/cafes` | – | Self-serve sign-up: `{ cafe:{name, location, tagline?, openHours?, tables?, timezone?}, owner:{name, email, password} }` → staff token (10/hour/IP) |
| `POST /cafes/:slug/admin/menu/import/preview` | admin | `{ text }` (free text, CSV or JSON) → enriched drafts with `confidence` and `source` |
| `POST /cafes/:slug/admin/menu/import` | admin | `{ items, replace? }` → creates categories by name and saves items |
| `POST /api/staff/login` | – | `{ email, password }` → `{ token, staff, cafe }` (30 attempts / 15 min / IP) |
| `GET /api/staff/demo-accounts` | – | Demo helper listing seeded logins (disabled when `NODE_ENV=production` and `DEMO_SIMULATION=false`) |
| `GET /cafes/:slug/admin/overview` | staff | KPIs, orders by hour, popular items, most-asked items, interests, pulse |
| `GET /cafes/:slug/admin/orders` | staff | Last 12h of orders + delayed count |
| `PATCH /cafes/:slug/admin/orders/:id` | staff | `{ status?, extendMinutes? }` — validated transitions placed→accepted→preparing→ready→completed (or cancelled) |
| `GET /cafes/:slug/admin/menu` | staff | Full menu |
| `PATCH /cafes/:slug/admin/menu/:id` | staff (price: admin) | `{ available?, price?, featured? }` |
| `POST /cafes/:slug/admin/menu` · `PUT …/:id` · `DELETE …/:id` | admin | Create / replace / remove an item (image as resized data URL in demo; Cloud Storage URL in production) |
| `GET /cafes/:slug/admin/pulse[?refresh=1]` | staff | Aggregates, timeline, comments, rule insights, AI summary (cached 2 min) |
| `GET /cafes/:slug/admin/intelligence` | staff | Analytics + full pulse |
| `POST /cafes/:slug/admin/demo/feedback-burst` | admin | Demo: inject waiting-time complaints to show early warnings |

## WebSocket — `/ws?token=<jwt>`

Server → client messages `{ type, data }`, always scoped to the token's café:

| type | Sent to | data |
| --- | --- | --- |
| `hello` | the connecting client | `{ role }` — clients resync on (re)connect |
| `order.created` | staff | order |
| `order.updated` | staff + owning guest | order |
| `cafe.status` | everyone | status |
| `pulse.updated` | everyone | `{ overall, insights }` |
| `menu.updated` | everyone | `{ at }` |
| `connect.request` | recipient guest | `{ id }` |
| `connect.updated` | other party | `{ id, status }` |

## Health

`GET /api/health` → `{ ok, ai: "gemini"|"demo", store, simulation, cafes }`.
