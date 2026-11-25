import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PASSWORD = process.env.SEED_PASSWORD ?? 'Password123';
const BCRYPT_COST = Number(process.env.BCRYPT_COST ?? 12);

type WasteSeed = {
  code: string;
  name: string;
  category: 'PLASTIK' | 'KERTAS' | 'LOGAM' | 'KACA' | 'ORGANIK' | 'LAINNYA';
  price: number;
};

const WASTE_TYPES: WasteSeed[] = [
  { code: 'PET', name: 'Botol PET', category: 'PLASTIK', price: 4500 },
  { code: 'KARDUS', name: 'Kardus', category: 'KERTAS', price: 2500 },
  { code: 'KALENG', name: 'Kaleng Aluminium', category: 'LOGAM', price: 12000 },
  { code: 'KACA', name: 'Botol Kaca', category: 'KACA', price: 1000 },
  { code: 'PLASTIK-KERAS', name: 'Plastik Keras', category: 'PLASTIK', price: 3000 },
  { code: 'HVS', name: 'Kertas HVS', category: 'KERTAS', price: 2000 },
  { code: 'BESI', name: 'Besi Tua', category: 'LOGAM', price: 4000 },
  { code: 'JELANTAH', name: 'Minyak Jelantah', category: 'LAINNYA', price: 5000 },
];

const NASABAH = [
  { name: 'Siti Aminah', email: 'nasabah1@rekampilah.id', rt: '03', address: 'Jl. Melati No. 12', active: true },
  { name: 'Budi Santoso', email: 'nasabah2@rekampilah.id', rt: '03', address: 'Jl. Melati No. 18', active: true },
  { name: 'Ningsih Kartika', email: 'nasabah3@rekampilah.id', rt: '04', address: 'Jl. Kenanga No. 5', active: true },
  { name: 'Ahmad Fauzi', email: 'nasabah4@rekampilah.id', rt: '04', address: 'Jl. Kenanga No. 9', active: true },
  { name: 'Rukmini', email: 'nasabah5@rekampilah.id', rt: '05', address: 'Jl. Anggrek No. 2', active: true },
  { name: 'Dedi Mulyana', email: 'nasabah6@rekampilah.id', rt: '05', address: 'Jl. Anggrek No. 7', active: true },
  { name: 'Wati Suryani', email: 'nasabah7@rekampilah.id', rt: '03', address: 'Jl. Melati No. 24', active: true },
  { name: 'Hendra Gunawan', email: 'nasabah8@rekampilah.id', rt: '04', address: 'Jl. Kenanga No. 15', active: false },
];

const HOUSEHOLDS = [
  { headName: 'Siti Aminah', memberCount: 4, address: 'Jl. Melati No. 12', rt: '03' },
  { headName: 'Budi Santoso', memberCount: 3, address: 'Jl. Melati No. 18', rt: '03' },
  { headName: 'Ningsih Kartika', memberCount: 5, address: 'Jl. Kenanga No. 5', rt: '04' },
  { headName: 'Ahmad Fauzi', memberCount: 2, address: 'Jl. Kenanga No. 9', rt: '04' },
  { headName: 'Rukmini', memberCount: 6, address: 'Jl. Anggrek No. 2', rt: '05' },
  { headName: 'Dedi Mulyana', memberCount: 3, address: 'Jl. Anggrek No. 7', rt: '05' },
];

async function seedUsers() {
  const passwordHash = await bcrypt.hash(PASSWORD, BCRYPT_COST);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@rekampilah.id' },
    update: {},
    create: {
      name: 'Admin RW 07',
      email: 'admin@rekampilah.id',
      passwordHash,
      role: 'ADMIN',
      phone: '081200000001',
    },
  });

  const petugas1 = await prisma.user.upsert({
    where: { email: 'petugas1@rekampilah.id' },
    update: {},
    create: {
      name: 'Budi (Petugas)',
      email: 'petugas1@rekampilah.id',
      passwordHash,
      role: 'PETUGAS',
      phone: '081200000002',
    },
  });

  const petugas2 = await prisma.user.upsert({
    where: { email: 'petugas2@rekampilah.id' },
    update: {},
    create: {
      name: 'Rina (Petugas)',
      email: 'petugas2@rekampilah.id',
      passwordHash,
      role: 'PETUGAS',
      phone: '081200000003',
    },
  });

  const usedCodes = new Set(
    (
      await prisma.user.findMany({
        where: { memberCode: { not: null } },
        select: { memberCode: true, email: true },
      })
    )
      .filter((row) => !NASABAH.some((item) => item.email === row.email))
      .map((row) => row.memberCode!),
  );

  const nasabah = [];
  for (const [index, item] of NASABAH.entries()) {
    let sequence = index + 1;
    let memberCode = `BS-2026-${String(sequence).padStart(4, '0')}`;
    while (usedCodes.has(memberCode)) {
      sequence += 1;
      memberCode = `BS-2026-${String(sequence).padStart(4, '0')}`;
    }
    usedCodes.add(memberCode);

    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: {},
      create: {
        name: item.name,
        email: item.email,
        passwordHash,
        role: 'NASABAH',
        status: item.active ? 'ACTIVE' : 'INACTIVE',
        memberCode,
        address: item.address,
        rt: item.rt,
        rw: '07',
        phone: `0812000001${String(index).padStart(2, '0')}`,
      },
    });

    await prisma.memberAccount.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, balanceGram: 0n },
    });

    nasabah.push(user);
  }

  return { admin, petugas: [petugas1, petugas2], nasabah };
}

