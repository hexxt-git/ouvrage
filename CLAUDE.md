# CLAUDE.md

Ouvrage: requirement document creation and management software for enterprise teams (PRDs, BRDs,
SRSs, FRDs…). English and French. French copy calls the product's documents "cahiers des charges", not
"documents d'exigences" ("exigence" is only for a single requirement). pnpm + Turborepo monorepo. `project.md` is the
product goal and decides what to build (Figma holds a lot of scratch work). Built so far: auth, company
onboarding, workspaces and teams; documents come next. Design source: Figma file `td61vfUaO5AI3ilYg1kvWc`
("OUVRAGE"): login frame `13:25987`, style sheet (palette, buttons, input) `27:151`. UI must match
Figma; check a real render against it before calling UI work done.

## Keeping this file current

- Update this file in the same change whenever you change something it describes or learn something
  a future session needs (a rule, a gotcha, a command, a boundary).
- Keep it under 10,000 words. Every so often (and whenever it passes ~7,000 words) compress it:
  merge duplicates, drop what the code now says plainly, shorten wording, keep every rule.

## Commands

```bash
docker compose up -d --wait        # Postgres (5433) and RustFS (9010) for local dev only
cp .env.example .env               # once; then fill OPENROUTER_API_KEY (agent), PLUNK_API_KEY (email)
docker compose exec postgres createdb -U postgres ouvrage_test   # once, for DB tests
pnpm dev                           # every app; migrations run on server start in dev
pnpm build / typecheck / test      # Turborepo across all packages
pnpm format                        # prettier (husky runs it on staged files)
pnpm --filter @ouvrage/app storybook                          # :6016
pnpm --filter @ouvrage/api typeorm migration:generate src/migrations/<Name>
pnpm --filter @ouvrage/server migrate                         # production: before start
pnpm --filter @ouvrage/server seed                            # default workspace; needs SEED_PASSWORD
```

