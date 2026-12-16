# syntax=docker/dockerfile:1
#
# One image: the server (Hono) with the built client. Database and files live on the
# volume mounted at /data, never in the image. Imported city content is not in the
# image either: `pnpm import:data` is run by a person and writes to the volume.
#
# Build:  docker build -t beroun-demo .
# Run:    docker compose up   (see compose.yaml and docs/provoz.md)

ARG NODE_VERSION=22
ARG PNPM_VERSION=10.28.0

FROM node:${NODE_VERSION}-bookworm-slim AS build
ARG PNPM_VERSION
ENV CI=true
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /app
# Dependencies first, so that a change of source does not download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --offline
RUN pnpm build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ARG PNPM_VERSION
ARG APP_VERSION=dev
RUN npm install --global pnpm@${PNPM_VERSION} \
  && mkdir -p /data \
  && chown node:node /data
WORKDIR /app
# The whole workspace stays: `pnpm seed`, `pnpm reset`, `pnpm backup` and `pnpm import:data`
# run from the same image (they need the TypeScript runner from the dev dependencies).
COPY --from=build --chown=node:node /app /app
COPY --chown=node:node scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENV NODE_ENV=production \
  PORT=8787 \
  DATA_DIR=/data \
  APP_VERSION=${APP_VERSION}
USER node
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "--disable-warning=ExperimentalWarning", "apps/server/dist/main.js"]
