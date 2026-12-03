import type { Metadata } from 'next';
import { siteConfig } from '@/config/site';

interface PageSeoProps {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
}

export function generatePageMetadata({
  title,
  description,
  path = '/',
  image,
  noIndex = false,
}: PageSeoProps = {}): Metadata {
  const pageTitle = title ? `${title} | ${siteConfig.brandName}` : siteConfig.name;
  const pageDescription = description || siteConfig.description;
  const baseUrl = siteConfig.url.replace(/\/+$/, '');
  const pageImage = image
    ? image.startsWith('http')
      ? image
      : `${baseUrl}${image.startsWith('/') ? '' : '/'}${image}`
    : `${baseUrl}/images/brand/logo.png`;
  const canonicalUrl = `${baseUrl}${path}`;

  return {
    title: pageTitle,
    description: pageDescription,
    metadataBase: new URL(siteConfig.url),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      url: canonicalUrl,
      siteName: siteConfig.brandName,
      locale: 'fr_SN',
      images: [
        {
          url: pageImage,
          width: 1200,
          height: 630,
          alt: siteConfig.brandName,
        },
      ],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description: pageDescription,
      images: [pageImage],
    },
    robots: {
      index: !noIndex,
      follow: !noIndex,
    },
    verification: {
      other: {
        'facebook-domain-verification': ['27pr9xnm0f1tj7b409rxfa4726ixf1'],
      },
    },
  };
}
