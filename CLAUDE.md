# CLAUDE.md

Ouvrage: requirement document creation and management software for enterprise teams (PRDs, BRDs,
SRSs, FRDs…). English and French. pnpm + Turborepo monorepo. This is the first scaffold; product
instructions and the Figma design come later, so screens and tokens are placeholders.

## Keeping this file current

- Update this file in the same change whenever you change something it describes or learn something
  a future session needs (a rule, a gotcha, a command, a boundary).
- Keep it under 10,000 words. Every so often (and whenever it passes ~7,000 words) compress it:
  merge duplicates, drop what the code now says plainly, shorten wording, keep every rule.

## Commands

```bash
docker compose up -d --wait        # Postgres (5433) and RustFS (9010) for local dev only
cp .env.example .env               # once; then fill OPENROUTER_API_KEY to turn the agent on
docker compose exec postgres createdb -U postgres ouvrage_test   # once, for DB tests
pnpm dev                           # every app; migrations run on server start in dev
pnpm build / typecheck / test      # Turborepo across all packages
pnpm format                        # prettier (husky runs it on staged files)
pnpm --filter @ouvrage/app storybook                          # :6016
pnpm --filter @ouvrage/api typeorm migration:generate src/migrations/<Name>
pnpm --filter @ouvrage/server migrate                         # production: before start
```

