import type { Metadata } from 'next';
import { generatePageMetadata } from '@/lib/seo';

export const metadata: Metadata = generatePageMetadata({
  title: 'Commande confirmée',
  path: '/commande-confirmee',
  noIndex: true,
});

export default function CommandeConfirmeeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
