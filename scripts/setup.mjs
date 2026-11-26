#!/usr/bin/env node
/**
 * Setup sekali jalan: install dependensi → siapkan .env → nyalakan database →
 * prisma generate + migrate → seed.
 *
 * Pemakaian (dari root repo):
 *   pnpm run setup
 *
 * `setup` adalah perintah bawaan pnpm, jadi harus lewat `pnpm run setup`.
 * Bila database belum berjalan, script ini mematikannya lagi setelah selesai;
 * `pnpm start:all` akan menyalakannya kembali.
 */
import { spawn } from 'node:child_process';
import { isPrismaClientOutdated } from './prisma-client.mjs';
import { isPortOpen, startDatabase, stopDatabase, PORT } from './local-db.mjs';
import { runPnpm } from './pnpm-cli.mjs';

function runNode(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`node ${args.join(' ')} gagal (kode ${code})`));
    });
  });
}

const dbWasRunning = await isPortOpen(PORT);

console.log('[setup] 1/5 pnpm install');
await runPnpm(['install']);

console.log('[setup] 2/5 menyiapkan file .env');
await runNode(['scripts/setup-env.mjs']);

console.log('[setup] 3/5 menyalakan PostgreSQL lokal');
await startDatabase();

console.log('[setup] 4/5 prisma generate + migrate deploy');
if (isPrismaClientOutdated()) {
  await runPnpm(['exec', 'prisma', 'generate'], { cwd: 'api' });
} else {
  console.log('[setup] prisma client sudah terbaru, generate dilewati');
}
await runPnpm(['exec', 'prisma', 'migrate', 'deploy'], { cwd: 'api' });

console.log('[setup] 5/5 seed data demo');
await runPnpm(['exec', 'prisma', 'db', 'seed'], { cwd: 'api' });

if (!dbWasRunning) {
  await stopDatabase();
}

console.log('');
console.log('[setup] selesai.');
if (!dbWasRunning) {
  console.log('[setup] database dimatikan lagi; `pnpm start:all` akan menyalakannya.');
}
console.log('[setup] jalankan `pnpm start:all` untuk membuka web + API.');
