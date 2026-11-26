'use client';

export function WhatsAppShareButton({ text }: { text: string }) {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="btn-primary inline-flex items-center gap-2"
    >
      Bagikan ke WhatsApp
    </a>
  );
}
