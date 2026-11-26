import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Role, User, WasteCategory } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { clearPublicStatsCache } from '../src/services/public.service';

export const API = '/api/v1';
export const PASSWORD = 'Password123';

let sequence = 0;

function uniqueEmail(prefix: string) {
  sequence += 1;
  return `${prefix}-${sequence}@test.local`;
}

/** Kosongkan seluruh tabel agar tiap test mulai dari kondisi bersih. */
export async function resetDatabase() {
  clearPublicStatsCache();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "refresh_tokens", "balance_ledger", "deposit_items", "deposits", "pickups", ' +
      '"sorting_records", "activities", "waste_prices", "member_accounts", "waste_types", ' +
      '"households", "users" RESTART IDENTITY CASCADE',
  );
}

export async function createUser(input: { role?: Role; name?: string; status?: 'ACTIVE' | 'INACTIVE' } = {}) {
  const role = input.role ?? 'NASABAH';
  const email = uniqueEmail(role.toLowerCase());
  const passwordHash = await bcrypt.hash(PASSWORD, 4);

  const user = await prisma.user.create({
    data: {
      name: input.name ?? `Pengguna ${role}`,
      email,
      passwordHash,
      role,
      status: input.status ?? 'ACTIVE',
      ...(role === 'NASABAH' ? { memberCode: `BS-TEST-${String(sequence).padStart(4, '0')}` } : {}),
    },
  });

  await prisma.memberAccount.create({ data: { userId: user.id, balanceGram: 0n } });
  return user;
}

export async function login(email: string, password = PASSWORD) {
  const response = await request(app).post(`${API}/auth/login`).send({ email, password });

  if (response.status !== 200) {
    throw new Error(`Login gagal (${response.status}): ${JSON.stringify(response.body)}`);
  }

  const cookies = (response.headers['set-cookie'] ?? []) as unknown as string[];
  return { cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '), response };
}

async function createWasteType(
  code: string,
  name: string,
  category: WasteCategory,
  pricePerKg?: number,
) {
  const wasteType = await prisma.wasteType.create({ data: { code, name, category } });

  if (pricePerKg !== undefined) {
    await prisma.wastePrice.create({
      data: { wasteTypeId: wasteType.id, pricePerKg: BigInt(pricePerKg), effectiveFrom: new Date() },
    });
  }

  return wasteType;
}

export async function createFixtures() {
  const admin = await createUser({ role: 'ADMIN', name: 'Admin Uji' });
  const petugas = await createUser({ role: 'PETUGAS', name: 'Petugas Satu' });
  const petugasLain = await createUser({ role: 'PETUGAS', name: 'Petugas Dua' });
  const nasabah = await createUser({ role: 'NASABAH', name: 'Nasabah Satu' });
  const nasabahLain = await createUser({ role: 'NASABAH', name: 'Nasabah Dua' });

  const pet = await createWasteType('PET-UJI', 'Botol PET Uji', 'PLASTIK', 4500);
  const kardus = await createWasteType('KARDUS-UJI', 'Kardus Uji', 'KERTAS', 2500);
  const tanpaHarga = await createWasteType('KACA-UJI', 'Kaca Uji', 'KACA');

  return { admin, petugas, petugasLain, nasabah, nasabahLain, pet, kardus, tanpaHarga };
}

export async function balanceOf(user: User) {
  const account = await prisma.memberAccount.findUniqueOrThrow({ where: { userId: user.id } });
  return account;
}

export function isoDate(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}
