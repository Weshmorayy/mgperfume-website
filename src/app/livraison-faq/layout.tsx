import type { Metadata } from 'next';
import { generatePageMetadata } from '@/lib/seo';

export const metadata: Metadata = generatePageMetadata({
  title: 'Livraison Express Dakar & FAQ',
  description: 'Zones de livraison à Dakar, délais 2h à 4h, paiement à la réception et questions fréquentes.',
  path: '/livraison-faq',
});

export default function LivraisonFaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}
