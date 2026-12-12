import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OPSFLOW — Operations Workspace',
  description: 'One Platform. Every Operation. Complete Control. Coordinate tasks, handovers and incidents in one operational workspace.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
