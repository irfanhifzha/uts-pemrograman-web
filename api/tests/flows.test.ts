import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { API, balanceOf, createFixtures, isoDate, login, resetDatabase } from './helpers';

type Fixtures = Awaited<ReturnType<typeof createFixtures>>;

let fx: Fixtures;
let adminCookie: string;
let petugasCookie: string;
let nasabahCookie: string;

beforeEach(async () => {
  await resetDatabase();
  fx = await createFixtures();
  adminCookie = (await login(fx.admin.email)).cookie;
  petugasCookie = (await login(fx.petugas.email)).cookie;
  nasabahCookie = (await login(fx.nasabah.email)).cookie;
});

describe('T-055 alur utama: setor -> saldo -> penjemputan -> selesai', () => {
  it('menambah saldo dari setoran manual lalu dari penjemputan yang diselesaikan', async () => {
    const deposit = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({
        nasabahId: fx.nasabah.id,
        items: [
          { wasteTypeId: fx.pet.id, weightKg: 2.5 },
          { wasteTypeId: fx.kardus.id, weightKg: 1.2 },
        ],
      });
    expect(deposit.status).toBe(201);
    expect(deposit.body.data.totalWeightGram).toBe(3700);

    const afterDeposit = await request(app).get(`${API}/me/balance`).set('Cookie', nasabahCookie);
    expect(afterDeposit.status).toBe(200);
    expect(afterDeposit.body.data).toMatchObject({ balanceGram: 3700, depositCount: 1 });

    const pickup = await request(app)
      .post(`${API}/pickups`)
      .set('Cookie', nasabahCookie)
      .send({
        requestedDate: isoDate(1),
        timeWindow: 'PAGI',
        address: 'Jl. Melati No. 12, RT 03',
        estimatedWeightKg: 2,
      });
    expect(pickup.status).toBe(201);
    expect(pickup.body.data.status).toBe('PENDING');

    const approved = await request(app)
      .post(`${API}/pickups/${pickup.body.data.id}/approve`)
      .set('Cookie', petugasCookie)
      .send({ scheduledAt: new Date(Date.now() + 3_600_000).toISOString() });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');

    const completed = await request(app)
      .post(`${API}/pickups/${pickup.body.data.id}/complete`)
      .set('Cookie', petugasCookie)
      .send({
        items: [
          { wasteTypeId: fx.pet.id, weightKg: 2 },
          { wasteTypeId: fx.kardus.id, weightKg: 0.5 },
        ],
      });
    expect(completed.status).toBe(200);
    expect(completed.body.data.pickup.status).toBe('COMPLETED');
    expect(completed.body.data.deposit.totalWeightGram).toBe(2500);

    const afterPickup = await request(app).get(`${API}/me/balance`).set('Cookie', nasabahCookie);
    expect(afterPickup.body.data).toMatchObject({ balanceGram: 6200, depositCount: 2 });

    const deposits = await request(app).get(`${API}/me/deposits`).set('Cookie', nasabahCookie);
    expect(deposits.status).toBe(200);
    expect(deposits.body.meta.total).toBe(2);
    expect(deposits.body.data[0].totalWeightGram).toBe(2500);

    expect((await balanceOf(fx.nasabah)).balanceGram).toBe(6200n);
  });
});

describe('T-055 alur admin: nonaktifkan nasabah', () => {
  it('menolak login setelah akun dinonaktifkan lewat API dan menerima lagi setelah diaktifkan', async () => {
    const deactivate = await request(app)
      .patch(`${API}/users/${fx.nasabah.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'INACTIVE' });
    expect(deactivate.status).toBe(200);

    const blocked = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: fx.nasabah.email, password: 'Password123' });
    expect(blocked.status).toBe(403);

    const reactivate = await request(app)
      .patch(`${API}/users/${fx.nasabah.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'ACTIVE' });
    expect(reactivate.status).toBe(200);

    await login(fx.nasabah.email);
  });
});

