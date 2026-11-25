'use client';

import { useState } from 'react';

export function LogoutButton() {
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    window.location.href = '/login';
  }

  return (
    <button onClick={logout} disabled={loading} className="btn-secondary text-base">
      {loading ? 'Keluar...' : 'Keluar'}
    </button>
  );
}
