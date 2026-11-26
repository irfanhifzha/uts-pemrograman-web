import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { API, createFixtures, createUser, login, PASSWORD, resetDatabase } from './helpers';

type Fixtures = Awaited<ReturnType<typeof createFixtures>>;

let fx: Fixtures;

beforeEach(async () => {
  await resetDatabase();
  fx = await createFixtures();
});

describe('Auth & sesi (TC-01, TC-02, TC-03, TC-11)', () => {
  it('TC-01 & TC-02: register membuat memberCode, menolak password lemah dan email duplikat', async () => {
    const weak = await request(app).post(`${API}/auth/register`).send({
      name: 'Warga Baru',
      email: 'warga@test.local',
      password: 'password',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const ok = await request(app).post(`${API}/auth/register`).send({
      name: 'Warga Baru',
      email: 'warga@test.local',
      password: PASSWORD,
      rt: '03',
      rw: '07',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.balanceGram).toBe(0);
    expect(ok.body.data.user.memberCode).toMatch(/^BS-\d{4}-\d{4}$/);
    expect(ok.headers['set-cookie']).toHaveLength(2);

    const dup = await request(app).post(`${API}/auth/register`).send({
      name: 'Warga Duplikat',
      email: 'warga@test.local',
      password: PASSWORD,
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('TC-03: menolak 429 setelah 5 kali login gagal berturut-turut', async () => {
    const targetEmail = fx.nasabah.email;
    for (let i = 0; i < 5; i += 1) {
      const fail = await request(app)
        .post(`${API}/auth/login`)
        .send({ email: targetEmail, password: 'SalahPassword1' });
      expect(fail.status).toBe(401);
    }

    const blocked = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: targetEmail, password: 'SalahPassword1' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('TC-11: pemakaian ulang refresh token mencabut semua sesi user', async () => {
    const { cookie: initialCookie } = await login(fx.nasabah.email);

    const rotated = await request(app).post(`${API}/auth/refresh`).set('Cookie', initialCookie);
    expect(rotated.status).toBe(200);
    const newCookies = (rotated.headers['set-cookie'] ?? []) as unknown as string[];
    const rotatedCookie = newCookies.map((c) => c.split(';')[0]).join('; ');

    const reuseOld = await request(app).post(`${API}/auth/refresh`).set('Cookie', initialCookie);
    expect(reuseOld.status).toBe(401);

    const tryNewAfterRevoke = await request(app).post(`${API}/auth/refresh`).set('Cookie', rotatedCookie);
    expect(tryNewAfterRevoke.status).toBe(401);
  });
});

describe('Setoran >24 jam & /me isolation (TC-07, T-023)', () => {
  it('TC-07: petugas tidak dapat void setoran miliknya lewat 24 jam', async () => {
    const petugasCookie = (await login(fx.petugas.email)).cookie;
    const created = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({ nasabahId: fx.nasabah.id, items: [{ wasteTypeId: fx.pet.id, weightKg: 2 }] });
    expect(created.status).toBe(201);

    await prisma.deposit.update({
      where: { id: created.body.data.id },
      data: { createdAt: new Date(Date.now() - 25 * 3600 * 1000) },
    });

    const lateVoid = await request(app)
      .post(`${API}/deposits/${created.body.data.id}/void`)
      .set('Cookie', petugasCookie)
      .send({ reason: 'Terlambat lebih dari sehari' });

    expect(lateVoid.status).toBe(403);
    expect(lateVoid.body.error.code).toBe('FORBIDDEN');
  });

  it('T-023: /me/ledger memfilter tanggal dan /me/deposits mengabaikan nasabahId', async () => {
    const petugasCookie = (await login(fx.petugas.email)).cookie;
    const nasabahCookie = (await login(fx.nasabah.email)).cookie;

    await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({ nasabahId: fx.nasabah.id, items: [{ wasteTypeId: fx.pet.id, weightKg: 2 }] });

    const today = new Date().toISOString().slice(0, 10);
    const ledgerToday = await request(app)
      .get(`${API}/me/ledger?from=${today}&to=${today}`)
      .set('Cookie', nasabahCookie);
    expect(ledgerToday.status).toBe(200);
    expect(ledgerToday.body.data).toHaveLength(1);

    const ledgerPast = await request(app)
      .get(`${API}/me/ledger?from=2020-01-01&to=2020-01-31`)
      .set('Cookie', nasabahCookie);
    expect(ledgerPast.status).toBe(200);
    expect(ledgerPast.body.data).toHaveLength(0);

    // Bahkan jika petugas meminta /me/deposits?nasabahId=..., hanya mengembalikan miliknya sendiri (0)
    const meDepositsAsStaff = await request(app)
      .get(`${API}/me/deposits?nasabahId=${fx.nasabah.id}`)
      .set('Cookie', petugasCookie);
    expect(meDepositsAsStaff.status).toBe(200);
    expect(meDepositsAsStaff.body.data).toHaveLength(0);
  });
});

describe('Pemilahan, kegiatan, laporan, pengguna, dan publik (TC-12..TC-15)', () => {
  it('TC-12: upsert pemilahan periode sama memperbarui tanpa duplikasi dan total 0 -> residueRatio null', async () => {
    const petugasCookie = (await login(fx.petugas.email)).cookie;

    const house = await request(app)
      .post(`${API}/households`)
      .set('Cookie', petugasCookie)
      .send({
        headName: 'Bapak Budi',
        memberCount: 4,
        address: 'Jl. Melati No. 10',
        rt: '03',
        rw: '07',
        kelurahan: 'Cipamokalan',
      });
    expect(house.status).toBe(201);

    const zero = await request(app)
      .put(`${API}/sorting-records`)
      .set('Cookie', petugasCookie)
      .send({
        householdId: house.body.data.id,
        period: '2026-11',
        isSorting: false,
        organicKg: 0,
        inorganicKg: 0,
        residueKg: 0,
      });
    expect(zero.status).toBe(200);
    expect(zero.body.data.residueRatio).toBeNull();

    const updated = await request(app)
      .put(`${API}/sorting-records`)
      .set('Cookie', petugasCookie)
      .send({
        householdId: house.body.data.id,
        period: '2026-11',
        isSorting: true,
        organicKg: 2,
        inorganicKg: 1,
        residueKg: 1,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.totalGram).toBe(4000);
    expect(updated.body.data.residueRatio).toBe(0.25);

    const count = await prisma.sortingRecord.count({
      where: { householdId: house.body.data.id, period: '2026-11' },
    });
    expect(count).toBe(1);
  });

  it('TC-13 & TC-15: laporan mengecualikan setoran VOID dan /public/stats tanpa data pribadi warga', async () => {
    const adminCookie = (await login(fx.admin.email)).cookie;
    const petugasCookie = (await login(fx.petugas.email)).cookie;

    const dep1 = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({ nasabahId: fx.nasabah.id, items: [{ wasteTypeId: fx.pet.id, weightKg: 3 }] });
    const dep2 = await request(app)
      .post(`${API}/deposits`)
      .set('Cookie', petugasCookie)
      .send({ nasabahId: fx.nasabah.id, items: [{ wasteTypeId: fx.kardus.id, weightKg: 2 }] });
    expect(dep1.status).toBe(201);
    expect(dep2.status).toBe(201);

    await request(app)
      .post(`${API}/deposits/${dep2.body.data.id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Uji pengecualian VOID di laporan' });

    const house = await request(app)
      .post(`${API}/households`)
      .set('Cookie', petugasCookie)
      .send({
        headName: 'Ibu Rahasia',
        memberCount: 3,
        address: 'Jl. Rahasia No. 99',
        rt: '04',
        rw: '07',
        kelurahan: 'Cipamokalan',
      });
    expect(house.status).toBe(201);

    const nowPeriod = new Date().toISOString().slice(0, 7);
    await request(app)
      .put(`${API}/sorting-records`)
      .set('Cookie', petugasCookie)
      .send({
        householdId: house.body.data.id,
        period: nowPeriod,
        isSorting: true,
        organicKg: 5,
        inorganicKg: 3,
        residueKg: 2,
      });

    const summary = await request(app).get(`${API}/reports/summary`).set('Cookie', adminCookie);
    expect(summary.status).toBe(200);
    expect(summary.body.data.deposits.count).toBe(1);
    expect(summary.body.data.deposits.totalWeightGram).toBe(3000);

    const byType = await request(app).get(`${API}/reports/waste-types`).set('Cookie', adminCookie);
    expect(byType.status).toBe(200);
    const sumByType = (byType.body.data as { totalWeightGram: number }[]).reduce(
      (acc, r) => acc + r.totalWeightGram,
      0,
    );
    expect(sumByType).toBe(summary.body.data.deposits.totalWeightGram);

    const pub = await request(app).get(`${API}/public/stats`);
    expect(pub.status).toBe(200);
    expect(pub.headers['cache-control']).toContain('max-age=60');
    const serialized = JSON.stringify(pub.body);
    expect(serialized).not.toContain('Ibu Rahasia');
    expect(serialized).not.toContain('Jl. Rahasia');
    expect(serialized).not.toContain(fx.nasabah.email);
  });

  it('TC-14 & T-031: otorisasi pengguna, blokir self-deactivate, dan kepemilikan kegiatan', async () => {
    const adminCookie = (await login(fx.admin.email)).cookie;
    const petugasCookie = (await login(fx.petugas.email)).cookie;
    const otherPetugasCookie = (await login(fx.petugasLain.email)).cookie;
    const nasabahCookie = (await login(fx.nasabah.email)).cookie;

    const usersByNasabah = await request(app).get(`${API}/users`).set('Cookie', nasabahCookie);
    expect(usersByNasabah.status).toBe(403);

    const selfDeactivate = await request(app)
      .patch(`${API}/users/${fx.admin.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'INACTIVE' });
    expect(selfDeactivate.status).toBe(422);

    const inactive = await createUser({ role: 'NASABAH', status: 'INACTIVE' });
    const inactiveLogin = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: inactive.email, password: PASSWORD });
    expect(inactiveLogin.status).toBe(403);

    const act = await request(app)
      .post(`${API}/activities`)
      .set('Cookie', petugasCookie)
      .send({
        date: '2026-11-25',
        category: 'SOSIALISASI',
        title: 'Sosialisasi Pemilahan Warga',
        description: 'Membahas pemilahan sampah rumah tangga bersama warga RT 03.',
        evidenceUrl: 'https://example.com/foto.jpg',
      });
    expect(act.status).toBe(201);

    const editByOther = await request(app)
      .patch(`${API}/activities/${act.body.data.id}`)
      .set('Cookie', otherPetugasCookie)
      .send({ title: 'Diubah petugas lain' });
    expect(editByOther.status).toBe(403);
  });
});
