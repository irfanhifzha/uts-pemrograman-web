#!/usr/bin/env node
/**
 * Satu perintah untuk seluruh lingkungan pengembangan:
 * siapkan .env → nyalakan PostgreSQL → migrate + seed → API + web.
 *
 * Pemakaian (dari root repo):
 *   pnpm start:all
 *
 * Ctrl+C menghentikan API, web, dan database yang dinyalakan oleh perintah ini.
 */
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { isPortOpen, startDatabase, stopDatabase, PORT } from './local-db.mjs';

const API_PORT = 4000;
const WEB_PORT = 3000;
const API_HEALTH = `http://localhost:${API_PORT}/api/v1/health`;

const children = [];
let startedDb = false;
let shuttingDown = false;

/**
 * pnpm di Windows berupa `pnpm.cmd`, yang hanya bisa dijalankan lewat shell.
 * Argumen di script ini tidak mengandung spasi, jadi aman digabung.
 */
function spawnPnpm(args, options = {}) {
  return spawn(`pnpm ${args.join(' ')}`, {
    shell: true,
    detached: process.platform !== 'win32',
    ...options,
  });
}

/** Jalankan perintah pnpm sampai selesai; gagal = hentikan start-all. */
function runPnpm(args, { cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnPnpm(args, { cwd, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`pnpm ${args.join(' ')} gagal (kode ${code})`));
    });
  });
}

/** Jalankan proses jangka panjang dengan awalan log [api]/[web]. */
function runService(label, args) {
  const child = spawnPnpm(args, { stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);

  for (const stream of [child.stdout, child.stderr]) {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) console.log(`[${label}] ${line}`);
    });
  }

  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.error(`[${label}] proses berhenti (kode ${code})`);
    shutdown(code ?? 1);
  });

  return child;
}

function killTree(child) {
  if (!child.pid || child.killed) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  }
}

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log('\n[mulai] menghentikan API dan web...');
  for (const child of children) killTree(child);

  if (startedDb) {
    await stopDatabase();
  } else {
    console.log('[db] dibiarkan berjalan (dinyalakan proses lain)');
  }

  process.exit(code);
}

async function waitForHealth(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(API_HEALTH);
      if (response.ok) return true;
    } catch {
      // API belum siap
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('[mulai] menyiapkan file .env');
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['scripts/setup-env.mjs'], { stdio: 'inherit' });
  child.on('error', reject);
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('setup-env gagal'))));
});

console.log('[mulai] menyalakan PostgreSQL lokal');
startedDb = await startDatabase();

for (const port of [API_PORT, WEB_PORT]) {
  if (await isPortOpen(port)) {
    console.warn(`[mulai] peringatan: port ${port} sudah dipakai proses lain`);
  }
}

/** Client Prisma yang sudah tergenerate; dipakai untuk melewati generate ulang. */
function generatedClientFile() {
  try {
    const require = createRequire(resolve('api', 'package.json'));
    const entry = require.resolve('@prisma/client');
    return join(dirname(entry), '..', '.prisma', 'client', 'index.js');
  } catch {
    return null;
  }
}

const schemaFile = join('api', 'prisma', 'schema.prisma');
const clientFile = generatedClientFile();
const clientOutdated =
  !clientFile ||
  !existsSync(clientFile) ||
  statSync(schemaFile).mtimeMs > statSync(clientFile).mtimeMs;

if (clientOutdated) {
  console.log('[mulai] prisma generate');
  await runPnpm(['exec', 'prisma', 'generate'], { cwd: 'api' });
} else {
  console.log('[mulai] prisma client sudah terbaru, generate dilewati');
}

console.log('[mulai] prisma migrate deploy');
await runPnpm(['exec', 'prisma', 'migrate', 'deploy'], { cwd: 'api' });

console.log('[mulai] prisma db seed');
await runPnpm(['exec', 'prisma', 'db', 'seed'], { cwd: 'api' });

console.log('[mulai] menjalankan API dan web');
runService('api', ['--filter', '@rekampilah/api', 'run', 'dev']);
runService('web', ['--filter', '@rekampilah/web', 'run', 'dev']);

const healthy = await waitForHealth();
if (healthy) {
  console.log('');
  console.log(`[mulai] web  : http://localhost:${WEB_PORT}`);
  console.log(`[mulai] api  : http://localhost:${API_PORT}/api/v1`);
  console.log(`[mulai] db   : postgresql://postgres:postgres@localhost:${PORT}/rekampilah`);
  console.log('[mulai] tekan Ctrl+C untuk menghentikan semuanya');
} else {
  console.error(`[mulai] API belum merespons di ${API_HEALTH}; lihat log [api] di atas`);
  await shutdown(1);
}
