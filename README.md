# ☕ Café Companion

**Live demo:** https://cafe-companion-670696562768.asia-south1.run.app · Staff dashboard: [/admin/login](https://cafe-companion-670696562768.asia-south1.run.app/admin/login) (demo accounts and password are shown on the login page)

A smart café experience platform: guests discover the menu in plain language, order without queuing, enjoy the wait, optionally meet people with shared interests, and share how the room feels. Café owners get a live dashboard for orders, menu, sentiment and demand.

| Guest app (mobile-first) | Owner dashboard (desktop-first) |
| --- | --- |
| Home with 3D hero, live wait & atmosphere | Overview: orders, revenue, wait, satisfaction |
| Smart Menu: explanations, taste profile, allergens, quick questions | Orders board: accept → prepare → ready, delays, +5 min |
| AI menu guide ("cold, not too sweet, no chocolate") | Menu management: prices, availability, images, recipes |
| Smart ordering, customisation, live tracking, reorder | Café intelligence: sentiment trend, waits, peak hours, interests |
| Better Waits: quiz, happenings, conversation starters | Live café pulse: gauges, early warnings, AI summary |
| Connect: anonymous, opt-in shared-interest discovery | Multi-tenant: each café sees only its own data |
| Café Pulse: 😊 😐 😕 voluntary feedback | Roles: `admin` (everything), `staff` (service + sold-out) |

## Bring any café

- **Directory:** `/cafes` lists every café on the platform; guests can also enter directly with `/c/<slug>` or a table QR `/t/<slug>/<table>`.
- **Self-serve sign-up:** `/admin/signup` creates a café (its own tenant) and the owner account.
- **Import menu:** paste the menu as plain text (one item per line with a price, headings become categories), a CSV (`name,price,category,description`) or JSON. Each item is explained for guests — description, ingredients, taste, allergens, prep time, illustration — by Gemini when `GEMINI_API_KEY` is set, otherwise by a built-in café knowledge base. Unrecognised items are flagged for review, and nothing is saved until the owner confirms.

### Sample data

The default café is a **sample modelled on Third Wave Coffee** ([server/src/store/seed-thirdwave.ts](server/src/store/seed-thirdwave.ts)). Some prices come from public delivery-app listings (Nov 2026) and vary by outlet; others are estimates. It is test data only — not an official menu and not affiliated with Third Wave Coffee — so swap it before showing the app publicly. It is seeded through the same import pipeline any café uses.

## Quick start (demo mode, no setup)

```bash
npm install
npm run dev
```

- Guest app: http://localhost:5173 (café directory: /cafes)
- Table QR entry: http://localhost:5173/t/third-wave-sample/W2
- Owner dashboard: http://localhost:5173/admin — demo accounts are listed on the login screen; the password is `DEMO_STAFF_PASSWORD` (default in `.env.example`).

With no `GEMINI_API_KEY` and no `DATABASE_URL`, the app runs in **demo mode**: a seeded café with a day of orders and feedback, simulated guests in Connect, background orders, and automatic order progression. Every button works; AI features use a deterministic rule-based engine and say "demo mode" in the UI.

### Turn on Gemini

```bash
cp .env.example .env
# set GEMINI_API_KEY=...   (server-side only, never sent to the browser)
```

The menu guide and the owner "smart summary" then use Gemini with JSON-schema structured output, falling back to the demo engine on any error or timeout.

## Project layout

```
cafe-companion/
├─ server/                 Node + TypeScript API (Express, ws, zod)
│  ├─ src/routes/          customer.ts (guest API), admin.ts (staff API)
│  ├─ src/ai/              gemini.ts (REST client), menu-ai.ts (assistant, quick answers, insights)
│  ├─ src/domain.ts        wait estimates, atmosphere, pulse aggregation, analytics
│  ├─ src/realtime.ts      tenant-scoped WebSocket fan-out
│  ├─ src/simulation.ts    demo-mode café simulation
│  ├─ src/store/           seeded demo store (tenant-scoped)
│  └─ prisma/              schema.prisma + SQL migrations (with row-level security)
├─ web/                    React + Vite + Tailwind + Framer Motion + R3F + Recharts
│  ├─ src/components/ui    design system (Button, Chip, Sheet, Toast, Skeleton, Meter…)
│  ├─ src/components/three 3D hero (lazy, with CSS fallback)
│  ├─ src/pages/customer   Home, Menu, Order, Tracking, Waits, Connect, Pulse
│  └─ src/pages/admin      Overview, Orders, Menu, Intelligence, Live pulse
├─ Dockerfile · docker-compose.yml · cloudbuild.yaml
└─ docs/                   API.md · ARCHITECTURE.md · DEPLOY_GCP.md
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API on :8080 (`API_PORT`) + Vite on :5173 with proxy |
| `npm run build` | Type-checks and builds web + server |
| `npm start` | Runs the built server, which also serves `web/dist` |
| `npm run typecheck` | Type-checks both workspaces |
| `npm run db:migrate` | `prisma migrate deploy` against `DATABASE_URL` |
| `docker compose up --build` | Postgres + migrations + app on :8080 |

## Design system

Warm brown palette defined once in `web/tailwind.config.js`: espresso `#3B241B`, chocolate `#513426`, coffee `#79543D`, caramel `#B98255`, latte `#D8B99A`, cream `#F4EBDD`, warm white `#FAF7F1`, sage `#87917A`. Typography pairs Fraunces (editorial display) with Manrope (UI). Motion respects `prefers-reduced-motion`; the 3D scene loads only when the browser is idle and WebGL is available.

## Privacy by design

- Connect is opt-in. Others see only a coffee alias, interests and an optional status line — never names, table numbers or location. "Leave discovery" withdraws every pending wave. Nothing is messaged automatically.
- Café Pulse uses only voluntary reactions, shown to staff as aggregates. No cameras, microphones or emotion detection.
- AI calls are server-side; owner summaries receive aggregated stats only.

## Build stages

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Design system, navigation, home, smart menu | ✅ |
| 2 | Smart ordering, cart, live tracking, history, reorder | ✅ |
| 3 | Better Waits, Connect | ✅ |
| 4 | Café Pulse, owner dashboard | ✅ |
| 5 | Gemini integration (with demo fallback), WebSockets | ✅ |
| 6 | Auth & roles ✅ · tenant isolation ✅ · **Prisma-backed store: schema + migration ready, runtime still uses the in-memory demo store** | 🟡 |
| 7 | Dockerfile, Compose, Cloud Build, GCP guide | ✅ |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for what remains in stage 6.