Dev ports (chosen to coexist with the user's other projects): app 5190 (`/app/`), API 4460, Astro 4340,
Storybook 6016, Postgres 5433, RustFS 9010. Vite at 5190 is the one origin in dev: it proxies `/api`
to the server, `/files` to RustFS, and everything outside `/app/` to Astro. `PUBLIC_URL` is that origin.

Package scripts must run unchanged in Windows `cmd`: no `VAR=x cmd` prefixes (pnpm 11 does not reliably apply
`shellEmulator`). Dev-only environment values such as `NODE_ENV=development` go in `.env` (see `.env.example`).
Gotcha (Windows): under `turbo` the server's `tsx watch` hangs before running any code (tsx waits on its esbuild
service; not turbo's env mode). `pnpm --filter @ouvrage/server dev` in a second terminal works.

The root `docker-compose.yml` is local infrastructure only; production is in `deploy/` (see Deployment).

## Layout

```text
apps/web          Astro landing, en at /, fr at /fr/ (static, no React)
apps/app          Vite + React 19 product UI under /app/
apps/server       Express: Better Auth at /api/auth/*, tRPC at /api/trpc, /api/health
packages/shared   isomorphic constants, zod schemas, wire types (no DOM or Node types)
packages/api      tRPC routers, auth, TypeORM entities/migrations, store, providers, live bus
packages/agent    the pi agent (OpenRouter); no database, no storage
packages/knowledge  the entries built into Ouvrage (Markdown, fr and en, with sources) and the search
packages/export   a document to Word, PDF or Markdown; its fonts ship in dist
packages/ui       design tokens, cn(), styled ui-sdk wrappers, design-system stories
deploy            production: compose file, Caddyfile, the server's deploy script
```

## Hard rules

- `packages/shared` declares no DOM or Node types: the browser imports it as a value.
- `apps/app` imports `@ouvrage/api` with `import type` only; a value import drags the database stack
  into the bundle.
- In `packages/api`: `routers/` validate, authorize, orchestrate; `store/` is the only database access
  (plus `live.publish`'s NOTIFY); `providers/` is the only network access. Providers (storage, the
  agent) travel in the tRPC context so tests pass stubs: no test makes a network call.
- Never mock data in the frontend: what a screen shows comes from a tRPC route. Until a feature exists its route
  serves samples, outside production only. `apps/app/src/test` fakes the API for tests and stories, nothing else.
- The agent returns what it drafted; the caller decides what is saved. It never gets database access.
- React Query owns all server state. Zustand only remembers how someone left a screen (the overview's tab, in
  localStorage: `overview-view.ts`), never server data. What was typed and the server hasn't confirmed is kept by
  `libs/unsent.ts` (localStorage, gone once confirmed). Theme is next-themes, language is i18next;
  TanStack Router owns navigation and auth guards.
- No hand-written `useMemo`/`useCallback`/`memo`: the React Compiler does it. Gotcha: it memoizes a
  call with no arguments in render (`currentLocale()` once froze the language select). Pass the
  reactive value in (`localeOf(i18n.resolvedLanguage)`).
- TypeORM: `synchronize` stays `false`. Every entity change ships a generated migration in the same
  commit, added to `src/migrations/index.ts`. Migrations are append-only (pre-release, the user once
  chose to rewrite `Init` and reset the DBs instead: only on their say-so). The schema test in
  `packages/api/test/live.test.mjs` fails when entities and migrations drift.
- UUID primary keys use `@PrimaryGeneratedColumn("uuid")`; the data source sets
  `uuidExtension: "pgcrypto"` (built-in `gen_random_uuid()`) with `installExtensions: false`.
- New dependencies at their latest major. `pnpm-workspace.yaml` has `minimumReleaseAge` (3 days): if
  it blocks an install, ask the user rather than changing it.
- No secrets in the repo; local values go in the gitignored `.env`. Test credentials only.
- Nothing unused stays: the compiler refuses unused imports, locals and parameters.
- Comments only for what the code cannot say: mechanics, gotchas, constraints. Never why a change was
  made.
- Colours come from the theme tokens in `packages/ui/src/styles/theme.css` (`ground`, `surface`,
  `ink`, `ink-soft`, `muted`, `line`, `line-strong`, `edge`, `hover`, `raised`, `band`, `strip`, `brand`, `brand-hover`,
  `brand-ink`, `graphite`, `mark`, `fold`, `danger`, `link`, `block` (the blocks on a steel panel), `positive`, `waiting`, `ring`, `tile-*` for the onboarding icon tile, `chart-1..3`, `person-1..5`, `issue-*`, `removed*`, `added*`); check both themes. Light values are Figma's
  Graphite palette; dark is derived and keeps borders one step off the surface (the user disliked
  visible dark borders), except in tables, whose lines must show: `table-line`. Light grays are tinted towards the steel ground, never pure
  neutral (the user's call over Figma's `#f1f1f1`/`#e8e8e8`): `band` fills a table's header,
  `strip` a tab strip (between `band` and the sidebar's steel), `raised` a stripe or quiet block, `hover` is for hover. Light is the default theme. Type: `font-display` (Wix Madefor Display) for
  titles, labels, controls, buttons; `font-sans` (Instrument Sans) for body; sizes `text-title`, `text-title-fit`,
  `text-body`, `text-label`, `text-control`, `text-button`, `text-help`. Every string the user sees
  goes through i18next with en and fr keys in `apps/app/src/i18n/locales/` (types come from `en.json`).
- Gotcha: a new `--text-*` size must also go in `cn`'s tailwind-merge config
  (`packages/ui/src/libs/cn.ts`), or `cn("text-control", "text-ink")` drops the size as a colour.
- Numbers that line up or change in place (figures, counts, dates, tables, `Badge`) take `tabular-nums`. Wix Madefor
  has no tabular digits: ours come from `packages/ui/scripts/tabular-digits.py`; rerun it if the font is updated.
- Icons are SVG files used as CSS masks over `currentColor` (`@utility icon-*` in
  `packages/ui/src/styles/icons.css`, `<Icon name>` in `@ouvrage/ui/icon`); the wordmark likewise
  (`mask-wordmark` in `apps/app/src/index.css`).
- What floats (popups, dialogs, the editor's cards and bars) has the light `edge` border and `shadow-float`, never a darker
  border (the user's call). Popups stand `POPUP_GAP` from what opened them: the wrappers in `packages/ui` set it, call sites
  don't. ui-sdk lines a popup up with the very element that opens it: when that is only part of a drawn box, pass
  `anchor={boxAnchor(…)}` or `barAnchor(…)` (`@ouvrage/ui/popup`). Dates use `@ouvrage/ui/date-picker`, never `type="date"`.
- The square logo (the wordmark's O, night on steel) and the favicons are in `apps/web/public`, served at the
  origin's root for both front ends; `apps/app/index.html` links them with `vite-ignore`.
- Icons are mostly rectangular with slight rounding: line ends are flat with corners softened by about
  0.3 of the line width (never `stroke-linecap="round"` pills, never razor sharp), frames have a small
  `rx` (1 to 1.5), dots are soft squares. Only true curves (sun disc, moon, lens, heads) are round. This
  overrides Figma's rounded icons: redraw an export before adding it. The
  "Foundations/Icons" story shows every icon in `ICONS`. Choice cards and step tiles use solid glyphs with
  cut-outs, mapped from their values in `apps/app/src/components/onboarding/choice-icons.ts`; so do
  the knowledge base's areas (`components/knowledge/area-icons.ts`): a new area needs a glyph of its own.
- Inputs, selects and buttons keep the Figma shape (`rounded-control` / `rounded-button`, 8px), in
  toolbars and tables too: never pills. A reference image sets layout and density, not our shapes.
  Never draw an icon with a text character (▾ › ✓): add an SVG. Every control shows hover, open and
  focus states; take state attributes from the ui-sdk docs (an open trigger is `data-open`).
- Never put a `secondary` button (white, white border) on a white `surface`: it disappears. On a
  surface use `outline` (or `ghost`); `secondary` only sits on tinted grounds.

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
  owned by our migrations. Mounted before any body parser (it reads the raw body). An account signs in
  only once its address is confirmed with an emailed code (`emailOTP`, also used to reset a password).
  `AUTH_DEV_CODE` (666666 in `.env.example`) passes beside the real code; the server refuses to start
  in production with it set.
- Signing up with a taken address is refused with `USER_ALREADY_EXISTS` (the user's choice: clear over
  private). Better Auth alone would fake a success and send no code.
- Workspaces are Better Auth organizations with two roles, `admin` (the `creatorRole`, so the plugin
  keeps the last one from leaving) and `member`. The session's `activeOrganizationId` picks the one
  in use; `organizationProcedure` / `adminProcedure` check membership on every call. Reads and
  onboarding go through `routers/organizations.ts`; invitations, role changes, removal, leaving,
  renaming and deleting go through Better Auth's own endpoints (`authClient.organization`).
  `organizations.create` is the only way to make one: it also saves `organization_profile`.
- An invitation id is the secret in its link. `invitations.join` creates an already verified account
  for someone who has none; people with an account accept through Better Auth.
- Presets (`PRESETS` in shared): `rules` for the drafting agent, plus typeface, accent and numbering.
- Email: `providers/email.ts` (Plunk), templates in `emails.ts`, written in the language of the
  `x-ouvrage-locale` header. No `PLUNK_API_KEY`: emails go to the server log. Never send test sign-ups
  to made-up addresses with the key set; bounces hurt the domain. Reserved domains (`example.com`, `.test`) are never sent to.
- Onboarding: the website comes first (`research.look` shows its icon and title at once, `research.start` has the agent read
  it, about 5 seconds); only what it can't say is asked, and the last step shows everything to correct. That becomes the first
  note of the knowledge base (`about`). `providers/website.ts` fetches addresses people choose: it only ever reaches
  public ones (checked as the connection resolves the name). Anything else that fetches such an address goes through it.
- Env is validated by `packages/api/src/env.ts` (`validateEnv` on server start, lenient `env` proxy
  elsewhere). The server imports `@ouvrage/api/env` first so a bad env stops it before auth is built.
- Live updates: no job queue (by request). A write calls `publish(db, { userIds, event })` inside its
  transaction → Postgres `NOTIFY ouvrage_live` (delivered on commit) → each server process LISTENs on a
  dedicated connection (`startLiveListener`) → `liveBus` → the `live.events` tRPC subscription
  (SSE via `httpSubscriptionLink`) filtered by user → the client invalidates queries
  (`apps/app/src/libs/live.tsx`, `staleKeysFor`). Events carry ids, never rows (8 KB NOTIFY cap).
  Add event types to `packages/shared/src/events.ts` and map them in `staleKeysFor`.
- In `pnpm dev` every tRPC query waits a random 100 to 600 ms (`devDelay` in `trpc.ts`) so loading states
  show. Build new procedures on `publicProcedure` or one derived from it, never `t.procedure`.
- Workspace log (`audit_log`, `/logs`): **every feature that changes workspace data records it, in the
  same change.** Add the action to `LOG_ACTIONS` (`packages/shared/src/logs.ts`, `area.action`), its
  `logs.actions` wording in en and fr (documents, projects and templates are already worded), call
  `audit(tx, …)` inside the mutation's transaction, and declare it with `.meta({ audit: "area.action" })`.
  A mutation not worth logging says `.meta({ audit: false })`; a test fails on one that says neither, but
  cannot tell whether `audit()` is really called: test that too. Better Auth's endpoints are mapped in
  `AUDITED_PATHS` (`auth.ts`). Signing in and out goes in the log of every workspace the person is in, with the browser and device as its
  subject ("Chrome · Mac", `user-agent.ts`).
  Deleting a workspace deletes its log. Every member can read the log.
- Files: RustFS (S3 API) via `providers/storage.ts`. The browser uploads with a presigned PUT and
  downloads with a presigned GET, both signed for `PUBLIC_URL` and proxied at `/files/` (bucket
  `files`, path-style). Keys are `users/<userId>/<uuid>/<name>`; `downloadUrl` checks the prefix.
- Documents (`store/documents.ts`): Markdown with a `revision`. `documents.save` says which revision the text was written
  from; if it has moved on, nothing is saved and the newer text comes back for the app to merge. Versions: the text is
  kept once it has rested 3 hours, or after a day of edits (`VERSION_REST_MS`, `VERSION_AT_MOST_MS`). No timer does it:
  the next edit first keeps the text it replaces. The document's dates come from the server's clock, never `now()`.
  One "edited" log entry per person between two versions. Sample documents never reach the database
  (`sampleStore` in the router).
- Agent: `@earendil-works/pi-coding-agent` session (`runSession`) with no built-in tools, an in-memory credential
  store and session, and custom tools only. Model: OpenRouter `deepseek/deepseek-v4.1-flash-1214` for everything, pictures
  included (`AGENT_MODEL` overrides). pi-ai's catalog predates 1214, so `model.ts` copies the nearest entry (`…-1017`) and
  overrides id and prices; collapse it to `getBuiltinModel` once the catalog has it. It also caps the provider's price, high enough for the
  fastest ones (the user's call: speed over cents). Each method takes a `Run`; tests pass a fake one, never the network. What the model
  writes is checked in code (`questions.ts`, `tags.ts`, `figures.ts`, `review.ts`), and a refusal's message is what it corrects
  itself from. Files are opened in a worker thread (`extract/`); HEIC can't be read. Without `OPENROUTER_API_KEY` the agent is
  off and `agent.status` says so.
- AI: `ctx.agent` is the one interface (`packages/agent/src/contract.ts`), always called through `runAgent`
  (`agent-runs.ts`), which records what each call cost. There is no spending cap (the user's call). What a run knows and
  can look up comes from `background.ts` and `library.ts`.
- Images: `draw-image.ts` (`meta/muse-image-2` on OpenRouter, a cent each: the cheapest that gets a labelled diagram right).
  Only `Illustrations` draws, stores (`imageShelf`) and adds "AI-generated, not binding" to the caption. A draft asks for images
  in its text (a fenced `image` block), shows `PENDING_IMAGE` placeholders, and they are drawn once it is written; one that fails
  is left out. The assistant has `propose_image`: a proposed edit, with `image` when it takes the place of one in the text.
- Demo: a workspace switched to demo (Team, workspace settings) shows samples and scripted answers (`ctx.samples`) and
  never calls the model, in production too; any other has no samples. DB tests that need them call `setDemo`.
- The assistant streams (`documents.ask`): each edit as it is proposed, each look-up (`AssistantStep`: library, file, web) as it starts
  and ends. An edit can be settled before the answer is over: `useAssistant` holds what became of it until the server has the message.
  All of it is in `packages/api/src/assistant.ts`. It acts first: without a fact it proposes the wording with a blank in brackets, and never invents. `web-search.ts` asks OpenRouter's
  `openrouter:web_search` (Exa, under a cent). Files given with a request become sources of the project (`readUploads`).
- A proposed edit changes words inside one line, adds at the end of a section, or replaces whole blocks (`blocks`, the tool
  `replace_blocks`: a list that becomes a table). Words that stand twice in a section are refused: the app would take the wrong ones.
- Looking things up (`library-tools.ts`): the library, every document (`list_documents`), whole texts (`read`), the web and the
  pages a search returned (`open_page`, never another address). How hard to search depends on the request (`EFFORT_RULE`).
  Every look-up is told through `onStep` and shown with `LookUps` (`components/common`), in the wizard too: plain rows with
  an icon for the place, never tags piled up (the user's call).
- Buttons under an answer (`AssistantAction`, `packages/shared/src/actions.ts`; `tools/offer.ts`, `answer-actions.tsx`): the
  agent only offers, nothing is made, changed or sent before a person presses (the user's call). To change another document,
  the button opens it with the request written in its chat (`unsent`, `requestKey`), never edits it from afar.
  `settleAction` marks those that must not be pressed twice. `compare_documents` needs both texts read and quotes that stand in them.
- A file given at the wizard's first step is either the document or material for one: the agent tells which (`agent.sortFile`, the
  user's call), the toast offers the other, and the person is only asked when it is unsure (`opening.tsx`).
  As the document, `interviews.importFile` (`import.ts`, `agent.importFile`) keeps its text word for word, finds its title and
  kind, and opens it in the editor; it isn't added to the knowledge base, where an old copy would contradict it. Pictures are left out, and said to be.
- An answer that says nothing ("not sure") sends its question back once, with a note (`again` in `NextStep`), rather than
  bringing up options nobody hinted at (the user's call).
- The wizard's first answer, when a file is given, comes from the file alone: never from the project's brief. `answerFrom` has to
  quote the file (`where`, checked in code). A file that doesn't fit the project makes the agent ask which one is meant.
- A document's details (`packages/shared/src/details.ts`): client, who does the work, procedure, dates, signatories; which ones
  depends on its kind. The assistant, the review and the exports use them; the budget never goes in the text.
- The chat and the checks are one agent (the user's call), with one list of issues (`packages/agent/src/tools/issues.ts`):
  `assist` answers, `review` reads along. When it finds something new it says so in the chat in a sentence or two (`addNote`, the
  user's call), in the place of its last such message if nobody spoke since; there is no status and no button for it. Both know the list, what was said and what changed
  (`answeredText`, `reviewedText`), and both change the list through `changeIssues`. Asked whether a document is good, it marks
  the text and replies in a sentence or two. An issue only says what is wrong: it holds no fix (the user's call; `document_issue.suggestion`
  is an unused column). "Fix with assistant" asks the assistant (`issue` in `documents.ask`); a change says which issues it settles
  (`issueId`, `settles`). While it waits it stands for them in the text and the list says "Fix proposed"; accepted, they go
  (`settledBy`), rejected, they are back. An issue stays until its passage goes, such a change is accepted or the agent clears it;
  a quick check may only clear one by quoting words that changed. Both are also told what the interview settled (`preparedFor`).
- Review: every change of a document's text calls `scheduleReview(tx, id)` in its transaction. `reviewDueAt` is the latest
  moment; four seconds' rest brings it forward. A text read before is read without thinking (2 seconds instead of 14); the first
  reading thinks. A claim is an advisory lock on one connection: store only through its `runner`.
  Whether an issue is open is decided only in `packages/api/src/issues.ts`; `placeOf` in the editor's `review.ts` mirrors it.
  While people write it finds no fault with wording it proposed and they accepted (`accepted`), unless it contradicts something, or fixing would never end.
  Only the sections changed since `reviewedText` are read, the whole when much changed. The chat comes first: while it
  answers, nothing else reads that document (`holdReview`), or both would find the same things.
- tRPC subscriptions reconnect after a server error: one that calls the model must unsubscribe in `onConnectionStateChange`.
- Audit (`/projects/$id/documents/$documentId/audit`, `components/audit`): a file opened as the document in the wizard is audited, and
  the wizard ends on its report instead of the editor; the editor's header leads back to it. Only `AUDITED_KINDS` (cdc, tdr) go through
  the rules of public procurement; for any other kind the page shows what the review finds. `agent.audit` reads the text once
  (`auditing.ts`): it only proposes the facts of the purchase and finds every place each field is stated. Which rules apply and whether
  each holds is decided in `packages/shared/src/audit.ts` (`auditReport`) on every read, never stored, so confirming facts
  (`audits.confirm`) or changing a rule needs no model. An unknown fact puts its rules "to confirm", never off. Only a rule with
  `evidence: "law"` may be an error (a test checks); each cites knowledge entries.
- What the rules find is stored as issues of the document (`audit-issues.ts`, `document_issue.rule`), in its language, and fixed in the
  editor like any other (`?issue=` opens one); there is no second way to fix. A finding is "Settled" once none of its issues is open. The
  category `compliance` only comes from the rules: the agent never uses it (`FOUND_CATEGORIES`). The review waits for the audit
  (`holdReview`), to know what it found. A reading cut off is failed, not restarted (`startAuditing`); `audits.again` reads the text as it
  stands. The rules' wording is in `packages/shared/src/audit-text.ts`, not in the locales, as the server writes issues with it.

## Deployment

- Every push to `main` goes live at https://ih-c2c.ideacrafters.com (`.github/workflows/deploy.yml`): build,
  typecheck and tests, two arm64 images on ghcr.io tagged with the commit, then SSH. The demo server (1 CPU,
  2 GB, arm64) is deleted on 2026-12-20 with its data; never build on it.
- Cloudflare does HTTPS and HTTP/2 and calls Caddy on port 80 (`deploy/Caddyfile`), which serves both front ends and
  proxies `/api` and `/files`: the same one origin as Vite in dev. A path added to Vite's proxy goes there too.
- The CI's key can only run `~/ouvrage/deploy.sh` (copy of `deploy/deploy.sh`; a change to it must be copied to the
  server by hand). It migrates, seeds, starts, waits for health and goes back to the last commit if that
  fails, so a migration must work with the code before it.
- Secrets are in `~/ouvrage/.env` on the server; the SSH key is in GitHub's `production` environment. A new variable
  goes in `env.ts`, `.env.example`, `deploy/compose.yml` and that file.
- The seed (`packages/api/src/seed.ts`) makes one workspace with five people (`sara@example.com` is an admin), once,
  found again by its slug. `seedContent` then adds the projects (`seed-school.ts`, `seed-inspections.ts`: projects that tell one story, one of them archived, several documents each, new documents of known projects included) and sources
  (`seed-knowledge.ts`) its log has never seen, so every deploy brings what is new and nothing deleted comes back. **A new
  feature with data of its own gets an example there.** An issue's quote and an edit's passage must be word for word in the
  text; images are `seed:<file>`, from `packages/api/seed`. Production shows no samples.
- Streams ping every 20 seconds, or Cloudflare cuts them after 100.

## Landing notes

- One screen that never scrolls (`apps/web/src/components/Landing.astro`, copy in `i18n.ts`): centred text, then the app on
  a laptop, cut by the window's bottom edge. Calm by the user's choice: no pointer effects, no motion, hover only tints buttons.
- `apps/web/src/assets/laptop-<theme>-<locale>.webp` are renders of the Overview story (its samples translated for French)
  on the 3D laptop of the user's `3chrin-ads` repo (`kit/macbook3d.js`: `logo: false`, `keyboard: "us"`, `menuBar.app`
  "Ouvrage"). Redo all four, with the same crop, when the overview changes a lot.

## Frontend notes

- `main.tsx`: QueryClient (UNAUTHORIZED → sign-in), tRPC options proxy in the router context,
  next-themes (`attribute="class"`, key `theme`, shared with the Astro landing and the pre-paint
  script in `index.html`; its own script is given a data `type` because it never runs client-side).
- i18next: languages `en`/`fr`, detector order localStorage (`locale`) then navigator.
- Routes: `/sign-in`, `/sign-up`, `/verify`, `/forgot-password`, `/reset-password`, `/invite/$id` (signed
  out, `AuthPage`); `/_authed` (loads `me`, opens the live stream) holds `/onboarding?step=`,
  `/onboarding/invite` and `/_workspace` (settles on an active workspace or sends to onboarding, then
  `AppShell`). No settings page: the account menu at the bottom of the sidebar switches workspace,
  theme and language; workspace settings are on Team.
- Which screen, step, filter or page is showing belongs in the URL (a route or validated search
  params), never in `useState`; except the overview's tabs and their filters, which are not route state (Zustand). What the server knows is read from it, not mirrored. A form's pending
  and error come from its `useMutation` (`unwrap` + `FormError`). `useState` is for what is being typed
  and for open popups.
- The signed-out pages (except `/invite/$id`) have `requireSignedOut` (`libs/signed-out.ts`) in `beforeLoad`: anyone signed in goes to
  `redirect` or the app. After signing out, clear the query cache before navigating there.
- Guards use `queryClient.fetchQuery`, not `ensureQueryData`: the latter returns invalidated data when
  no component observes the query.
- After a change of workspace or membership call `useSettleWorkspace()` and don't navigate as well: the
  live event does the same and two destinations race.
- The live stream closes on `pagehide`: pages in the back/forward cache kept theirs open, and six open
  streams use up HTTP/1.1's connections, so requests hang. Production needs HTTP/2 in front for the
  same reason (six tabs).
- Validation lives in `Field` (`packages/ui/src/libs/field-validation.ts`), never in a form: an error shows
  when focus leaves the field or on submit, and hides on the next input, not while typing. Use native
  constraints, `check` for other rules (it blocks the submit too), `dependsOn` for a field compared with
  another, `invalid` only for server errors. It listens to `input` on the document: before React's own listener, hiding the error
  would put a controlled value back over what was typed. Fields swapped in place need a `key`, or the error carries
  over. A form clears its server error in `onValueChange`. `errorMessage(t, error)` translates Better Auth codes
  from the `errors` strings.
- Copy says "email" ("e-mail" in French), never "mail", even where Figma does.
- Every form that sets a password uses `NewPasswordFields`: typed twice (once at sign-up: `confirm={false}`), broken rules listed in red as the
  field's error (3 at most), no hint before. The rules are in `packages/shared/src/password.ts`; the server
  checks them too, for new passwords only. Signed-out pages must fit a
  laptop window about 625px high: the `short:` variant (max-height 800px) tightens them. `Frame` sizes
  the card and wordmark from the window alone, so the wordmark never moves between steps: it sinks to a quarter
  showing on short windows, then the content scrolls inside the card, never the page.
- The wordmark under `Frame` draws itself in once per page load, on whichever page comes first. The
  grid pattern follows the pointer on the signed-out pages only, never on onboarding.
- Onboarding and signed-out motion (`common/page-motion.tsx`): `StaggeredPage` raises its parts in one by one (mark them `data-enter`, or a chip
  group `data-enter-each`); `leavePage` fades the whole page up and is awaited before the next one
  mounts; `AuthPage` does that on every navigation away. Step buttons go in `StepActions`: Back and the main button, each one chip column wide, Skip below.
- A dialog's buttons fill its width in two equal columns: Cancel on the left, the main button on the right.
- Inviting people: `PeopleTable` (email field over a table, a Member/Admin switch per row) in onboarding and
  the Team dialog, which closes once everyone is invited; its height is fixed so the page doesn't move as rows are added.
- Tables: `@ouvrage/ui/table` (striped rows, 72px tall with two lines of text; 48px and one line only in Logs, toolbar, footer, `TableSortHeader`: sorting is
  on the column names, never a separate select); `TeamTable` is the model to follow. Long lists use
  `VirtualRows` (`@ouvrage/ui/virtual-rows`) with `useInfiniteQuery`, as `LogsTable` does. Code that
  reads a TanStack virtualizer needs `"use no memo"`: it is a mutable object.
- Anything that scrolls is `relative`: `sr-only` text is absolutely positioned, escapes a static scroller and makes
  the whole document scroll.
- `/overview` reads `overview.get`; a question a colleague sent to the reader stands above its figures (`AskedYou`); its recent activity is the top of the workspace log.
- `/documents` (`components/documents`): every document outside archived projects, in a table like Team's
  (`documents.list`). Gotcha: tRPC's infinite queries send an input of their own called `direction`; never name one that.
- A project's page manages it: people (`ProjectPeople`, saved as its list closes; questions can only be sent to them),
  details, and from its menu rename, archive, delete (its creator or an admin: `canRemove`, `mayRemove`). Documents are renamed (not once approved)
  and deleted from `DocumentMenu`. An archived project (`project.archivedAt`) leaves every list, search and figure and can
  only be read: writes to its documents and interviews are refused. Samples keep such changes in the server's memory.
- `ConfirmDialog`, `RenameDialog` and `TickRow` (`components/common`) are for any delete, rename and list to tick.
- Motion in the app: small parts only (a dot, a mark, a piece of a bar), by transform: `animate-pop-in`, `animate-grow-across`,
  `animate-grow-up`, always with `motion-reduce:animate-none`. Headers, cards, sections, rows and lists never fade or rise in, nor
  one after the other (the user's call). What marks the selected tab slides (`ease-settle`); popups open in 150 ms. The
  interview's next question is the one block that rises.
- `/` opens `/overview`: sign-in, sign-up and onboarding all end there, unless a `redirect` was asked for.
- A project holds many documents (PRDs, cahiers des charges…). Kinds and draft/review/approved belong to a document,
  never to a project: a project's progress is "2 of 4 approved" (never a percentage) and its status follows from its
  documents (`projectStatus`). Both are stored. Nobody knows the documents up front: the wizard never asks for them (`project.kinds` is an unused column). Samples
  (`packages/api/src/samples.ts`) show in demo workspaces only. A sidebar entry without an address (Templates) only shows
  an error toast.
- `/projects/$id/documents/$documentId` (`components/editor`): the document editor, Tiptap 3 with Markdown in and out.
  The chat on the left (resized, hidden), the text at 800px on the right, under a strip of the document's details; the outline is marks
  at the edge that open into names on hover. No tabs (the user's call). Issues are listed, a line each, in one island with the
  files and the input (`chat-issues.tsx`), open by default. What is proposed is shown once (the user's call: no
  popover, no bar): `review.ts`, the ProseMirror plugin that keeps issues on their passages, strikes the old words and
  writes the new ones in the sentence, and only whole passages to add are green blocks. One is settled at a time, on the strip under its
  line (`SettleLine`: `settle-issue.tsx`, `changes.tsx`), whose words share a line with the buttons only when they fit. The answer shows each change under its section's name, the old
  line and the new one cut to the words around it (`proposed-changes.tsx`); Reject and Accept are words beside that name, for the whole section
  (the user's call: no icons beside each line); its own words are plain text. Never a background inside a
  background there (the user's call). What is missing has no words to underline: `Gaps` writes it where it should be. What one sends goes to the top
  of the chat, its answer under it. The assistant suggests no requests (the user's call; `document.suggestions` is an unused column). `?version=` opens the history.
  An image's width counts on a page `TEXT_WIDTH` wide and is drawn as a share of the text, except in a cell.
  The browser's spellcheck is off in it and in notes: the review does that (the user's call).
  Gotchas: a chain's `focus()` acts a frame later, so call `editor.view.focus()` before typing a `/` for someone;
  `@tiptap/core` can't be imported (take it from `@tiptap/react`); never read `editor` in render, the
  compiler memoizes it: `useEditorState`, `useReview`, `useEditable`. `useSync` saves, takes in what others wrote and
  merges the two (`merge.ts`, by line then by word); unsaved text is also on the device until a save goes through. Not built:
  who else is here. The assistant is scripted in demo workspaces.
- The text of a document, its tables' settings, callouts and images: `packages/shared/src/markdown.ts`. The editor reads and
  writes it with `DocumentMarkdown`, not Tiptap's; change the editor, `packages/export` and `issues.ts` together. Images go up
  with `documents.addImage` and are served at `/api/images/…` to members only; those of other sites are never fetched.
  What others wrote goes in through `showText`, never `setContent`. Call `unfoldAt` before scrolling to a place. Don't subscribe
  to positions at every key: select only what is drawn. A ui-sdk menu opened from code needs
  `createMenuController().open({ anchor, focus })`: a controlled `open` doesn't move the focus.
- Red and green (`removed*`, `added*` tokens, `diff.ts`) are for what the AI proposes and for comparing versions;
  colleagues' edits go straight in. Each issue category has its own line as well as its colour (`issue-*`), in the text and in
  lists (`CategoryMark`); an open issue says its category in words and in colour (`CategoryName`).
- What is dragged, resized, dropped or picked is blue (`link`, tinted `link` 14%), never ink (the user's call).
- Law 18-07 (personal data, Algeria, amended by 25-11) is mentioned in three places only (the user's call: more was too
  much): the signed-out pages (`LawNote`, and `LawCheck` where an account is made, which nothing records), the foot of the
  overview, and the landing. Never write that Ouvrage complies with it: nobody has checked, and the AI runs abroad.
- The sidebar's current entry is a slightly darker tint (`bg-ink/9`), never a white block (the user's call).
- The sidebar folds to its icons (`sidebar-state.ts`, in localStorage): its logo toggles it, and pages that need the width
  (`WIDE_PAGE`: the editor, the document wizard) fold it on the way in and open it again on the way out, unless the person toggled it since.
  Icons stay where they are while it folds; labels only fade.
- `/projects/$id` is the overview for one project (the user chose it over bolder layouts: no new colours or sizes): a steel
  banner with how far along it is and what waits (`ProjectBanner`, its art shared as `BannerArt`), then a tab card with its
  documents, open issues and files (`?list=`) beside "About the project" (`ProjectAbout`), where the brief, client and
  people are changed in place. No list of tasks: a document's row says what is left to do on it. `projects.get` gives
  `openIssues` and `questions` (those the reader has to answer, or sent and waits for; none in demos).
- `/knowledge` (`components/knowledge`): the company's files and notes, and Ouvrage's entries. Everything is in one
  place: a project is only a tag on a file or note (`source.projectIds`, several allowed), never where it lives. The agent
  finds it from any project, what is tagged with the one at hand a little before the rest (the user's call). An uploaded file goes through
  `checkUpload` and `readSource` (`packages/api/src/reading.ts`); a reading beats every 30 s and `startReading` takes over the
  silent ones after a restart. Status `unread`: only stored, as in a demo. A whole text is shown with `<RichTextView page>`.
  One "Add" button leads to one page (`NotePage`) for a note, files or both: the note on a sheet, files and projects beside it. Tags are chips with a × and a list to tick
  (`ProjectTagger`), saved as that list closes; only a row's menu uses a dialog.
- A dialog opened from a table cell inherits its `text-align`: align with flex.
- The document wizard (`/projects/$id/new?edit=&panel=`, `components/interview`) asks one question at a time; each answer
  folds into a line above the next question and reopens when pressed. The app only
  knows the `Interview` shape (`packages/shared/src/interview.ts`) and has an input for each `QuestionInput` type: a new type
  needs an entry in `answers.ts`, `answer-text.tsx` and `inputs/question-input.tsx`. The questions are alone on
  the page until `kind` is known (the user's call); then the editor's page stands beside them: what is required, and the draft once `draft` is there, drawn as the editor will
  show it. Under the question one can say anything at any time (`interviews.say`, `agent.listen`; "write it now" ends the questions: `enough`): it answers or corrects any question, is kept
  as a remark the next questions and the document take into account, or is answered; the question on screen stays. The process is the questions: a
  draft-first version was refused. On the server `interview/desk.ts` is
  the interface: `script.ts` answers in demos (from the server's memory), `agent.ts` elsewhere (state in Postgres). Never call
  the model in a transaction: change the state, then `think()`. `moves` goes up when the person moves on and voids a
  thought under way. A colleague asked a question answers it on `/projects/$id/answer/$askId`.
  Files dropped on the first question answer several (`interviews.attach`); later, a file only fills in the question on
  screen (`interviews.look`, which also takes an entry of the knowledge base: `AnswerSource`) and the person sends it. Readable types: `READABLE_FILES`.
  Each document a person prepares is an interview of its own (`?interview=`, one row of `interview` each, its id after the
  project's in the `projectId` column; `first` is from when there was one per project). It is stored from its first answer, and only its
  person sees it, as a document with the status "Preparing" (`PreparingRow`, `PreparingMenu`), which is never a stored `DocumentStatus`. Nothing typed is ever lost and nothing has a Save
  button (the user's rule): `useKeeping` sends every change to `interviews.keep`, retries until the server has it, and a
  reopened answer counts as it is changed. A question can go to several people, never to oneself; the first answer settles it.
  Once there is a draft, "Save as is" stores it as a document and opens it in the editor, and so does leaving the page inside the
  app (`interviews.leave`, the route's `onLeave`); closing the tab doesn't. The interview's row stays, with `documentId` in its state: it
  is no longer "Preparing", asks nothing by itself, and holds the document's open questions (`interview/questions.ts`).
- Open questions of a document (`questions` router, `chat-questions.tsx` in the island over the chat's input, one list unfolded at a
  time): left by the wizard or added by the assistant (`ask_questions`, `settle_question`), seen and answered by the whole workspace;
  colleagues still answer those sent to them at the same address. An answer stays listed until the assistant proposes edits for it
  (`answered` in `documents.ask`). Changes are told with `questions.changed`, never `document.changed`, which would fetch the
  document again under an answer that is streaming. Sending one is always a person's click: it sends an email.
- A `RichText` of several lines has a bar of buttons over it (`FormatBar`, the user's call); single lines, the chat's input and the document
  editor don't.
- Fields people write prose in are `RichText` (`components/common/rich-text`), never `Textarea`: Markdown in and out, marks,
  `/` for lists, `@` for people, `#` for projects and documents (`tags.search`). Names, emails, numbers and searches stay
  `Input`. With `page` (notes) it also takes titles and tables, and has the document editor's `BlockHandle`. A tag is a Markdown link with its own scheme (`packages/shared/src/tags.ts`). Pressed, a tag of a document, file or entry is shown
  in a dialog over the page (`PreviewProvider`, `components/common/preview.tsx`), with "Open in new page". Show such text with `RichTextView`, or
  `RichTextLine` inside something that is pressed. The document editor uses the same menus. Its tests fill it with the agent's
  `setValue` or a paste: jsdom can't type into ProseMirror.
- A sheet of paper is white in both themes: `paper` on it resets the colour tokens to their light values.
- A document is always drawn as a file with its kind's glyph on it (`DocumentIcon`, over `@ouvrage/ui/file-icon`), never
  the bare glyph.
- A page under another (`/projects/new`, `/projects/$id`) starts with `BreadcrumbBar`, which holds its
  title and menu: no second title row under it. Pages in between go in its `trail`.
- Resting the mouse on any `Avatar` shows who it is (`PersonCard`, mounted once in the root and in Storybook): don't
  add a `title` or tooltip to people.
- A form with several parts is a page of steps (`NewProjectPage`, `/projects/new?step=`), not a dialog: `Stepper`, the
  fields and Back / "Next: …" in a column, a white sheet filling the rest that
  writes itself from the answers (the user likes this one: don't redesign it). Nothing is saved before the last step.
  `project_member` holds who works on a project; it grants no access, every member of the workspace sees them all.
- While the AI works (thinks, reads, draws) it shows `Musing` (`common/musing.tsx`): a mark and playful lines that change, never
  a skeleton. Its `label` says plainly what is going on.
- Whatever else loads shows `Skeleton` blocks (`@ouvrage/ui/skeleton`) laid out like what is coming, few and thick (one for a title
  and its second line, one for a paragraph, never thin lines; the user's call), inside `Loading` (or a
  table with `aria-busy`); never a blank, a "Loading" line, a zero or the empty message. A failed query has its own
  message. Each page has a Loading story (`withApp(path, LOADING)`). `AppShellSkeleton` shows while the guards run.
- Components used by several features live in `components/common`; the rest sit in their feature's folder, where
  `*-page.tsx` is a whole page and `*-view.ts` its URL state.
- Phones and tablets: under `lg` the sidebar gives way to `TopBar` and its drawer; phone layouts are `max-md:`. The
  panel's margin is `page` (`p-page`, `-mx-page`), smaller on a phone: never write its number. `Table stacked` turns rows into a few
  lines (`--lead` is the width of the row's icon). Menus, selects, popovers and dialogs become sheets on small touch screens by
  themselves (variants `sheet:` and `in-sheet:`). `useMedia(PHONE | TOUCH)` only where a class can't do it. Nothing may need hover:
  in the editor a finger has `TouchBar` and `SectionsButton` instead of the handles and the outline.
- Pages don't scroll on a laptop window: the header and filters stay and the list scrolls inside itself. Long lists
  load more as they scroll (`useInfiniteQuery` with a server cursor, plus `LoadMore` or `VirtualRows`), never pages.
- Status pills are `Badge` tones (`positive`, `waiting`, `negative`, `neutral`). `Avatar` and `AvatarStack` colour
  people by a hash of their email, so always pass it. List filters with few choices use `FilterTabs`: one line that scrolls, never wraps.
- What just happened is a toast: `toast.success(…)` or `toast.error(…)` from `@ouvrage/ui/toast`, shown by `AppToaster`
  (app root and Storybook preview). Never an inline status line. Errors about a form stay in the form.
- Storybook (in `apps/app/.storybook`) loads app stories and `packages/ui` stories, with theme and
  language toolbars. Four groups: Foundations, Components (one story each, showing every state), App
  (bigger parts), Pages (one story per real state). Keep it small: no play functions or other
  automation, no docs pages, no story per prop. `withApp` (`src/test/stories.tsx`) gives a story the
  router, a fake API and sample people; `.storybook/fake-auth.ts` accepts every auth call. A page story
  sets `parameters.bare`. `typescript` in `apps/app` is TS6 for Storybook's docgen; `tsc` is TS7
  (`@typescript/native`).

## Testing

- `packages/*` use `node:test` against built `dist` (turbo builds first), with a time limit: a hang fails. The API's files run side by
  side on one database that `test/setup.mjs` migrates once: a test only looks at rows and events of its own.
- While working run only the files you touched; the whole set once, at the end. DB tests read
  `TEST_DATABASE_URL` from `.env` and are skipped without it.
- `apps/app` uses Vitest + jsdom + Testing Library; `src/test/trpc.tsx` builds a fake tRPC client.
- Before calling work done: `pnpm build typecheck test` through turbo, and for UI changes look at it
  in a real browser in both themes and both languages.
