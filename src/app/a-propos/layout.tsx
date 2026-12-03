import type { Metadata } from 'next';
import { generatePageMetadata } from '@/lib/seo';

export const metadata: Metadata = generatePageMetadata({
  title: 'La Maison MG Perfume',
  description: 'Découvrez l’histoire et les engagements de MG Perfume, parfumeur créateur à Dakar.',
  path: '/a-propos',
});

export default function AProposLayout({ children }: { children: React.ReactNode }) {
  return children;
}
