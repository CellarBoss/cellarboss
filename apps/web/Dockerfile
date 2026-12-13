FROM node:26.15.0-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS builder
WORKDIR /app

# Mark this as a non-interactive build: skips the root "prepare" hook install
# (no git in the image) and lets pnpm proceed without TTY confirmation prompts.
ENV CI=true

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Node 25+ no longer bundles corepack, so install it before using it to
# activate the pnpm version pinned in package.json.
RUN npm install -g corepack@0.36.0 && corepack enable && corepack prepare --activate
COPY apps/web ./apps/web
COPY packages ./packages

RUN --mount=type=cache,id=pnpm-web,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @cellarboss/web... --store-dir /pnpm/store

ARG APP_VERSION=development
ENV APP_VERSION=$APP_VERSION
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @cellarboss/web build

FROM node:26.15.0-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS runner
WORKDIR /app

ARG APP_VERSION=development
ENV APP_VERSION=$APP_VERSION
ENV NODE_ENV=production

# standalone/ is a self-contained server with a minimal node_modules.
# Static assets and public files must be copied alongside it.
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public

EXPOSE 3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "apps/web/server.js"]
