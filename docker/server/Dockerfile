FROM node:20-alpine AS base
WORKDIR /app
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps ./apps
COPY packages ./packages
COPY database ./database
RUN pnpm install --frozen-lockfile --prod=false

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --prod=false
RUN pnpm --filter @code-to-escape/database generate
RUN pnpm --filter @code-to-escape/shared build
RUN pnpm --filter @code-to-escape/types build
RUN pnpm --filter @code-to-escape/utils build
RUN pnpm --filter @code-to-escape/server build

FROM node:20-alpine AS runner
WORKDIR /app/apps/server
ENV NODE_ENV=production
COPY --from=build /app/apps/server/dist ./dist
COPY --from=build /app/apps/server/package.json ./
COPY --from=build /app/apps/server/node_modules ./node_modules
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/packages /app/packages
COPY --from=build /app/database/package.json /app/database/package.json
# Include the Prisma schema so `prisma migrate deploy` can run inside the container
COPY --from=build /app/database/prisma /app/database/prisma
EXPOSE 3000
# Default runs the API. The worker uses the same image with
# `command: node dist/worker.js`; both are required for judging to happen.
CMD ["node", "dist/index.js"]
