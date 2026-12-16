import type { Metadata, Viewport } from 'next';
import { SchemaOrg } from '@/components/seo/SchemaOrg';
import { generatePageMetadata } from '@/lib/seo';
import { StoreProvider, type InitialStoreData } from '@/context/StoreContext';
import { siteConfig } from '@/config/site';
import { resolvePromoConfig } from '@/lib/promo';
import {
  BEFORE_SEND_HANDLER,
  BEFORE_SEND_SOURCE,
  UMAMI_SCRIPT_SRC,
  UMAMI_WEBSITE_ID,
  isAnalyticsEnabled,
} from '@/config/analytics';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#0A0908',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  ...generatePageMetadata(),
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/icon-192.png',
  },
};

async function loadInitialStoreData(): Promise<InitialStoreData | undefined> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xnmolqmcfnjvcblizahu.supabase.co').replace(/\/+$/, '');
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_NdnRFEges05VDIR1CPZwnw_-vmVDgS9';
  const headers = { apikey: key, Authorization: `Bearer ${key}` };

  try {
    const [prodRes, bannerRes, shipRes, faqRes, settingsRes] = await Promise.all([
      fetch(`${url}/rest/v1/products?select=*&or=(is_hero.eq.true,is_popular.eq.true)&is_archived=eq.false&order=created_at.desc`, { headers, next: { revalidate: 60 } }),
      fetch(`${url}/rest/v1/editorial_banners?select=*&order=sort_order.asc`, { headers, next: { revalidate: 60 } }),
      fetch(`${url}/rest/v1/shipping_zones?select=*&order=price.asc`, { headers, next: { revalidate: 60 } }),
      fetch(`${url}/rest/v1/faqs?select=*&order=sort_order.asc`, { headers, next: { revalidate: 60 } }),
      fetch(`${url}/rest/v1/site_settings?select=*&id=eq.main&limit=1`, { headers, next: { revalidate: 60 } }),
    ]);

    const [dbProds, dbBanners, dbShip, dbFaqs, dbSettingsRows] = await Promise.all([
      prodRes.ok ? prodRes.json() : null,
      bannerRes.ok ? bannerRes.json() : null,
      shipRes.ok ? shipRes.json() : null,
      faqRes.ok ? faqRes.json() : null,
      settingsRes.ok ? settingsRes.json() : null,
    ]);

    const dbSettings = Array.isArray(dbSettingsRows) ? dbSettingsRows[0] : null;

    return {
      products: Array.isArray(dbProds) && dbProds.length > 0
        ? dbProds.map((row: any) => ({
            id: row.id,
            name: row.name,
            brand: row.brand || 'MG Perfume',
            tagline: row.tagline || '',
            price: Number(row.price),
            originalPrice: row.original_price ? Number(row.original_price) : undefined,
            volume: row.volume || '100 ml',
            image: row.image || '/images/brand/logo.png',
            family: row.family || 'oriental',
            categoryLabel: row.category_label || 'Eau de Parfum',
            badge: row.badge || '',
            topNotes: row.top_notes || [],
            heartNotes: row.heart_notes || [],
            baseNotes: row.base_notes || [],
            description: row.description || '',
            isPopular: Boolean(row.is_popular),
            isHero: Boolean(row.is_hero),
            freeDelivery: Boolean(row.free_delivery),
            inStock: row.in_stock !== false,
            isArchived: Boolean(row.is_archived),
          }))
        : undefined,
      banners: Array.isArray(dbBanners) && dbBanners.length > 0
        ? dbBanners.map((b: any) => ({
            id: b.id,
            tag: b.tag,
            title: b.title,
            image: b.image,
            alt: b.alt || 'Bannière MG Perfume',
            linkText: b.link_text || 'Découvrir',
            href: b.href || '/boutique',
            bgColor: b.bg_color || '#171513',
            objectPosition: b.object_position || 'center',
          }))
        : undefined,
      shippingZones: Array.isArray(dbShip) && dbShip.length > 0 ? dbShip : undefined,
      faqs: Array.isArray(dbFaqs) && dbFaqs.length > 0 ? dbFaqs.map((f: any) => ({ q: f.q, a: f.a })) : undefined,
      contact: dbSettings?.contact || siteConfig.contact,
      social: dbSettings?.social || siteConfig.social,
      freeForAllDelivery: typeof dbSettings?.delivery?.freeForAll === 'boolean' ? dbSettings.delivery.freeForAll : undefined,
      promoConfig: dbSettings?.promo ? resolvePromoConfig(dbSettings.promo) : undefined,
    };
  } catch {
    return undefined;
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialData = await loadInitialStoreData();
  return (
    <html lang="fr" className="dark scroll-smooth">
      <head>
        <meta name="facebook-domain-verification" content="27pr9xnm0f1tj7b409rxfa4726ixf1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800;900&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <SchemaOrg />
        {/*
          * Mesure d'audience — Umami, auto-hébergé.
          *
          * Les deux balises sont écrites ici, dans la partie serveur du
          * document, et non chargées par un composant client :
          *
          *   • la première définit le filtre que le script appellera avant
          *     chaque envoi. Elle doit être exécutée AVANT le script, sinon
          *     Umami ne trouverait pas la fonction et enverrait tout — y
          *     compris les visites d'administration ;
          *   • la seconde charge le script lui-même.
          *
          * Aucune des deux n'est émise tant que les variables publiques
          * d'Umami sont absentes : sans elles, le site n'appelle rien à
          * l'extérieur, et le panneau de statistiques reste sur son compteur
          * de repli.
          */}
        {isAnalyticsEnabled && (
          <>
            <script dangerouslySetInnerHTML={{ __html: BEFORE_SEND_SOURCE }} />
            <script
              defer
              src={UMAMI_SCRIPT_SRC}
              data-website-id={UMAMI_WEBSITE_ID}
              data-before-send={BEFORE_SEND_HANDLER}
            />
          </>
        )}
      </head>
      <body className="min-h-screen bg-[#0A0908] text-[#FBF8F3] antialiased">
        <StoreProvider initialData={initialData}>
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
