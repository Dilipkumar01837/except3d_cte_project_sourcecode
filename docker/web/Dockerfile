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
RUN pnpm --filter @code-to-escape/shared build
RUN pnpm --filter @code-to-escape/types build
RUN pnpm --filter @code-to-escape/ui build
RUN pnpm --filter @code-to-escape/utils build
RUN NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter @code-to-escape/game-client build

FROM nginx:alpine AS runner
COPY --from=build /app/apps/game-client/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