async function seedWaste() {
  const types = [];
  for (const item of WASTE_TYPES) {
    const type = await prisma.wasteType.upsert({
      where: { code: item.code },
      update: { name: item.name, category: item.category },
      create: {
        code: item.code,
        name: item.name,
        category: item.category,
        description: `Sampah ${item.name.toLowerCase()} yang diterima bank sampah`,
      },
    });

    for (const [price, effectiveFrom] of [
      [Math.round(item.price * 0.9), new Date('2026-01-01T00:00:00.000Z')],
      [item.price, new Date('2026-07-01T00:00:00.000Z')],
    ] as const) {
      await prisma.wastePrice.upsert({
        where: { wasteTypeId_effectiveFrom: { wasteTypeId: type.id, effectiveFrom } },
        update: { pricePerKg: BigInt(price) },
        create: { wasteTypeId: type.id, pricePerKg: BigInt(price), effectiveFrom },
      });
    }

    types.push({ ...type, price: item.price });
  }
  return types;
}

async function seedHouseholds(recordedById: string) {
  const households = [];
  for (const item of HOUSEHOLDS) {
    const household = await prisma.household.upsert({
      where: { headName_rt_rw: { headName: item.headName, rt: item.rt, rw: '07' } },
      update: {},
      create: { ...item, rw: '07', kelurahan: 'Cipamokalan' },
    });

    const periods = [
      { period: '2026-08', organic: 21780, inorganic: 17560, residue: 6881, isSorting: true },
      { period: '2026-09', organic: 15734, inorganic: 10783, residue: 4850, isSorting: true },
      { period: '2026-11', organic: 2908, inorganic: 2556, residue: 1657, isSorting: true },
    ];

    for (const record of periods) {
      await prisma.sortingRecord.upsert({
        where: { householdId_period: { householdId: household.id, period: record.period } },
        update: {},
        create: {
          householdId: household.id,
          period: record.period,
          isSorting: record.isSorting,
          organicGram: BigInt(record.organic),
          inorganicGram: BigInt(record.inorganic),
          residueGram: BigInt(record.residue),
          recordedById,
        },
      });
    }

    households.push(household);
  }
  return households;
}

async function createDeposit(params: {
  nasabahId: string;
  officerId: string;
  date: Date;
  sequence: number;
  items: { code: string; kg: number; price: number }[];
}) {
  const { nasabahId, officerId, date, sequence, items } = params;

  return prisma.$transaction(async (tx) => {
    const prepared = items.map((item) => {
      const weightGram = Math.round(item.kg * 1000);
      return {
        wasteTypeId: item.code,
        weightGram: BigInt(weightGram),
        unitPricePerKg: BigInt(item.price),
        estimatedSubtotal: BigInt(Math.round((weightGram * item.price) / 1000)),
      };
    });

    const totalGram = prepared.reduce((sum, item) => sum + Number(item.weightGram), 0);
    const totalValue = prepared.reduce((sum, item) => sum + Number(item.estimatedSubtotal), 0);

    const code = `DEP-${date.toISOString().slice(0, 10).replace(/-/g, '')}-${String(sequence).padStart(4, '0')}`;

    const deposit = await tx.deposit.create({
      data: {
        code,
        nasabahId,
        officerId,
        depositedAt: date,
        totalWeightGram: BigInt(totalGram),
        estimatedValue: BigInt(totalValue),
        items: { create: prepared },
      },
    });

    const rows = await tx.$queryRaw<{ id: string; balanceGram: bigint }[]>`
      SELECT id, "balanceGram" FROM "member_accounts" WHERE "userId" = ${nasabahId} FOR UPDATE
    `;
    const account = rows[0]!;
    const balanceAfter = account.balanceGram + BigInt(totalGram);

    await tx.memberAccount.update({ where: { id: account.id }, data: { balanceGram: balanceAfter } });
    await tx.balanceLedger.create({
      data: {
        accountId: account.id,
        direction: 'CREDIT',
        weightDeltaGram: BigInt(totalGram),
        weightAfterGram: balanceAfter,
        refType: 'DEPOSIT',
        refId: deposit.id,
        note: `Setoran ${code}`,
      },
    });

    return deposit;
  });
}

