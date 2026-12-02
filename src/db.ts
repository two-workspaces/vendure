import { Client } from 'pg';

/** Connects, retrying while Postgres is still starting. */
export async function connect(): Promise<Client> {
    for (let attempt = 1; ; attempt++) {
        const client = new Client({ connectionString: process.env.DATABASE_URL });
        try {
            await client.connect();
            return client;
        } catch (e: any) {
            await client.end().catch(() => undefined);
            if (attempt >= 60) throw e;
            if (attempt % 5 === 1) console.log(`== waiting for Postgres (${e.message || e.code})`);
            await new Promise(r => setTimeout(r, 3000));
        }
    }
}

/** 'new' = empty database, 'started' = a first boot was interrupted, 'done' = ready to serve. */
export async function setupState(client: Client): Promise<'new' | 'started' | 'done'> {
    const has = async (table: string) =>
        (await client.query('select to_regclass($1) as t', [`public.${table}`])).rows[0].t !== null;
    if (await has('railway_setup')) {
        const { rows } = await client.query('select state from railway_setup');
        return rows[0]?.state === 'done' ? 'done' : 'started';
    }
    // A Vendure database this template didn't set up: leave its data alone.
    return (await has('channel')) ? 'done' : 'new';
}
