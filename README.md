# Ouvrage

Requirement document creation and management for enterprise teams: PRDs, BRDs, SRSs and functional
specs, in English and French.

## Live demo

https://ih-c2c.ideacrafters.com (online until 20 December 2026)

Sign in at https://ih-c2c.ideacrafters.com/app/ with any of these accounts, all in the workspace "Atlas Conseil":

| Email               | Password             | Role   |
| ------------------- | -------------------- | ------ |
| `sara@example.com`  | `Atlas-f46f95884505` | Admin  |
| `karim@example.com` | `Atlas-f46f95884505` | Admin  |
| `leila@example.com` | `Atlas-f46f95884505` | Member |
| `nadia@example.com` | `Atlas-f46f95884505` | Member |
| `yanis@example.com` | `Atlas-f46f95884505` | Member |

## Run it

```bash
cp .env.example .env
docker compose up -d --wait                                       # Postgres + RustFS
docker compose exec postgres createdb -U postgres ouvrage_test    # once, for tests
pnpm install
pnpm dev
```

Open http://localhost:5190 (landing) and http://localhost:5190/app/ (the app; create an account
there). Set `OPENROUTER_API_KEY` in `.env` to turn on the drafting agent.

`pnpm build`, `pnpm typecheck` and `pnpm test` run across the workspace;
`pnpm --filter @ouvrage/app storybook` opens the component workshop on :6016.

See `CLAUDE.md` for the architecture and the rules.
