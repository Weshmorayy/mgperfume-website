import { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';

export const revalidate = 300;

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xnmolqmcfnjvcblizahu.supabase.co').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_NdnRFEges05VDIR1CPZwnw_-vmVDgS9';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url.replace(/\/+$/, '');
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/boutique`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/a-propos`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/livraison-faq`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
  ];

  let productIds: string[] = [];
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
      if (Array.isArray(rows)) {
        productIds = rows.map(r => r.id).filter(Boolean);
      }
    }
  } catch {}

  if (productIds.length === 0) {
    productIds = siteConfig.products.filter(p => !p.isArchived).map(p => p.id);
  }

  const productRoutes: MetadataRoute.Sitemap = productIds.map(id => ({
    url: `${baseUrl}/parfum/${encodeURIComponent(id)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...productRoutes];
}
