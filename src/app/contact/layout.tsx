import type { Metadata } from 'next';
import { generatePageMetadata } from '@/lib/seo';

export const metadata: Metadata = generatePageMetadata({
  title: 'Contact & Conseils Parfums',
  description: 'Contactez MG Perfume à Dakar par WhatsApp ou téléphone pour un conseil personnalisé.',
  path: '/contact',
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
