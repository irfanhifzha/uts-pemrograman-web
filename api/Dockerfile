FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.1.0 --activate
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY api/package.json ./api/
RUN pnpm install --frozen-lockfile --filter @rekampilah/api...

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -g 1001 -S appgroup && adduser -S appuser -u 1001 -G appgroup

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/api/node_modules ./api/node_modules
COPY pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY api ./api

RUN pnpm --filter @rekampilah/api exec prisma generate
RUN mkdir -p /app/api/uploads && chown -R appuser:appgroup /app

USER appuser
EXPOSE 4000

CMD ["sh", "-c", "pnpm --filter @rekampilah/api exec prisma migrate deploy && pnpm --filter @rekampilah/api start"]
