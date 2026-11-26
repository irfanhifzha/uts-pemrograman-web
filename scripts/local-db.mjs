#!/usr/bin/env node
/**
 * PostgreSQL lokal untuk pengembangan (embedded-postgres, tanpa Docker).
 * Dipakai oleh `scripts/dev-db.mjs` dan `scripts/start-all.mjs`.
 */
import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';

export const PORT = 5433;
export const DB_NAME = 'rekampilah';
export const TEST_DB_NAME = 'rekampilah_test';
export const DATA_DIR = '.pgdata';
export const READY_URL = `postgresql://postgres:postgres@localhost:${PORT}/${DB_NAME}`;

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
});

/** Cek apakah ada server yang menerima koneksi di port tersebut. */
export function isPortOpen(port = PORT) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(1000);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

/**
 * Nyalakan database bila belum berjalan.
 * @returns {Promise<boolean>} true bila proses ini yang menyalakannya.
 */
export async function startDatabase() {
  if (await isPortOpen(PORT)) {
    console.log(`[db] sudah berjalan di ${READY_URL}`);
    console.log('[db] tidak ada yang perlu dilakukan. Hentikan dengan `pnpm db:stop`.');
    return false;
  }

  if (existsSync(join(DATA_DIR, 'PG_VERSION'))) {
    console.log('[db] memakai data yang sudah ada di', DATA_DIR);
  } else {
    await pg.initialise();
  }

  try {
    await pg.start();
  } catch (error) {
    console.error('[db] gagal menyalakan:', String(error).split('\n')[0]);
    console.error('[db] jika ada sisa proses lama, jalankan `pnpm db:stop` lalu ulangi.');
    throw error;
  }

  for (const name of [DB_NAME, TEST_DB_NAME]) {
    try {
      await pg.createDatabase(name);
      console.log(`[db] database dibuat: ${name}`);
    } catch {
      console.log(`[db] database sudah ada: ${name}`);
    }
  }

  console.log(`[db] siap di ${READY_URL}`);
  console.log('[db] biarkan proses ini berjalan; tekan Ctrl+C untuk berhenti.');
  return true;
}

function readPostmasterPid() {
  try {
    const firstLine = readFileSync(join(DATA_DIR, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0];
    const pid = Number(firstLine.trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function killPid(pid) {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(pid), '/f', '/t'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    // proses sudah berhenti
  }
}

export async function stopDatabase() {
  if (!(await isPortOpen(PORT))) {
    console.log('[db] tidak berjalan');
    return;
  }

  // Jalur normal: proses ini yang menyalakan database.
  await pg.stop();

  // Database mungkin dinyalakan terminal lain; hentikan lewat PID di data dir.
  if (await isPortOpen(PORT)) {
    const pid = readPostmasterPid();
    if (pid) killPid(pid);
  }

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline && (await isPortOpen(PORT))) {
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  if (await isPortOpen(PORT)) {
    console.error(`[db] gagal berhenti; masih ada proses di port ${PORT}`);
    process.exitCode = 1;
    return;
  }

  console.log('[db] berhenti');
}
