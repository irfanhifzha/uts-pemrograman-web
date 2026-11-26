import { cn } from '@/lib/cn';
import { STATUS_LABEL, STATUS_STYLE } from '@/lib/format';

export function Badge({
  status,
  label,
  className,
}: {
  status?: string;
  label?: string;
  className?: string;
}) {
  const style = status ? (STATUS_STYLE[status] ?? 'bg-slate-100 text-slate-700') : 'bg-slate-100 text-slate-700';
  const text = label ?? (status ? (STATUS_LABEL[status] ?? status) : '');
  return <span className={cn('badge', style, className)}>{text}</span>;
}
