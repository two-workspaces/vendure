import { bootstrapWorker } from '@vendure/core';
import { connect, setupState } from './db';
import { config } from './vendure-config';

async function main() {
    // The Vendure service creates the tables; the worker only reads them.
    const client = await connect();
    while ((await setupState(client)) !== 'done') {
        console.log('== waiting for the Vendure service to finish its first setup');
        await new Promise(r => setTimeout(r, 5000));
    }
    await client.end();
    const worker = await bootstrapWorker(config);
    await worker.startJobQueue();
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
