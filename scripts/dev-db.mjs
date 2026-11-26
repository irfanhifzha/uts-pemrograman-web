#!/usr/bin/env node
/**
 * Menjalankan PostgreSQL lokal tanpa Docker (embedded-postgres).
 * Pemakaian: node scripts/dev-db.mjs start|stop
 * Data disimpan di .pgdata/ (diabaikan git).
 */
import { startDatabase, stopDatabase } from './local-db.mjs';

const command = process.argv[2] ?? 'start';

if (command === 'stop') {
  await stopDatabase();
} else {
  const startedHere = await startDatabase();

  if (startedHere) {
    process.on('SIGINT', async () => {
      await stopDatabase();
      process.exit(0);
    });
  }
}
