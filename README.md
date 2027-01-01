# Campus Esports League (CEL)

A season-based, multi-game esports competition platform for campuses — built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Drizzle ORM and PostgreSQL (Neon), with Paystack for payments.

This repository currently implements **all 8 phases** of the blueprint in [`converted.md`](./converted.md): Phase 1 (foundation), Phase 2 (season management), Phase 3 (registration & payments), Phase 4 (groups & fixtures), Phase 5 (results & disputes), Phase 6 (knockouts & champions), Phase 7 (notifications & reports), and Phase 8 (security & launch).

## Quick start

```bash
npm install

# 1. Environment (already contains working local defaults after first run)
cp .env.example .env.local   # then set SEED_ADMIN_PASSWORD at minimum

# 2. Database
#    With DATABASE_URL empty, CEL uses an embedded PostgreSQL-compatible
#    database (PGlite) stored in ./.data/pglite — no Docker or Postgres needed.
npm run db:migrate
npm run db:seed

# 3. Run
npm run dev
```

- Public site: http://localhost:3000
- Admin console: http://localhost:3000/admin (sign in at `/admin/login`)
- Seeded super admin (from `.env.local`): `admin@campusel.gg` / `CelAdmin#2026` — change this before any shared or production deployment.

### Production database (Neon)

Set `DATABASE_URL` in `.env.local` to your Neon pooled connection string, then run `npm run db:migrate` and `npm run db:seed` against it. No code changes are needed; the same schema and queries run on both drivers.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript + React Hooks rules) |
| `npm run test` | Node test runner via `tsx` (`src/**/*.test.ts`) |
| `npm run db:generate` | Generate Drizzle migrations from `src/db/schema` into `drizzle/` |
| `npm run db:migrate` | Apply migrations (Neon if `DATABASE_URL` is set, else PGlite) |
| `npm run db:seed` | Idempotent seed: permissions, roles, super admin, sample season |
| `npm run db:studio` | Drizzle Studio |

## What is implemented

### Public site (`src/app/(public)`)

Dark-first, premium, mobile-app-like interface: Home, Seasons archive and season hub (`/seasons/[slug]`), Games, Schedule, Results, Standings, Brackets, Champions, Leaderboard, Announcements, Register, My Fixtures, Rules, FAQ, About, Contact, Privacy, Terms.

- Every season drives the public site: the active/featured season controls the accent colour, games, fees, dates, countdown and status.
- Mobile bottom navigation (Home, Fixtures, Results, Brackets, More), sticky header, skip link, reduced-motion support, semantic landmarks and focus-visible styles.
- Feature pages that depend on later phases (fixtures, results, registration, etc.) show real season data and clear empty states.

### Season Setup Wizard (`/admin/seasons/[id]/setup`)

11 steps, matching the blueprint:

1. **Season Identity** — name, slug, number, edition, description, organiser, artwork URLs
2. **Games & Categories** — 4 default games (eFootball, DLS, CODM, Free Fire), capacity, fee (₦), groups, formats, qualification, knockout rounds
3. **Registration** — opens/closes, eligibility, max entries, slot reservation, required fields, terms, auto-open-on-publish
4. **Calendar** — competition window, group (20d) + knockout (10d) days, daily release (20:00), deadline (22:00), timezone, buffer
5. **Groups & Fixtures** — group count, allocation method, single round-robin, distribution days, max 5 matches/participant/day, release lead days
6. **Knockout** — qualification rule, rounds, third-place, random draw (locked)
7. **Results & Disputes** — compulsory evidence, confirmation, auto-approval, walkovers, administrative 0–0 draw, retries, overrides
8. **Overall Championship** — minimum 2 games, points bands (100/90/80/75/65/50/35/20/10 default), tie-breakers, withdrawals
9. **Branding** — accent colour, featured game, announcement banner, public visibility, artwork
10. **Admin & Operations** — organiser, support contacts, notification channels, season manager assignments (matched to active admin accounts)
11. **Final Review & Validation** — blocking errors, warnings, season-at-a-glance summary, Save draft / Mark as Ready / Publish (confirm dialog)

Saving is per-step (Zod-validated on the server), progress is persisted in `season_setup_progress`, and server-side validation blocks publishing until errors are resolved. Saving on a `Ready` season reverts it to `Setup` for re-validation.

### Season lifecycle & control room (`/admin/seasons/[id]`)

Statuses: `draft → setup → ready → upcoming | registration_open → registration_closed → preparation → live → completed → archived`.

