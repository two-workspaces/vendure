# Vendure for Railway: one image runs the server (API, Dashboard at /dashboard) and the worker
# (VENDURE_ROLE=worker). Vendure publishes no image, so this builds its own scaffold once and
# Railway pulls the finished image instead of building it.
FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
# The versions in package.json are the ones that run; this one fetches the matching seed data.
# upgrade: npm @vendure/core
ARG VENDURE_VERSION=3.8.2
COPY package.json package-lock.json ./
RUN grep -q "\"@vendure/core\": \"${VENDURE_VERSION}\"" package.json \
 && npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.dashboard.json vite.config.mts ./
COPY src ./src
RUN npx tsc -p tsconfig.json && NODE_ENV=production npx vite build && test -f dist/dashboard/index.html
# Vendure's starting data and demo products, as `npx @vendure/create` uses them.
RUN mkdir seed && curl -fsSL --retry 20 --retry-delay 15 --retry-all-errors \
      "https://registry.npmjs.org/@vendure/create/-/create-${VENDURE_VERSION}.tgz" \
    | tar xz --strip-components=2 -C seed package/assets/images package/assets/initial-data.json package/assets/products.csv \
 && cp -r node_modules/@vendure/email-plugin/templates email-templates \
 && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /src/node_modules ./node_modules
COPY --from=build /src/dist ./dist
COPY --from=build /src/seed ./seed
COPY --from=build /src/email-templates ./email-templates
COPY package.json railway-entrypoint.sh ./
RUN chmod +x railway-entrypoint.sh && mkdir -p static/assets
EXPOSE 3000
ENTRYPOINT ["tini", "--", "/app/railway-entrypoint.sh"]
