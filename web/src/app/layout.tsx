import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rekam Pilah',
  description: 'Bank sampah digital & manajemen sampah RW',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
