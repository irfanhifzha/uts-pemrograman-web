import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { API, balanceOf, createFixtures, isoDate, login, resetDatabase } from './helpers';

type Fixtures = Awaited<ReturnType<typeof createFixtures>>;

let fx: Fixtures;
let nasabahCookie: string;
let petugasCookie: string;

beforeEach(async () => {
  await resetDatabase();
  fx = await createFixtures();
  nasabahCookie = (await login(fx.nasabah.email)).cookie;
  petugasCookie = (await login(fx.petugas.email)).cookie;
});

function pickupPayload(overrides: Record<string, unknown> = {}) {
  return {
    requestedDate: isoDate(1),
    timeWindow: 'PAGI',
    address: 'Jl. Melati No. 12, RT 03',
    note: 'Sampah sudah dipilah',
    estimatedWeightKg: 2,
    ...overrides,
  };
}

async function createPickup(cookie = nasabahCookie) {
  const response = await request(app)
    .post(`${API}/pickups`)
    .set('Cookie', cookie)
    .send(pickupPayload());

  expect(response.status).toBe(201);
  return response.body.data as { id: string; code: string; status: string };
}

async function approvePickup(id: string) {
  const response = await request(app)
    .post(`${API}/pickups/${id}/approve`)
    .set('Cookie', petugasCookie)
    .send({ scheduledAt: new Date(Date.now() + 3_600_000).toISOString() });

  expect(response.status).toBe(200);
  return response.body.data;
}

function completePayload() {
  return {
    items: [
      { wasteTypeId: fx.pet.id, weightKg: 2 },
      { wasteTypeId: fx.kardus.id, weightKg: 0.5 },
    ],
  };
}

describe('POST /pickups', () => {
  it('nasabah mengajukan penjemputan berstatus PENDING', async () => {
    const response = await request(app)
      .post(`${API}/pickups`)
      .set('Cookie', nasabahCookie)
      .send(pickupPayload());

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('PENDING');
    expect(response.body.data.code).toMatch(/^PU-\d{8}-\d{4}$/);
    expect(response.body.data.estimatedWeightGram).toBe(2000);

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(0n);
  });

  it('menolak tanggal sebelum hari ini', async () => {
    const response = await request(app)
      .post(`${API}/pickups`)
      .set('Cookie', nasabahCookie)
      .send(pickupPayload({ requestedDate: isoDate(-1) }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('menolak pengajuan keempat saat sudah ada 3 yang aktif', async () => {
    await createPickup();
    await createPickup();
    await createPickup();

    const fourth = await request(app)
      .post(`${API}/pickups`)
      .set('Cookie', nasabahCookie)
      .send(pickupPayload());

    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe('CONFLICT');
  });

  it('petugas tidak dapat mengajukan penjemputan', async () => {
    const response = await request(app)
      .post(`${API}/pickups`)
      .set('Cookie', petugasCookie)
      .send(pickupPayload());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
});

describe('approve dan reject', () => {
  it('petugas menyetujui pengajuan dengan jadwal tanpa mengubah saldo', async () => {
    const pickup = await createPickup();

    const approved = await approvePickup(pickup.id);
    expect(approved.status).toBe('APPROVED');
    expect(approved.scheduledAt).not.toBeNull();
    expect(approved.officer).toBeNull();

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(0n);
  });

  it('petugas menolak pengajuan dengan alasan', async () => {
    const pickup = await createPickup();

    const response = await request(app)
      .post(`${API}/pickups/${pickup.id}/reject`)
      .set('Cookie', petugasCookie)
      .send({ reason: 'Alamat di luar cakupan RW' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('REJECTED');
    expect(response.body.data.rejectionReason).toBe('Alamat di luar cakupan RW');
  });

  it('menolak menyetujui pengajuan yang sudah disetujui (409)', async () => {
    const pickup = await createPickup();
    await approvePickup(pickup.id);

    const again = await request(app)
      .post(`${API}/pickups/${pickup.id}/approve`)
      .set('Cookie', petugasCookie)
      .send({ scheduledAt: new Date(Date.now() + 7_200_000).toISOString() });

    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });
});

describe('POST /pickups/:id/complete', () => {
  it('menyelesaikan penjemputan: setoran otomatis, saldo bertambah, ledger kredit', async () => {
    const pickup = await createPickup();
    await approvePickup(pickup.id);

    const response = await request(app)
      .post(`${API}/pickups/${pickup.id}/complete`)
      .set('Cookie', petugasCookie)
      .send(completePayload());

    expect(response.status).toBe(200);
    expect(response.body.data.pickup.status).toBe('COMPLETED');
    expect(response.body.data.pickup.deposit.id).toBe(response.body.data.deposit.id);
    expect(response.body.data.deposit.totalWeightGram).toBe(2500);
    expect(response.body.data.deposit.estimatedValue).toBe(10_250);

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(2500n);

    const ledger = await prisma.balanceLedger.findMany({ where: { accountId: account.id } });
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ direction: 'CREDIT', weightDeltaGram: 2500n });

    const deposit = await prisma.deposit.findUniqueOrThrow({
      where: { id: response.body.data.deposit.id },
    });
    expect(deposit.pickupId).toBe(pickup.id);
  });

  it('menolak penyelesaian kedua dengan 409 dan saldo tidak berubah', async () => {
    const pickup = await createPickup();
    await approvePickup(pickup.id);

    await request(app)
      .post(`${API}/pickups/${pickup.id}/complete`)
      .set('Cookie', petugasCookie)
      .send(completePayload());

    const second = await request(app)
      .post(`${API}/pickups/${pickup.id}/complete`)
      .set('Cookie', petugasCookie)
      .send(completePayload());

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CONFLICT');

    const account = await balanceOf(fx.nasabah);
    expect(account.balanceGram).toBe(2500n);
    expect(await prisma.balanceLedger.count({ where: { accountId: account.id } })).toBe(1);
  });

  it('menolak penyelesaian sebelum disetujui (409)', async () => {
    const pickup = await createPickup();

    const response = await request(app)
      .post(`${API}/pickups/${pickup.id}/complete`)
      .set('Cookie', petugasCookie)
      .send(completePayload());

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });
});

describe('cancel dan akses nasabah', () => {
  it('nasabah membatalkan pengajuan miliknya', async () => {
    const pickup = await createPickup();

    const response = await request(app)
      .post(`${API}/pickups/${pickup.id}/cancel`)
      .set('Cookie', nasabahCookie);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('CANCELED');
  });

  it('menolak pembatalan penjemputan yang sudah selesai (409)', async () => {
    const pickup = await createPickup();
    await approvePickup(pickup.id);
    await request(app)
      .post(`${API}/pickups/${pickup.id}/complete`)
      .set('Cookie', petugasCookie)
      .send(completePayload());

    const response = await request(app)
      .post(`${API}/pickups/${pickup.id}/cancel`)
      .set('Cookie', nasabahCookie);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('nasabah lain tidak dapat melihat atau membatalkan pengajuan orang lain', async () => {
    const pickup = await createPickup();
    const otherCookie = (await login(fx.nasabahLain.email)).cookie;

    const detail = await request(app)
      .get(`${API}/pickups/${pickup.id}`)
      .set('Cookie', otherCookie);
    expect(detail.status).toBe(404);

    const cancel = await request(app)
      .post(`${API}/pickups/${pickup.id}/cancel`)
      .set('Cookie', otherCookie);
    expect(cancel.status).toBe(404);
  });
});
