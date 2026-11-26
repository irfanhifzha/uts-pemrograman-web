import 'dotenv/config';
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const TABLES = [
  'refresh_tokens',
  'balance_ledger',
  'deposit_items',
  'deposits',
  'pickups',
  'sorting_records',
  'activities',
  'waste_prices',
  'member_accounts',
  'waste_types',
  'households',
  'users',
];

export default async function setup() {
  const testDatabaseUrl = process.env.DATABASE_URL_TEST;

  if (!testDatabaseUrl) {
    throw new Error('DATABASE_URL_TEST belum diisi. Salin api/.env.example ke api/.env.');
  }

  try {
    execSync('pnpm exec prisma migrate deploy', {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    });
  } catch {
    throw new Error(
      'Gagal menyiapkan database uji. Pastikan PostgreSQL lokal hidup (`pnpm db:start` dari root repo).',
    );
  }

  process.env.DATABASE_URL = testDatabaseUrl;
  const prisma = new PrismaClient();

  try {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${TABLES.map((table) => `"${table}"`).join(', ')} RESTART IDENTITY CASCADE`,
    );
  } finally {
    await prisma.$disconnect();
  }
}
