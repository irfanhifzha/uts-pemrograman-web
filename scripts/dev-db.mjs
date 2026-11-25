#!/usr/bin/env node
/**
 * Menjalankan PostgreSQL lokal tanpa Docker (embedded-postgres).
 * Pemakaian: node scripts/dev-db.mjs start|stop
 * Data disimpan di .pgdata/ (diabaikan git).
 */
import EmbeddedPostgres from 'embedded-postgres';

const PORT = 5433;
const DB_NAME = 'rekampilah';
const TEST_DB_NAME = 'rekampilah_test';

const pg = new EmbeddedPostgres({
  databaseDir: '.pgdata',
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
});

const command = process.argv[2] ?? 'start';

async function start() {
  try {
    await pg.initialise();
  } catch (error) {
    if (!String(error).toLowerCase().includes('already')) {
      // folder data sudah ada → lanjut start
      console.log('[db] initialise dilewati:', String(error).split('\n')[0]);
    }
  }
  await pg.start();
  for (const name of [DB_NAME, TEST_DB_NAME]) {
    try {
      await pg.createDatabase(name);
      console.log(`[db] database dibuat: ${name}`);
    } catch {
      console.log(`[db] database sudah ada: ${name}`);
    }
  }
  console.log(`[db] siap di postgresql://postgres:postgres@localhost:${PORT}/${DB_NAME}`);
  console.log('[db] biarkan proses ini berjalan; tekan Ctrl+C untuk berhenti.');
}

async function stop() {
  await pg.stop();
  console.log('[db] berhenti');
}

if (command === 'stop') {
  await stop();
} else {
  await start();
  process.on('SIGINT', async () => {
    await stop();
    process.exit(0);
  });
}
