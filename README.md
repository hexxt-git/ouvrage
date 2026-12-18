# Ouvrage

Requirement document creation and management for enterprise teams: PRDs, BRDs, SRSs and functional
specs, in English and French.

## Live demo

https://ih-c2c.ideacrafters.com (online until 20 December 2026)

Sign in at https://ih-c2c.ideacrafters.com/app/ with any of these accounts, all in the workspace "Atlas Conseil":

| Email             | Password           | Role   |
| ----------------- | ------------------ | ------ |
| sara@example.com  | Atlas-f46f95884505 | Admin  |
| karim@example.com | Atlas-f46f95884505 | Admin  |
| leila@example.com | Atlas-f46f95884505 | Member |
| nadia@example.com | Atlas-f46f95884505 | Member |
| yanis@example.com | Atlas-f46f95884505 | Member |

Start with Sara. Worth opening:

- **Lycée El Nour à Djelfa**: four documents on one building. In the cahier des charges of the construction, with AI
  images, tables and callouts, the assistant's last answer waits in the text as changes to accept or reject. The one on
  the laboratories contradicts the approved needs. A colleague's question waits for Sara.
- **Inscriptions en ligne El Nour**: the same client's enrolment portal, from the terms of reference to the
  specification.
- **Site inspections on a tablet**: the firm that inspects such sites. Four documents, one with a drawn screen, that the
  review checks against each other, and an interview left half way.
- **Projects › Archived**: the same client's school yard, finished and put away; it can be read and restored.
- **Knowledge base**: the firm's notes and files tagged by project, and the 133 entries on Algeria that come with Ouvrage.

## Run it

```bash
cp .env.example .env
docker compose up -d --wait                                       # Postgres + RustFS
docker compose exec postgres createdb -U postgres ouvrage_test    # once, for tests
pnpm install
pnpm dev
```

Open http://localhost:5190 (landing) and http://localhost:5190/app/ (the app; create an account
there). Set `OPENROUTER_API_KEY` in `.env` to turn on the AI.

For the same workspace as the live demo, set `SEED_PASSWORD` in `.env`, then `pnpm build` and
`pnpm --filter @ouvrage/server seed`. Run it again at any time: it only adds what is new.

`pnpm build`, `pnpm typecheck` and `pnpm test` run across the workspace;
`pnpm --filter @ouvrage/app storybook` opens the component workshop on :6016.

See `CLAUDE.md` for the architecture and the rules.
