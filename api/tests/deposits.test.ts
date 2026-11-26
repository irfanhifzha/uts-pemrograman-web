import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { API, balanceOf, createFixtures, login, resetDatabase } from './helpers';

type Fixtures = Awaited<ReturnType<typeof createFixtures>>;

let fx: Fixtures;
let petugasCookie: string;
let adminCookie: string;

beforeEach(async () => {
  await resetDatabase();
  fx = await createFixtures();
  petugasCookie = (await login(fx.petugas.email)).cookie;
  adminCookie = (await login(fx.admin.email)).cookie;
});

function depositPayload(
  nasabahId: string,
  items: { wasteTypeId: string; weightKg: number }[],
) {
  return { nasabahId, items };
}

async function createDeposit(items = [
  { wasteTypeId: fx.pet.id, weightKg: 2.5 },
  { wasteTypeId: fx.kardus.id, weightKg: 1.2 },
]) {
  const response = await request(app)
    .post(`${API}/deposits`)
    .set('Cookie', petugasCookie)
    .send(depositPayload(fx.nasabah.id, items));

  expect(response.status).toBe(201);
  return response.body.data as { id: string; code: string; totalWeightGram: number; estimatedValue: number };
}

describe('POST /deposits', () => {
  it('mencatat setoran, menambah saldo, dan menulis satu kredit ledger', async () => {
    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(
        depositPayload(fx.nasabah.id, [
          { wasteTypeId: fx.pet.id, weightKg: 2.5 },
          { wasteTypeId: fx.kardus.id, weightKg: 1.2 },
        ]),
      );

    expect(response.status).toBe(201);
    expect(response.body.data.totalWeightGram).toBe(3700);
    expect(response.body.data.totalWeightKg).toBe('3.70');
    expect(response.body.data.estimatedValue).toBe(14_250);
    expect(response.body.data.code).toMatch(/^DEP-\d{8}-\d{4}$/);

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(3700n);

    const ledger = await prisma.balanceLedger.findMany({ where: { accountId: account.id } });
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      direction: 'CREDIT',
      weightDeltaGram: 3700n,
      weightAfterGram: 3700n,
      refType: 'DEPOSIT',
      refId: response.body.data.id,
    });
  });

  it('menolak jenis sampah duplikat dalam satu setoran', async () => {
    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(
        depositPayload(fx.nasabah.id, [
          { wasteTypeId: fx.pet.id, weightKg: 1 },
          { wasteTypeId: fx.pet.id, weightKg: 2 },
        ]),
      );

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('menolak berat di bawah batas minimum', async () => {
    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(depositPayload(fx.nasabah.id, [{ wasteTypeId: fx.pet.id, weightKg: 0.05 }]));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('menolak nasabah mencatat setoran sendiri', async () => {
    const nasabahCookie = (await login(fx.nasabah.email)).cookie;

    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', nasabahCookie)
      .send(depositPayload(fx.nasabah.id, [{ wasteTypeId: fx.pet.id, weightKg: 1 }]));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('menolak 422 bila harga acuan belum tersedia', async () => {
    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(depositPayload(fx.nasabah.id, [{ wasteTypeId: fx.tanpaHarga.id, weightKg: 1 }]));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('BUSINESS_RULE');
  });

  it('menolak nasabahId yang bukan cuid', async () => {
    const response = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(depositPayload('tidak-ada', [{ wasteTypeId: fx.pet.id, weightKg: 1 }]));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /deposits/:id/void', () => {
  it('admin membatalkan setoran: saldo berkurang dan debit ledger tercatat', async () => {
    const deposit = await createDeposit();
    const response = await request(app)
      .post(`${API}/deposits/${deposit.id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Salah input berat' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('VOID');
    expect(response.body.data.balanceAfterGram).toBe(0);

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(0n);

    const ledger = await prisma.balanceLedger.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(ledger).toHaveLength(2);
    expect(ledger[1]).toMatchObject({
      direction: 'DEBIT',
      weightDeltaGram: 3700n,
      weightAfterGram: 0n,
      refType: 'DEPOSIT_VOID',
    });
  });

  it('menolak void kedua dengan 409', async () => {
    const deposit = await createDeposit();

    await request(app)
      .post(`${API}/deposits/${deposit.id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Salah input berat' });

    const second = await request(app)
      .post(`${API}/deposits/${deposit.id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Salah input berat lagi' });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CONFLICT');
  });

  it('petugas lain tidak dapat membatalkan setoran orang lain', async () => {
    const deposit = await createDeposit();
    const otherCookie = (await login(fx.petugasLain.email)).cookie;

    const response = await request(app)
      .post(`${API}/deposits/${deposit.id}/void`)
      .set('Cookie', otherCookie)
      .send({ reason: 'Bukan setoran saya' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('menolak 422 bila saldo nasabah tidak mencukupi', async () => {
    const deposit = await createDeposit();
    const account = await balanceOf(fx.nasabah);

    await prisma.memberAccount.update({ where: { id: account.id }, data: { balanceGram: 1000n } });

    const response = await request(app)
      .post(`${API}/deposits/${deposit.id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Saldo sudah terpakai' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('BUSINESS_RULE');

    const stillConfirmed = await prisma.deposit.findUniqueOrThrow({ where: { id: deposit.id } });
    expect(stillConfirmed.status).toBe('CONFIRMED');
  });
});

describe('akses setoran dan saldo nasabah', () => {
  it('nasabah hanya melihat setorannya sendiri', async () => {
    const ownDeposit = await createDeposit();
    const otherDeposit = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send(depositPayload(fx.nasabahLain.id, [{ wasteTypeId: fx.pet.id, weightKg: 1 }]));

    expect(otherDeposit.status).toBe(201);
    const nasabahCookie = (await login(fx.nasabah.email)).cookie;

    const forbiddenDetail = await request(app)
      .get(`${API}/deposits/${otherDeposit.body.data.id}`)
      .set('Cookie', nasabahCookie);
    expect(forbiddenDetail.status).toBe(404);

    const ownDetail = await request(app)
      .get(`${API}/deposits/${ownDeposit.id}`)
      .set('Cookie', nasabahCookie);
    expect(ownDetail.status).toBe(200);

    const list = await request(app).get(`${API}/deposits`).set('Cookie', nasabahCookie);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].id).toBe(ownDeposit.id);
  });

  it('menampilkan saldo dan mutasi nasabah di /me', async () => {
    await createDeposit();
    const nasabahCookie = (await login(fx.nasabah.email)).cookie;

    const balance = await request(app).get(`${API}/me/balance`).set('Cookie', nasabahCookie);
    expect(balance.status).toBe(200);
    expect(balance.body.data).toMatchObject({
      balanceGram: 3700,
      totalDepositedGram: 3700,
      estimatedTotalValue: 14_250,
      depositCount: 1,
    });

    const ledger = await request(app).get(`${API}/me/ledger`).set('Cookie', nasabahCookie);
    expect(ledger.status).toBe(200);
    expect(ledger.body.data).toHaveLength(1);
    expect(ledger.body.data[0]).toMatchObject({ direction: 'CREDIT', weightDeltaGram: 3700 });
  });
});