describe('T-055 alur pemilahan: dua rumah di RT berbeda', () => {
  it('memperbarui rekap per RT dan statistik publik', async () => {
    const period = new Date().toISOString().slice(0, 7);

    const houseA = await request(app)
      .post(`${API}/households`)
      .set('Cookie', petugasCookie)
      .send({
        headName: 'Kepala Keluarga A',
        memberCount: 4,
        address: 'Jl. Kenanga No. 1',
        rt: '03',
        rw: '07',
        kelurahan: 'Cipamokalan',
      });
    const houseB = await request(app)
      .post(`${API}/households`)
      .set('Cookie', petugasCookie)
      .send({
        headName: 'Kepala Keluarga B',
        memberCount: 2,
        address: 'Jl. Kenanga No. 2',
        rt: '05',
        rw: '07',
        kelurahan: 'Cipamokalan',
      });
    expect(houseA.status).toBe(201);
    expect(houseB.status).toBe(201);

    const sortingA = await request(app)
      .put(`${API}/sorting-records`)
      .set('Cookie', petugasCookie)
      .send({
        householdId: houseA.body.data.id,
        period,
        isSorting: true,
        organicKg: 5,
        inorganicKg: 3,
        residueKg: 2,
      });
    const sortingB = await request(app)
      .put(`${API}/sorting-records`)
      .set('Cookie', petugasCookie)
      .send({
        householdId: houseB.body.data.id,
        period,
        isSorting: false,
        organicKg: 1,
        inorganicKg: 0.5,
        residueKg: 0.5,
      });
    expect(sortingA.status).toBe(200);
    expect(sortingB.status).toBe(200);

    const areas = await request(app)
      .get(`${API}/reports/areas?period=${period}`)
      .set('Cookie', adminCookie);
    expect(areas.status).toBe(200);
    const byRt = new Map(
      (areas.body.data.areas as { rt: string; houses: number; sortedHouses: number; total: number }[]).map(
        (row) => [row.rt, row],
      ),
    );
    expect(byRt.get('03')).toMatchObject({ houses: 1, sortedHouses: 1, total: 10_000 });
    expect(byRt.get('05')).toMatchObject({ houses: 1, sortedHouses: 0, total: 2000 });

    const publics = await request(app).get(`${API}/public/stats`);
    expect(publics.status).toBe(200);
    expect(publics.body.data).toMatchObject({
      period,
      households: 2,
      householdsRecorded: 2,
      householdsSorting: 1,
      totalGram: 12_000,
    });
    expect(JSON.stringify(publics.body)).not.toContain('Kepala Keluarga');
  });
});

describe('T-055 negatif: otorisasi harga dan data orang lain', () => {
  it('menolak petugas mengubah jenis sampah maupun harga acuan', async () => {
    const priceChange = await request(app)
      .post(`${API}/waste-types/${fx.pet.id}/prices`)
      .set('Cookie', petugasCookie)
      .send({ pricePerKg: 9000, effectiveFrom: isoDate(1) });
    expect(priceChange.status).toBe(403);

    const typeChange = await request(app)
      .patch(`${API}/waste-types/${fx.pet.id}`)
      .set('Cookie', petugasCookie)
      .send({ name: 'Diubah Petugas' });
    expect(typeChange.status).toBe(403);

    const typeCreate = await request(app)
      .post(`${API}/waste-types`)
      .set('Cookie', petugasCookie)
      .send({ code: 'UJI-403', name: 'Jenis Uji', category: 'PLASTIK' });
    expect(typeCreate.status).toBe(403);
  });

  it('mengembalikan 404 saat nasabah mengakses setoran milik nasabah lain', async () => {
    const deposit = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({ nasabahId: fx.nasabah.id, items: [{ wasteTypeId: fx.pet.id, weightKg: 1 }] });
    expect(deposit.status).toBe(201);

    const otherCookie = (await login(fx.nasabahLain.email)).cookie;
    const detail = await request(app)
      .get(`${API}/deposits/${deposit.body.data.id}`)
      .set('Cookie', otherCookie);
    expect(detail.status).toBe(404);
  });
});
