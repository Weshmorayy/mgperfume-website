import type { Metadata } from 'next';
import { generatePageMetadata } from '@/lib/seo';

export const metadata: Metadata = generatePageMetadata({
  title: 'Boutique des Fragrances',
  description: 'Parcourez notre catalogue complet de parfums orientaux et créations originales à Dakar. Livraison express 2h à 4h.',
  path: '/boutique',
});

export default function BoutiqueLayout({ children }: { children: React.ReactNode }) {
  return children;
}
