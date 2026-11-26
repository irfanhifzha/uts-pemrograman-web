import 'dotenv/config';

/**
 * File ini dijalankan sebelum modul test (dan src/app) diimpor, sehingga
 * DATABASE_URL sudah menunjuk database uji saat Prisma Client dibuat.
 */
const testDatabaseUrl = process.env.DATABASE_URL_TEST;

if (!testDatabaseUrl) {
  throw new Error('DATABASE_URL_TEST belum diisi. Salin api/.env.example ke api/.env.');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_ACCESS_SECRET = 'test-access-secret-minimal-32-karakter';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-minimal-32-karakter';
process.env.BCRYPT_COST = '4';
process.env.BYPASS_ORIGIN_CHECK = 'true';
process.env.CORS_ORIGIN = 'http://localhost:3000';
