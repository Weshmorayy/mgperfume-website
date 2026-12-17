import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { siteConfig } from '@/config/site';
import { generatePageMetadata } from '@/lib/seo';
import { ProductDetailClient } from '@/components/sections/ProductDetailClient';
import type { PerfumeProduct } from '@/types';

export const dynamicParams = true;
export const revalidate = 300;

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xnmolqmcfnjvcblizahu.supabase.co').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_NdnRFEges05VDIR1CPZwnw_-vmVDgS9';

function mapRow(r: Record<string, unknown>): PerfumeProduct {
  return {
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
  };
}

async function loadProductById(id: string): Promise<PerfumeProduct | undefined> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/products?select=*&id=eq.${encodeURIComponent(id)}&is_archived=eq.false&limit=1`,
      {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        next: { revalidate: 300 },
      },
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      if (Array.isArray(rows) && rows[0]) return mapRow(rows[0]);
    }
  } catch {}
  return siteConfig.products.find(p => p.id === id && !p.isArchived);
}

async function loadRelatedProducts(family: string, excludeId: string): Promise<PerfumeProduct[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/products?select=id,name,brand,tagline,price,original_price,volume,image,family,category_label,badge,top_notes,heart_notes,base_notes,description,free_delivery,in_stock&is_archived=eq.false&family=eq.${encodeURIComponent(family)}&id=neq.${encodeURIComponent(excludeId)}&limit=4`,
      {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        next: { revalidate: 300 },
      },
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      if (Array.isArray(rows) && rows.length > 0) return rows.map(mapRow);
    }
  } catch {}
  return siteConfig.products.filter(p => p.id !== excludeId && !p.isArchived).slice(0, 4);
}

export async function generateStaticParams() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/products?select=id&is_archived=eq.false`,
      {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        next: { revalidate: 300 },
      },
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ id: string }>;
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map(r => ({ slug: r.id }));
      }
    }
  } catch {}
  return siteConfig.products.filter(p => !p.isArchived).map(p => ({ slug: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProductById(decodeURIComponent(slug));
  if (!product) return { title: 'Parfum introuvable' };

  const notesPreview = [...product.topNotes, ...product.heartNotes].filter(Boolean).slice(0, 4).join(', ');
  const richDescription =
    product.description?.trim() ||
    [
      `${product.name} de ${product.brand} (${product.volume}) à ${product.price.toLocaleString('fr-FR')} FCFA.`,
      product.tagline?.trim(),
      notesPreview ? `Notes : ${notesPreview}.` : '',
      'Parfum authentique disponible à Dakar, Sénégal avec livraison express 2h à 4h.',
    ]
      .filter(Boolean)
      .join(' ');

  return generatePageMetadata({
    title: `${product.name} (${product.brand}) · Prix Dakar`,
    description: richDescription.slice(0, 160),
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
  const product = await loadProductById(decodeURIComponent(slug));
  if (!product) notFound();

  const relatedProducts = await loadRelatedProducts(product.family, product.id);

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
