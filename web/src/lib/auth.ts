import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Role } from '@rekampilah/shared';

export const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1';

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  memberCode: string | null;
  address: string | null;
  rt: string | null;
  rw: string | null;
  balanceGram: number;
}

async function request(path: string, init?: RequestInit) {
  const cookieHeader = (await cookies()).toString();
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      cookie: cookieHeader,
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
}

export async function apiGet<T>(path: string): Promise<T | null> {
  const res = await request(path);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function apiGetList<T>(path: string): Promise<{ data: T[]; meta?: unknown } | null> {
  const res = await request(path);
  if (!res.ok) return null;
  return (await res.json()) as { data: T[]; meta?: unknown };
}

export async function getSession(): Promise<Me | null> {
  const res = await request('/auth/me');
  if (!res.ok) return null;
  const body = (await res.json()) as { data: Me };
  return body.data;
}

export async function requireRole(roles: Role[]): Promise<Me> {
  const me = await getSession();
  if (!me) redirect('/login');
  if (!roles.includes(me.role)) redirect('/dashboard');
  return me;
}
