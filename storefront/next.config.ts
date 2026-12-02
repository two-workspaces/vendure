import {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/site/i18n/request.ts');

// Upstream's config (upstream/next.config.ts) with a standalone build, and product images
// allowed only from this deploy's Vendure server: railway-entrypoint.sh replaces the host.
const nextConfig: NextConfig = {
    output: 'standalone',
    cacheComponents: true,
    images: {
        remotePatterns: [{hostname: 'vendure-backend-url.invalid'}],
    },
};

export default withNextIntl(nextConfig);
