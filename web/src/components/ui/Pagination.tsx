import Link from 'next/link';

export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (targetPage: number) => string;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <Link
        href={buildHref(Math.max(page - 1, 1))}
        aria-disabled={page <= 1}
        className={`btn-secondary ${page <= 1 ? 'pointer-events-none opacity-50' : ''}`}
      >
        Sebelumnya
      </Link>
      <span className="text-slate-600">
        Halaman {page} dari {totalPages}
      </span>
      <Link
        href={buildHref(Math.min(page + 1, totalPages))}
        aria-disabled={page >= totalPages}
        className={`btn-secondary ${page >= totalPages ? 'pointer-events-none opacity-50' : ''}`}
      >
        Berikutnya
      </Link>
    </div>
  );
}
