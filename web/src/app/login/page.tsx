'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@rekampilah/shared';
import { api, ApiClientError } from '@/lib/api';
import { Button, Input } from '@/components/ui';

export default function LoginPage() {
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setServerError('');
    try {
      await api.post<{ data: { user: { role: string } } }>('/auth/login', values);
      const params = new URLSearchParams(window.location.search);
      window.location.href = params.get('next') ?? '/dashboard';
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Gagal masuk, coba lagi');
      }
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold text-brand-700">Rekam Pilah</h1>
          <p className="mt-1 text-slate-600">Bank sampah digital RW 07</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4" noValidate>
          <h2 className="text-xl font-bold">Masuk</h2>

          {serverError && <p className="rounded-lg bg-red-50 p-3 text-red-700">{serverError}</p>}

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Kata sandi"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </Button>

          <p className="text-center text-slate-600">
            Belum punya akun?{' '}
            <a href="/register" className="font-semibold text-brand-700 underline">
              Daftar
            </a>
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          <a href="/publik" className="underline">
            Lihat ringkasan RW
          </a>
        </p>
      </div>
    </main>
  );
}
