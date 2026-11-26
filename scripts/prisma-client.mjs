import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

export const schemaFile = join('api', 'prisma', 'schema.prisma');

/** Lokasi client Prisma hasil generate, atau null bila belum bisa diresolusi. */
export function generatedClientFile() {
  try {
    const require = createRequire(resolve('api', 'package.json'));
    const entry = require.resolve('@prisma/client');
    // .../node_modules/@prisma/client/default.js → .../node_modules/.prisma/client/index.js
    return join(dirname(entry), '..', '..', '.prisma', 'client', 'index.js');
  } catch {
    return null;
  }
}

/**
 * true bila client belum ada atau schema.prisma lebih baru dari client.
 * Generate ulang saat client sudah terbaru memicu EPERM di Windows bila API
 * sedang berjalan dan memegang DLL query engine.
 */
export function isPrismaClientOutdated() {
  const clientFile = generatedClientFile();
  if (!clientFile || !existsSync(clientFile)) return true;
  return statSync(schemaFile).mtimeMs > statSync(clientFile).mtimeMs;
}
