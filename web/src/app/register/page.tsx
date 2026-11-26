'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegisterInput } from '@rekampilah/shared';
import { api, ApiClientError } from '@/lib/api';
import { Button, Input } from '@/components/ui';

export default function RegisterPage() {
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      phone: '',
      address: '',
      rt: '',
      rw: '',
    },
  });

  async function onSubmit(values: RegisterInput) {
    setServerError('');
    try {
      await api.post('/auth/register', values);
      window.location.href = '/dashboard';
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details?.length) {
          for (const item of err.details) {
            const key = (item.field ?? item.path) as keyof RegisterInput | undefined;
            if (key) setError(key, { message: item.message });
          }
        }
        setServerError(err.message);
      } else {
        setServerError('Gagal mendaftar, coba lagi');
      }
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <form onSubmit={handleSubmit(onSubmit)} className="card w-full max-w-lg space-y-4" noValidate>
        <div>
          <h1 className="text-2xl font-bold text-brand-700">Daftar Anggota</h1>
          <p className="text-slate-600">Nomor anggota dibuat otomatis setelah mendaftar.</p>
        </div>

        {serverError && <p className="rounded-lg bg-red-50 p-3 text-red-700">{serverError}</p>}

        <Input label="Nama lengkap" error={errors.name?.message} {...register('name')} />

        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />

        <Input
          label="Kata sandi (min. 8 karakter, huruf & angka)"
          type="password"
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input label="Telepon" placeholder="08..." error={errors.phone?.message} {...register('phone')} />
          <div className="grid grid-cols-2 gap-2">
            <Input label="RT" placeholder="03" error={errors.rt?.message} {...register('rt')} />
            <Input label="RW" placeholder="07" error={errors.rw?.message} {...register('rw')} />
          </div>
        </div>

        <Input label="Alamat" error={errors.address?.message} {...register('address')} />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Memproses...' : 'Daftar'}
        </Button>

        <p className="text-center text-slate-600">
          Sudah punya akun?{' '}
          <a href="/login" className="font-semibold text-brand-700 underline">
            Masuk
          </a>
        </p>
      </form>
    </main>
  );
}