async function seedDeposits(
  nasabah: { id: string }[],
  officers: { id: string }[],
  types: { id: string; code: string; price: number }[],
) {
  const existing = await prisma.deposit.count();
  if (existing > 0) {
    console.log('[seed] setoran sudah ada, dilewati');
    return;
  }

  const pick = (code: string) => types.find((type) => type.code === code)!;
  const plan = [
    { n: 0, items: [['PET', 2.5], ['KARDUS', 1.2]] },
    { n: 1, items: [['KARDUS', 4.0]] },
    { n: 2, items: [['KALENG', 0.8], ['BESI', 2.0]] },
    { n: 3, items: [['PET', 3.1], ['KACA', 2.4]] },
    { n: 4, items: [['JELANTAH', 1.5]] },
    { n: 5, items: [['HVS', 3.3], ['KARDUS', 2.7]] },
    { n: 6, items: [['PLASTIK-KERAS', 2.2]] },
    { n: 7, items: [['PET', 1.8], ['KALENG', 0.6]] },
    { n: 0, items: [['KARDUS', 5.5]] },
    { n: 1, items: [['PET', 2.0], ['HVS', 1.1]] },
    { n: 2, items: [['BESI', 3.4]] },
    { n: 3, items: [['KACA', 4.8]] },
    { n: 4, items: [['PET', 2.9], ['KARDUS', 1.6]] },
    { n: 5, items: [['JELANTAH', 2.1]] },
    { n: 6, items: [['KALENG', 1.2], ['BESI', 1.1]] },
    { n: 7, items: [['PLASTIK-KERAS', 1.7], ['HVS', 0.9]] },
    { n: 0, items: [['PET', 3.6]] },
    { n: 2, items: [['KARDUS', 2.8], ['KACA', 1.3]] },
    { n: 4, items: [['HVS', 2.4]] },
    { n: 6, items: [['PET', 1.4], ['JELANTAH', 0.8]] },
  ] as const;

  const created = [];
  for (const [index, entry] of plan.entries()) {
    const date = new Date(`2026-11-${String(index + 1).padStart(2, '0')}T09:30:00.000Z`);
    const items = entry.items.map(([code, kg]) => {
      const type = pick(code);
      return { code: type.id, kg, price: type.price };
    });

    created.push(
      await createDeposit({
        nasabahId: nasabah[entry.n]!.id,
        officerId: officers[index % officers.length]!.id,
        date,
        sequence: index + 1,
        items,
      }),
    );
  }

  // Satu setoran dibatalkan (VOID) untuk menguji laporan & saldo.
  const voidTarget = created[19]!;
  const nasabahRow = await prisma.deposit.findUniqueOrThrow({ where: { id: voidTarget.id } });
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } });

  await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; balanceGram: bigint }[]>`
      SELECT id, "balanceGram" FROM "member_accounts" WHERE "userId" = ${nasabahRow.nasabahId} FOR UPDATE
    `;
    const account = rows[0]!;
    const balanceAfter = account.balanceGram - nasabahRow.totalWeightGram;

    await tx.memberAccount.update({ where: { id: account.id }, data: { balanceGram: balanceAfter } });
    await tx.balanceLedger.create({
      data: {
        accountId: account.id,
        direction: 'DEBIT',
        weightDeltaGram: nasabahRow.totalWeightGram,
        weightAfterGram: balanceAfter,
        refType: 'DEPOSIT_VOID',
        refId: nasabahRow.id,
        note: `Void setoran ${nasabahRow.code}: salah input berat`,
      },
    });
    await tx.deposit.update({
      where: { id: nasabahRow.id },
      data: {
        status: 'VOID',
        voidReason: 'Salah input berat saat penimbangan',
        voidedById: admin.id,
        voidedAt: new Date(),
      },
    });
  });

  console.log(`[seed] ${created.length} setoran dibuat (1 VOID)`);
}

