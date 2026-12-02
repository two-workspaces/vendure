import { bootstrap, JobQueueService, runMigrations } from '@vendure/core';
import { populate } from '@vendure/core/cli';
import path from 'path';
import { connect, setupState } from './db';
import { config } from './vendure-config';

const seedDir = path.join(__dirname, '../seed');

/** First boot: schema, then Vendure's initial data (and its demo products), then the marker. */
async function firstBoot() {
    const client = await connect();
    try {
        const state = await setupState(client);
        if (state === 'done') return;
        if (state === 'started') {
            // The server never listens publicly before setup is done, so nothing here is anyone's data.
            console.log('== the first setup was interrupted; starting it again');
            await client.query('drop schema public cascade; create schema public');
        }
        await client.query('create table railway_setup (state text not null)');
        await client.query("insert into railway_setup values ('started')");
        await runMigrations(config);
        const demo = process.env.VENDURE_SEED_DEMO !== 'false';
        console.log(`== setting up the shop ${demo ? 'with demo products' : 'without products'}`);
        const app = await populate(
            async () => {
                const a = await bootstrap({
                    ...config,
                    // Not reachable from outside until setup is done.
                    apiOptions: { ...config.apiOptions, port: 3999, hostname: '127.0.0.1' },
                    importExportOptions: { importAssetsDir: path.join(seedDir, 'images') },
                });
                await a.get(JobQueueService).start();
                return a;
            },
            path.join(seedDir, 'initial-data.json'),
            demo ? path.join(seedDir, 'products.csv') : undefined,
        );
        // Let the collection and search-index jobs finish before closing.
        for (let i = 0; i < 60; i++) {
            await new Promise(r => setTimeout(r, 2000));
            const { rows } = await client.query(
                "select count(*)::int as n from job_record where state in ('PENDING','RUNNING','RETRYING')",
            );
            if (rows[0].n === 0 && i > 1) break;
        }
        await app.close();
        await client.query("update railway_setup set state = 'done'");
        console.log('== setup done');
    } finally {
        await client.end();
    }
}

async function main() {
    await firstBoot();
    await runMigrations(config);
    await bootstrap(config);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
