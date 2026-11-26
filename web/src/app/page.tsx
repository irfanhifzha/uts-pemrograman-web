import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';

export default async function Home() {
  const me = await getSession();
  redirect(me ? '/dashboard' : '/login');
}