async function seedPickups(nasabah: { id: string }[], officers: { id: string }[]) {
  const existing = await prisma.pickup.count();
  if (existing > 0) {
    console.log('[seed] penjemputan sudah ada, dilewati');
    return;
  }

  const base = new Date('2026-11-20T08:00:00.000Z');
  const rows = [
    { status: 'PENDING' as const, window: 'PAGI', note: 'Sampah di teras, pagar hijau' },
    { status: 'PENDING' as const, window: 'SORE', note: 'Mohon setelah jam 15.00' },
    { status: 'APPROVED' as const, window: 'SIANG', note: 'Ada kardus banyak' },
    { status: 'APPROVED' as const, window: 'PAGI', note: null },
    { status: 'REJECTED' as const, window: 'SIANG', note: null },
    { status: 'CANCELED' as const, window: 'SORE', note: null },
  ];

  for (const [index, row] of rows.entries()) {
    await prisma.pickup.create({
      data: {
        code: `PU-20261120-${String(index + 1).padStart(4, '0')}`,
        nasabahId: nasabah[index % nasabah.length]!.id,
        requestedDate: new Date(base.getTime() + index * 86400000),
        timeWindow: row.window,
        address: 'Jl. Melati No. 12, RT 03 RW 07',
        note: row.note,
        estimatedWeightGram: BigInt((index + 1) * 1500),
        status: row.status,
        ...(row.status === 'APPROVED'
          ? { officerId: officers[index % officers.length]!.id, scheduledAt: new Date(base.getTime() + index * 86400000) }
          : {}),
        ...(row.status === 'REJECTED'
          ? { rejectionReason: 'Petugas tidak tersedia pada tanggal tersebut' }
          : {}),
      },
    });
  }

  console.log(`[seed] ${rows.length} penjemputan dibuat`);
}

async function seedActivities(petugas: { id: string }[], adminId: string) {
  const existing = await prisma.activity.count();
  if (existing > 0) {
    console.log('[seed] kegiatan sudah ada, dilewati');
    return;
  }

  const rows = [
    ['SOSIALISASI', 'Sosialisasi pilah sampah dari rumah', 'Pertemuan dengan 12 ibu-ibu PKK membahas pemilahan organik dan anorganik.', 12, 'orang'],
    ['PENDATAAN', 'Pendataan rumah RT 03', 'Mendata 6 rumah dan mencatat volume sampah harian.', 6, 'rumah'],
    ['PENDAMPINGAN', 'Pendampingan pembuatan bank sampah galon', 'Membantu merakit 3 tong galon bekas menjadi tempat pemilahan.', 3, 'unit'],
    ['KOORDINASI', 'Koordinasi dengan ketua RW', 'Menyepakati jadwal penjemputan mingguan dan penanggung jawab.', 1, 'kegiatan'],
    ['PELATIHAN', 'Pelatihan pengomposan sederhana', 'Praktik membuat kompos dari sisa dapur dengan ember tumpuk.', 8, 'orang'],
    ['SOSIALISASI', 'Sosialisasi ke sekolah dasar', 'Menjelaskan jenis sampah dan praktik memilah kepada siswa kelas 4.', 30, 'siswa'],
    ['PENDATAAN', 'Audit sampah rumah tangga', 'Menimbang sampah 3 hari berturut-turut pada 4 rumah sampel.', 4, 'rumah'],
    ['PENDAMPINGAN', 'Pendampingan pencatatan setoran', 'Melatih kader mencatat setoran warga di buku dan aplikasi.', 2, 'kader'],
    ['KOORDINASI', 'Rapat evaluasi bulanan', 'Mengevaluasi capaian penurunan residu dan kendala lapangan.', 5, 'orang'],
    ['LAINNYA', 'Pembuatan papan informasi RW', 'Memasang papan jadwal pemilahan dan penjemputan di balai RW.', 1, 'papan'],
  ] as const;

  for (const [index, row] of rows.entries()) {
    await prisma.activity.create({
      data: {
        userId: index % 4 === 3 ? adminId : petugas[index % petugas.length]!.id,
        date: new Date(`2026-11-${String(index + 2).padStart(2, '0')}T02:00:00.000Z`),
        category: row[0],
        title: row[1],
        description: row[2],
        quantity: row[3],
        unit: row[4],
        evidenceUrl: `https://www.instagram.com/p/contoh-${index + 1}`,
      },
    });
  }

  console.log(`[seed] ${rows.length} kegiatan dibuat`);
}

async function main() {
  console.log('[seed] mulai...');
  const { admin, petugas, nasabah } = await seedUsers();
  const types = await seedWaste();
  await seedHouseholds(petugas[0]!.id);
  await seedDeposits(nasabah, petugas, types);
  await seedPickups(nasabah, petugas);
  await seedActivities(petugas, admin.id);

  const totals = await prisma.memberAccount.findMany({ select: { balanceGram: true } });
  const sum = totals.reduce((acc, row) => acc + Number(row.balanceGram), 0);
  console.log(`[seed] selesai. Total saldo ${sum} gram (${(sum / 1000).toFixed(2)} kg)`);
  console.log(`[seed] akun: admin@rekampilah.id / petugas1@rekampilah.id / nasabah1@rekampilah.id`);
  console.log(`[seed] kata sandi: ${PASSWORD}`);
}

main()
  .catch((error) => {
    console.error('[seed] gagal:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
