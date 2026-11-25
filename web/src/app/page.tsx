import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';

export default async function Home() {
  const me = await getSession();
  redirect(me ? '/dashboard' : '/login');
}
