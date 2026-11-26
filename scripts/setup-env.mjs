#!/usr/bin/env node
/**
 * Menyalin file .env.example menjadi .env bila belum ada.
 * Pemakaian: node scripts/setup-env.mjs (atau `pnpm env:init` dari root).
 */
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const files = [
  ['api/.env.example', 'api/.env'],
  ['web/.env.example', 'web/.env'],
];

for (const [source, target] of files) {
  const sourcePath = resolve(root, source);
  const targetPath = resolve(root, target);

  if (existsSync(targetPath)) {
    console.log(`[env] sudah ada, dilewati: ${target}`);
    continue;
  }

  if (!existsSync(sourcePath)) {
    console.error(`[env] file contoh tidak ditemukan: ${source}`);
    process.exitCode = 1;
    continue;
  }

  copyFileSync(sourcePath, targetPath);
  console.log(`[env] dibuat: ${target}`);
}
