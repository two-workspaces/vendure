# Vendure's official Next.js storefront starter, built once for every deploy.
# Next prerenders the menus and the home page, so the build needs a running Vendure with the demo
# data: .github/workflows/image.yml starts one on the host network (VENDURE_URL set to the
# placeholder below, so the asset addresses it returns are replaced at boot too).
FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
# vendurehq/nextjs-starter-vendure has no version tags: main on 2026-12-02 (its version 1.0.0).
ARG STOREFRONT_COMMIT=7d06ae00e09684512ad13ef45077f06de838dc3d
RUN curl -fsSL --retry 20 --retry-delay 15 --retry-all-errors \
      "https://codeload.github.com/vendurehq/nextjs-starter-vendure/tar.gz/${STOREFRONT_COMMIT}" \
    | tar xz --strip-components=1
# If upstream changed its Next config, stop here so the upgrade merges the change into ours.
COPY upstream/next.config.ts /tmp/upstream-next.config.ts
RUN cmp next.config.ts /tmp/upstream-next.config.ts \
 || { echo "upstream next.config.ts changed: merge it into ours and update upstream/"; exit 1; }
COPY next.config.ts ./
# Upstream caches menus and products for hours or days and expects a webhook to clear them, which
# the server doesn't send. A minute instead: edits show up, and what was baked in here expires.
RUN grep -rlE "cacheLife\(['\"](hours|days|max)['\"]\)" src | xargs sed -i -E "s/cacheLife\(['\"](hours|days|max)['\"]\)/cacheLife('minutes')/" \
 && ! grep -rnE "cacheLife\(['\"](hours|days|weeks|max)['\"]\)" src
RUN npm ci --no-audit --no-fund
ARG BUILD_SHOP_API=http://localhost:3000/shop-api
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=https://vendure-storefront-url.invalid \
    NEXT_PUBLIC_SITE_NAME=VendureSiteNamePlaceholder
RUN VENDURE_SHOP_API_URL="$BUILD_SHOP_API" npm run build \
 && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3001 HOSTNAME=::
COPY --from=build /src/.next/standalone /app.dist
COPY railway-entrypoint.sh /
RUN chmod +x /railway-entrypoint.sh
EXPOSE 3001
ENTRYPOINT ["tini", "--", "/railway-entrypoint.sh"]
