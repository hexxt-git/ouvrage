---
name: ui-sdk
description: Builds and changes Ouvrage's interface with ui-sdk (Vercel Labs' behavior library, @ui-sdk/react). Use for any UI work in apps/app or packages/ui — a screen, a form, a component, a style, a popup — and for building a component ui-sdk doesn't ship from @ui-sdk/core behaviors, making it agent-ready, and testing it.
---

# ui-sdk in Ouvrage

The real skill ships with the installed package, so it always matches the version in the lockfile. Read it first and follow it:

`packages/ui/node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md` (its `references/` folder sits beside it).

The docs for the installed version are in `packages/ui/node_modules/@ui-sdk/react/docs/`: start at `llms.txt`, then read only the component pages the task needs. Never read `dist/*.js`.

## How Ouvrage uses it

- Styled wrappers live in `packages/ui/src/components/*.tsx`, one file per ui-sdk component, imported as `@ouvrage/ui/<name>`. They pass Tailwind classes built from the semantic tokens in `packages/ui/src/styles/theme.css` and style state through `data-*` attributes (`data-open`, `data-pressed`, `data-invalid`…). Add a wrapper there before using a new ui-sdk component in the app; use the raw `@ui-sdk/react/<name>` entry in the app only when the wrapper would add nothing.
- No `web.css`: the look is ours, from the Figma file named in `CLAUDE.md`. `@ui-sdk/core/layer.css` is imported first in `apps/app/src/index.css`.
- Every control an agent or person uses is a ui-sdk part: `Button`, `Input`/`Textarea`/`PasswordInput` inside `Field`, `Select`, `AlertDialog`… never a bare `<button>` or `<input>`.
- Destructive confirms put `data-agent-confirm="<what it does>"` on the confirming `AlertDialogClose value="confirm"`.
- Tests: Vitest + jsdom in `apps/app` (`src/test/setup.ts` has the jsdom stubs and strict mode; `src/test/trpc.tsx` fakes the API). Every interface gets the agent test from the skill's `references/agent-ready.md`.
- If ui-sdk itself misbehaves, work around it and offer to report it; never file an issue without the user's yes.
