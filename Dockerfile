# syntax=docker/dockerfile:1
# Two images: `server` (API, migrations, seed) and `web` (Caddy with both front ends).

FROM node:24-bookworm-slim AS packages
ENV HUSKY=0 CI=1 TURBO_TELEMETRY_DISABLED=1 ASTRO_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN pnpm fetch
COPY --parents apps/*/package.json packages/*/package.json ./

FROM packages AS build
RUN pnpm install --frozen-lockfile --offline
COPY . .
ARG PUBLIC_URL
ENV PUBLIC_URL=$PUBLIC_URL
RUN pnpm exec turbo run build --ui=stream

FROM packages AS runtime
RUN pnpm install --frozen-lockfile --offline --prod --ignore-scripts --filter "@ouvrage/server..."

FROM node:24-bookworm-slim AS server
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=runtime /repo .
COPY --from=build /repo/packages/shared/dist packages/shared/dist
COPY --from=build /repo/packages/agent/dist packages/agent/dist
COPY --from=build /repo/packages/export/dist packages/export/dist
COPY --from=build /repo/packages/knowledge/dist packages/knowledge/dist
COPY --from=build /repo/packages/knowledge/entries packages/knowledge/entries
COPY --from=build /repo/packages/api/dist packages/api/dist
COPY --from=build /repo/packages/api/seed packages/api/seed
COPY --from=build /repo/apps/server/dist apps/server/dist
WORKDIR /repo/apps/server
USER node
EXPOSE 4460
CMD ["node", "dist/index.js"]

FROM caddy:2.11-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/dist /srv/web
COPY --from=build /repo/apps/app/dist /srv/app
EXPOSE 80
