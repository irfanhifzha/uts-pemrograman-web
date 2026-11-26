'use client';

import { useEffect } from 'react';

export type ToastTone = 'success' | 'error' | 'info';

export function Toast({
  message,
  tone = 'info',
  onClose,
}: {
  message: string | null;
  tone?: ToastTone;
  onClose?: () => void;
}) {
  useEffect(() => {
    if (!message || !onClose) return;
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  const toneClass =
    tone === 'success'
      ? 'border-green-200 bg-green-50 text-green-800'
      : tone === 'error'
        ? 'border-red-200 bg-red-50 text-red-700'
        : 'border-slate-200 bg-white text-slate-800';

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl border p-4 shadow-sm ${toneClass}`}
    >
      <p className="font-medium">{message}</p>
      {onClose && (
        <button type="button" onClick={onClose} className="text-sm font-semibold underline">
          Tutup
        </button>
      )}
    </div>
  );
}
