// Vendure's own scaffold (@vendure/create) with its hard-coded addresses read from the
// environment, so one image serves every Railway deploy.
import {
    DefaultJobQueuePlugin,
    DefaultSchedulerPlugin,
    DefaultSearchPlugin,
    dummyPaymentHandler,
    VendureConfig,
} from '@vendure/core';
import { defaultEmailHandlers, EmailPlugin, FileBasedTemplateLoader } from '@vendure/email-plugin';
import { AssetServerPlugin } from '@vendure/asset-server-plugin';
import { DashboardPlugin } from '@vendure/dashboard/plugin';
import path from 'path';

const env = process.env;
const serverUrl = (env.VENDURE_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/+$/, '');
const storefrontUrl = (env.STOREFRONT_URL || 'http://localhost:3001').replace(/\/+$/, '');
const root = path.join(__dirname, '..');
const smtpPort = +(env.SMTP_PORT || 587);

export const config: VendureConfig = {
    apiOptions: {
        port: +(env.PORT || 3000),
        adminApiPath: 'admin-api',
        shopApiPath: 'shop-api',
        trustProxy: 1,
        // The Dashboard sends the header this asks for; JSON requests pass as they are.
        csrfPrevention: true,
        cors: {
            origin: (env.CORS_ORIGINS || storefrontUrl).split(',').map(o => o.trim()).filter(Boolean),
            credentials: true,
        },
    },
    authOptions: {
        tokenMethod: ['bearer', 'cookie'],
        // Without SMTP nobody could receive the verification link, so sign-up works without it.
        requireVerification: !!env.SMTP_HOST,
        superadminCredentials: {
            identifier: env.SUPERADMIN_USERNAME || 'superadmin',
            password: env.SUPERADMIN_PASSWORD || '',
        },
        cookieOptions: { secret: env.COOKIE_SECRET },
    },
    dbConnectionOptions: {
        type: 'postgres',
        url: env.DATABASE_URL,
        synchronize: false,
        migrations: [path.join(__dirname, './migrations/*.js')],
        logging: false,
    },
    // A test handler: it records payments without charging anyone. See the README.
    paymentOptions: { paymentMethodHandlers: [dummyPaymentHandler] },
    plugins: [
        AssetServerPlugin.init({
            route: 'assets',
            assetUploadDir: path.join(root, 'static/assets'),
            assetUrlPrefix: `${serverUrl}/assets/`,
        }),
        DefaultSchedulerPlugin.init(),
        DefaultJobQueuePlugin.init({ useDatabaseForBuffer: true }),
        DefaultSearchPlugin.init({ bufferUpdates: false, indexStockStatus: true }),
        EmailPlugin.init({
            transport: env.SMTP_HOST
                ? {
                      type: 'smtp',
                      host: env.SMTP_HOST,
                      port: smtpPort,
                      secure: smtpPort === 465,
                      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD || '' } : undefined,
                  }
                : { type: 'none' },
            handlers: defaultEmailHandlers,
            templateLoader: new FileBasedTemplateLoader(path.join(root, 'email-templates')),
            globalTemplateVars: {
                fromAddress: env.EMAIL_FROM || '"Vendure" <noreply@example.com>',
                verifyEmailAddressUrl: `${storefrontUrl}/verify`,
                passwordResetUrl: `${storefrontUrl}/reset-password`,
                changeEmailAddressUrl: `${storefrontUrl}/account/verify-email`,
                adminPasswordResetUrl: `${serverUrl}/dashboard/reset-password`,
            },
        }),
        DashboardPlugin.init({ route: 'dashboard', appDir: path.join(__dirname, 'dashboard') }),
    ],
};
