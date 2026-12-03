import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { siteConfig } from '@/config/site';
import { generatePageMetadata } from '@/lib/seo';
import { ProductDetailClient } from '@/components/sections/ProductDetailClient';
import type { PerfumeProduct } from '@/types';

export const dynamicParams = true;
export const revalidate = 300;

async function loadAllProducts(): Promise<PerfumeProduct[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const res = await fetch(
        `${url.replace(/\/+$/, '')}/rest/v1/products?select=*&is_archived=eq.false`,
        {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          next: { revalidate: 300 },
        },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<Record<string, unknown>>;
        if (Array.isArray(rows) && rows.length > 0) {
          return rows.map((r) => ({
            id: String(r.id),
            name: String(r.name ?? ''),
            brand: String(r.brand ?? 'MG Perfume'),
            tagline: String(r.tagline ?? ''),
            price: Number(r.price ?? 0),
            originalPrice: r.original_price != null ? Number(r.original_price) : undefined,
            volume: String(r.volume ?? '100 ml'),
            image: String(r.image ?? '/images/brand/logo.png'),
            family: (r.family as PerfumeProduct['family']) ?? 'oriental',
            categoryLabel: String(r.category_label ?? 'Eau de Parfum'),
            badge: r.badge ? String(r.badge) : undefined,
            topNotes: Array.isArray(r.top_notes) ? (r.top_notes as string[]) : [],
            heartNotes: Array.isArray(r.heart_notes) ? (r.heart_notes as string[]) : [],
            baseNotes: Array.isArray(r.base_notes) ? (r.base_notes as string[]) : [],
            description: String(r.description ?? ''),
            isPopular: Boolean(r.is_popular),
            isHero: Boolean(r.is_hero),
            freeDelivery: Boolean(r.free_delivery),
            inStock: r.in_stock !== false,
            isArchived: Boolean(r.is_archived),
          }));
        }
      }
    } catch {}
  }
  return siteConfig.products.filter(p => !p.isArchived);
}

export async function generateStaticParams() {
  const products = await loadAllProducts();
  return products.map(p => ({ slug: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const products = await loadAllProducts();
  const product = products.find(p => p.id === decoded);
  if (!product) return { title: 'Parfum introuvable' };

  return generatePageMetadata({
    title: `${product.name} (${product.brand})`,
    description:
      product.description ||
      product.tagline ||
      `${product.name} par ${product.brand} (${product.volume}) · ${product.price.toLocaleString('fr-FR')} FCFA. Livraison express à Dakar.`,
    path: `/parfum/${encodeURIComponent(product.id)}`,
    image: product.image,
  });
}

export default async function ParfumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const products = await loadAllProducts();
  const product = products.find(p => p.id === decoded);
  if (!product) notFound();

  const sameFamily = products.filter(p => p.id !== product.id && p.family === product.family);
  const relatedProducts = (
    sameFamily.length >= 4
      ? sameFamily
      : [...sameFamily, ...products.filter(p => p.id !== product.id && p.family !== product.family)]
  ).slice(0, 4);

  const baseUrl = siteConfig.url.replace(/\/+$/, '');
  const absImage = product.image.startsWith('http')
    ? product.image
    : `${baseUrl}${product.image.startsWith('/') ? '' : '/'}${product.image}`;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: [absImage],
    description: product.description || product.tagline || `${product.name} · ${product.brand}`,
    brand: { '@type': 'Brand', name: product.brand || 'MG Perfume' },
    offers: {
      '@type': 'Offer',
      url: `${baseUrl}/parfum/${encodeURIComponent(product.id)}`,
      priceCurrency: 'XOF',
      price: product.price,
      availability:
        product.inStock === false
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c') }}
      />
      <ProductDetailClient product={product} relatedProducts={relatedProducts} />
    </>
  );
}