- Publishing sets `registration_open` when auto-open is enabled, otherwise `upcoming`.
- The control room shows the lifecycle pipeline, setup readiness and key facts, and exposes permission-checked, audited actions: open/close/reopen registration, start preparation, launch competition (Live), pause/resume while live, complete season, archive season.
- Published seasons are locked against ordinary setup edits. Seasons are never deleted; archived seasons stay publicly accessible.

### Admin console (`/admin`)

- Cookie session auth (`cel_admin_session`, httpOnly, SameSite=Lax, 8h, SHA-256 hashed tokens) with scrypt password hashing and per-email+IP login rate limiting.
- Role-based permissions enforced server-side in every action and service: Super Admin plus the 9 operational roles from the blueprint (Season Manager, Player Manager, Payment Manager, Fixture Manager, Results Manager, Complaint Manager, Competition Manager, Content Manager, Auditor).
- Dashboard (season counts, recent activity, access summary), Seasons list with status filters, New season flow with blueprint defaults, Audit log viewer.
- Collapsible desktop sidebar (persisted via cookie) and mobile drawer; every important action writes to `admin_audit_logs`.

### Defaults applied to every new season

- 4 games — eFootball, Dream League Soccer, Call of Duty Mobile, Free Fire — 30 slots each, ₦500 entry fee per game
- 4 groups per game, single round-robin, 20-day group stage + 10-day knockout stage
- Max 5 matches per participant per day across all games
- Fixtures release daily 20:00 WAT, deadline 22:00 WAT, auto-approval 22:00 WAT, `Africa/Lagos`
- Screenshot evidence compulsory; administrative 0–0 draw with no points if nobody submits
- Overall Championship requires ≥ 2 games; Overall Score = sum of game championship points ÷ games entered
- Championship points: 1st 100, 2nd 90, 3rd 80, 4th 75, 5th–8th 65, 9th–12th 50, 13th–16th 35, 17th–20th 20, 21st–30th 10

## Architecture

```
src/
  app/
    (public)/            Public site (shared header/footer/mobile nav)
    admin/
      login/             Admin sign in (outside the console shell)
      (dashboard)/       Authenticated admin console (shell + pages)
      actions.ts         "use server" actions: auth, season create/save/ready/publish/transition/pause
  components/
    admin/               Shell, wizard, step forms, season controls, status badge
    home/ public/ layout/ brand/ motion/ ui/
  db/
    schema/              Drizzle schema (43 tables) and shared season-config contracts
    index.ts             Dual driver: pg (Neon) when DATABASE_URL is set, else PGlite
    migrate.ts seed.ts   Migration + idempotent seed scripts
  lib/
    auth/                Sessions, permissions, audit log, password hashing, request meta
    seasons/             setup-service, setup-mapping, review, feasibility, public-queries, status
    validation/          Zod schemas for every wizard step, create-season and login
    datetime.ts games/ utils.ts
drizzle/                 Generated SQL migrations (source of truth for schema)
```

### Key rules

- **Seasons are first-class.** Every competition record (games, settings, fixtures, results, complaints, groups, brackets, championship points, registrations) references `season_id`. Old seasons stay accessible and are archived, never deleted.
- **The backend owns the rules.** Validation, fixture feasibility checks, knockout consistency, publishing gates, status transitions and permission checks all run in server actions/services — the UI mirrors them only for convenience.
- **Auditability.** Sign-ins, setup saves, status changes, publishing, pauses and future draws/overrides write to `admin_audit_logs` with actor, season, summary, metadata and IP.

## Environment variables

See [`.env.example`](./.env.example). Required for production:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string (omit for local PGlite) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Initial super admin created by `db:seed` |
| `NEXT_PUBLIC_APP_URL` | Public base URL (used for Paystack callbacks later) |
| `PAYSTACK_SECRET_KEY` / `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` / `PAYSTACK_WEBHOOK_SECRET` | Paystack payments |
| `PLAYER_SESSION_SECRET` | Signs the player portal cookie |
| `EVIDENCE_STORAGE_*` | Private screenshot evidence storage (future phase) |

## Roadmap (from the blueprint)

- [x] Phase 1 — Foundation, brand, design system, admin auth, RBAC, audit log
- [x] Phase 2 — Season management + Season Setup Wizard + season lifecycle
- [x] Phase 3 — Player accounts, registration, Paystack payments (server-side verification), slot management
- [x] Phase 4 — Groups, random draws, fixture generation and daily release
- [x] Phase 5 — Result submission with compulsory evidence, approvals, auto-approval, complaints & walkovers
- [x] Phase 6 — Knockout brackets, championship points, Overall Championship, champions & archive
- [x] Phase 7 — Notifications (email / WhatsApp / in-app), reports and operational dashboards
- [x] Phase 8 — Security and launch
#   C E L 
 
 