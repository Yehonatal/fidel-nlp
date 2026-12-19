FROM node:22-alpine AS base

RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json ./packages/core/
COPY packages/core-native/package.json ./packages/core-native/
COPY packages/lang-am/package.json ./packages/lang-am/
COPY packages/validate-pack/package.json ./packages/validate-pack/
COPY packages/db/package.json ./packages/db/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/lab/package.json ./apps/lab/
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/packages/core/node_modules ./packages/core/node_modules
COPY --from=dependencies /app/packages/core-native/node_modules ./packages/core-native/node_modules
COPY --from=dependencies /app/packages/lang-am/node_modules ./packages/lang-am/node_modules
COPY --from=dependencies /app/apps/api/node_modules ./apps/api/node_modules
COPY . .
RUN pnpm --filter @fidel-tools/core build
RUN pnpm --filter @fidel-tools/lang-am build
RUN pnpm --filter @fidel-tools/api build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/packages/core/dist ./packages/core/dist
COPY --from=builder --chown=node:node /app/packages/core/package.json ./packages/core/package.json
COPY --from=builder --chown=node:node /app/packages/core-native/dist ./packages/core-native/dist
COPY --from=builder --chown=node:node /app/packages/core-native/package.json ./packages/core-native/package.json
COPY --from=builder --chown=node:node /app/packages/lang-am/dist ./packages/lang-am/dist
COPY --from=builder --chown=node:node /app/packages/lang-am/package.json ./packages/lang-am/package.json
COPY --from=builder --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=node:node /app/packages/core/node_modules ./packages/core/node_modules
COPY --from=builder --chown=node:node /app/packages/core-native/node_modules ./packages/core-native/node_modules
COPY --from=builder --chown=node:node /app/packages/lang-am/node_modules ./packages/lang-am/node_modules

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/dist/index.js"]