Dev ports (chosen to coexist with the user's other projects): app 5190 (`/app/`), API 4460, Astro 4340,
Storybook 6016, Postgres 5433, RustFS 9010. Vite at 5190 is the one origin in dev: it proxies `/api`
to the server, `/files` to RustFS, and everything outside `/app/` to Astro. `PUBLIC_URL` is that origin.

There is no Dockerfile, deploy or CI yet: the compose file is local infrastructure only.

## Layout

```text
apps/web          Astro landing, en at /, fr at /fr/ (static, no React)
apps/app          Vite + React 19 product UI under /app/
apps/server       Express: Better Auth at /api/auth/*, tRPC at /api/trpc, /api/health
packages/shared   isomorphic constants, zod schemas, wire types (no DOM or Node types)
packages/api      tRPC routers, auth, TypeORM entities/migrations, store, providers, live bus
packages/agent    the pi agent (OpenRouter); no database, no storage
packages/ui       design tokens, cn(), styled ui-sdk wrappers, design-system stories
```

## Hard rules

- `packages/shared` declares no DOM or Node types: the browser imports it as a value.
- `apps/app` imports `@ouvrage/api` with `import type` only; a value import drags the database stack
  into the bundle.
- In `packages/api`: `routers/` validate, authorize, orchestrate; `store/` is the only database access
  (plus `live.publish`'s NOTIFY); `providers/` is the only network access. Providers (storage, the
  agent) travel in the tRPC context so tests pass stubs: no test makes a network call.
- The agent returns what it drafted; the caller decides what is saved. It never gets database access.
- React Query owns all server state; Zustand (`apps/app/src/stores`) holds device preferences only;
  TanStack Router owns navigation and auth guards.
- No hand-written `useMemo`/`useCallback`/`memo`: the React Compiler does it. Gotcha: it memoizes a
  call with no arguments in render (`currentLocale()` once froze the language select). Pass the
  reactive value in (`localeOf(i18n.resolvedLanguage)`).
- TypeORM: `synchronize` stays `false`. Every entity change ships a generated migration in the same
  commit, added to `src/migrations/index.ts`. Migrations are append-only. The schema test in
  `packages/api/test/live.test.mjs` fails when entities and migrations drift.
- UUID primary keys use `@PrimaryGeneratedColumn("uuid")`; the data source sets
  `uuidExtension: "pgcrypto"` (built-in `gen_random_uuid()`) with `installExtensions: false`.
- New dependencies at their latest major. `pnpm-workspace.yaml` has `minimumReleaseAge` (3 days): if
  it blocks an install, ask the user rather than changing it.
- No secrets in the repo; local values go in the gitignored `.env`. Test credentials only.
- Comments only for what the code cannot say: mechanics, gotchas, constraints. Never why a change was
  made.
- Colours come from the theme tokens (`ground`, `surface`, `ink`, `muted`, `line`, `brand`,
  `danger`, `ring`); check both themes. Every string the user sees goes through i18next with en and fr
  keys in `apps/app/src/i18n/locales/` (types come from `en.json`).

## UI: ui-sdk

ui-sdk (Vercel Labs, `@ui-sdk/react` + `@ui-sdk/core`, beta, pinned) is a library of behaviors, not
styled components. Before any UI work follow the project skill `.claude/skills/ui-sdk/SKILL.md`, which
points at the skill and docs shipped in `packages/ui/node_modules/@ui-sdk/`. In short:

- Import from per-component entries (`@ui-sdk/react/select`), never a package root or `internal/*`.
- Wrap each component once in `packages/ui/src/components/<name>.tsx` with our Tailwind classes;
  style from `data-slot` and state attributes, never inline styles or generated ids.
- Every control is a ui-sdk part (Button, Input in Field, Select…), named by a label part or
  `aria-label` (on `SelectTrigger`, not the `Select` root). No `role=` hand-rolling.
- Popups that keep the browser box (Select, Menu) set their own border, padding and background.
- Confirm buttons for destructive actions carry `data-agent-confirm`.
- A missing component is built from `@ui-sdk/core` behaviors with `definePrimitive`, per the skill.
- Tests: Vitest in `apps/app` (`pnpm --filter @ouvrage/app test`); every interface gets the agent
  test (`createAgent` snapshot + `act`). Break a behavior once to prove the test catches it.

## Backend notes

- Auth: Better Auth, email + password, TypeORM adapter (`@hedystia/better-auth-typeorm`), tables
  owned by our migrations. Mounted before any body parser (it reads the raw body).
- Env is validated by `packages/api/src/env.ts` (`validateEnv` on server start, lenient `env` proxy
  elsewhere). The server imports `@ouvrage/api/env` first so a bad env stops it before auth is built.
- Live updates: no job queue (by request). A write calls `publish(db, { userIds, event })` inside its
  transaction → Postgres `NOTIFY ouvrage_live` (delivered on commit) → each server process LISTENs on a
  dedicated connection (`startLiveListener`) → `liveBus` → the `live.events` tRPC subscription
  (SSE via `httpSubscriptionLink`) filtered by user → the client invalidates queries
  (`apps/app/src/libs/live.tsx`, `staleKeysFor`). Events carry ids, never rows (8 KB NOTIFY cap).
  Add new event types to `packages/shared/src/events.ts` and map them in `staleKeysFor`.
- Files: RustFS (S3 API) via `providers/storage.ts`. The browser uploads with a presigned PUT and
  downloads with a presigned GET, both signed for `PUBLIC_URL` and proxied at `/files/` (bucket
  `files`, path-style). Keys are `users/<userId>/<uuid>/<name>`; `downloadUrl` checks the prefix.
- Agent: `@earendil-works/pi-coding-agent` session with no built-in tools, an in-memory credential
  store and session, and custom tools (`save_section`). Model: OpenRouter
  `deepseek/deepseek-v4.1-flash-1214` (`AGENT_MODEL` overrides). pi-ai's catalog predates 1214, so
  `model.ts` copies the nearest entry (`…-1017`) and overrides id and prices; collapse it to
  `getBuiltinModel` once the catalog has it. `agent.draft` is a tRPC subscription that streams text
  and saved sections; the run lives as long as the stream. Without `OPENROUTER_API_KEY` the agent
  is off and `agent.status` says so.

## Frontend notes

- `main.tsx`: QueryClient (UNAUTHORIZED → sign-in), tRPC options proxy in the router context,
  next-themes (`attribute="class"`, key `theme`, shared with the Astro landing and the pre-paint
  script in `index.html`; its own script is given a data `type` because it never runs client-side).
- i18next: languages `en`/`fr`, detector order localStorage (`locale`) then navigator.
- Routes: `/sign-in`, `/_authed` (loads `me`, opens the live stream, header), `/_authed/documents`.
- Storybook (in `apps/app/.storybook`) loads app stories and `packages/ui` stories, with theme and
  language toolbars. `typescript` in `apps/app` is TS6 for Storybook's docgen; `tsc` is TS7
  (`@typescript/native`).

## Testing

- `packages/*` use `node:test` against built `dist` (turbo builds first). DB tests read
  `TEST_DATABASE_URL` from `.env` and are skipped without it.
- `apps/app` uses Vitest + jsdom + Testing Library; `src/test/trpc.tsx` builds a fake tRPC client.
- Before calling work done: `pnpm build typecheck test` through turbo, and for UI changes look at it
  in a real browser in both themes and both languages.
