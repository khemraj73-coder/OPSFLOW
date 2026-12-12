import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OPSFLOW — Operations Intelligence',
  description: 'One Platform. Every Operation. Complete Control.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
