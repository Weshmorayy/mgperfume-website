'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { X, Plus, Sparkles, Droplet, Heart, Wind, ShieldCheck, Share2, Check } from 'lucide-react';
import { PerfumeProduct } from '@/types';
import { getEffectiveProductPrices, isDuplicatePromoBadge } from '@/lib/promo';
import { usePromo } from '@/lib/usePromo';

interface ProductModalProps {
  product: PerfumeProduct | null;
  onClose: () => void;
  onAddToCart: (product: PerfumeProduct) => void;
}

export function ProductModal({ product, onClose, onAddToCart }: ProductModalProps) {
  const { active: promoActive, config: promoConfig, percentLabel, label: promoLabel, discountPercent } = usePromo();
  const [copied, setCopied] = useState(false);

  // Verrouille le défilement de la page derrière la modale (html + body)
  useEffect(() => {
    if (!product || typeof document === 'undefined') return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [product]);

  // Suivi individuel du parfum dans Umami (page virtuelle + événement personnalisé)
  useEffect(() => {
    if (!product || typeof window === 'undefined') return;
    const umami = (window as unknown as {
      umami?: {
        track: (
          eventOrFn: string | ((props: Record<string, unknown>) => Record<string, unknown>),
          data?: Record<string, unknown>,
        ) => void;
      };
    }).umami;
    if (!umami?.track) return;
    try {
      umami.track((props) => ({
        ...props,
        url: `/parfum/${encodeURIComponent(product.id)}`,
        title: `${product.name} — ${product.brand || 'MG Perfume'}`,
      }));
      umami.track('product_view', {
        id: product.id,
        name: product.name,
        brand: product.brand || 'MG Perfume',
      });
    } catch {
      /* ne jamais bloquer la modale si Umami est indisponible */
    }
  }, [product?.id]);

  if (!product) return null;

  const { effectivePrice, strikethroughPrice: originalPrice, savings } = getEffectiveProductPrices(
    product.price,
    product.originalPrice,
    promoActive,
    promoConfig,
  );
  const showProductBadge = Boolean(product.badge && !(promoActive && isDuplicatePromoBadge(product.badge, discountPercent)));

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('parfum', product.id);
    const shareUrl = url.toString();
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.name} — MG Perfume`,
          text: `${product.name} (${effectivePrice.toLocaleString('fr-FR')} FCFA)`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {}
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overscroll-contain"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain bg-white rounded-3xl border border-[#E8DCC2] shadow-2xl text-[#171513] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header Bar with Share & Close Buttons */}
        <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-6 py-3.5 border-b border-[#E8DCC2] flex items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#967120] uppercase tracking-wider truncate">
            {product.brand} • {product.categoryLabel}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleShare}
              data-umami-event="share_product"
              className="px-3 py-1.5 rounded-full bg-[#FAF8F5] text-[#171513] hover:border-[#C59B3F] border border-[#E8DCC2] transition-colors flex items-center gap-1.5 text-[11px] font-semibold"
              aria-label="Partager ce parfum"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-[#967120]" />}
              <span>{copied ? 'Lien copié' : 'Partager'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#FAF8F5] text-[#171513] hover:bg-[#171513] hover:text-white border border-[#E8DCC2] transition-colors flex items-center justify-center shadow-xs"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Image Showcase: strictly 100% pure #FFFFFF background */}
            <div className="relative w-full h-64 sm:h-80 rounded-2xl bg-white p-4 flex items-center justify-center border border-[#E8DCC2]/60 shadow-xs">
              <div className="relative w-48 h-64">
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  className="object-contain"
                />
              </div>
              {(promoActive || showProductBadge) && (
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  {promoActive && (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold tracking-widest bg-[#171513] text-[#F3E5AB] border border-[#C59B3F]/40 uppercase">
                      {percentLabel} · {promoLabel}
                    </span>
                  )}
                  {showProductBadge && (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold tracking-widest bg-[#FBF4E2] text-[#967120] border border-[#E8DCC2] uppercase">
                      {product.badge}
                    </span>
                  )}
                </div>
              )}
            </div>

          {/* Details & Notes */}
          <div className="space-y-4">
            <div>
              <span className="text-[11px] text-[#967120] font-bold tracking-widest uppercase">
                {product.brand} • {product.categoryLabel}
              </span>
              <h2 className="font-luxury text-2xl font-bold text-[#171513] mt-0.5">
                {product.name}
              </h2>
              <div className="mt-1 space-y-0.5">
                <div className="flex flex-wrap items-baseline gap-2 text-lg font-extrabold text-[#171513]">
                  <span>
                    {effectivePrice.toLocaleString('fr-FR')}{' '}
                    <span className="text-xs text-[#967120] font-bold">FCFA</span>
                  </span>
                  {originalPrice && originalPrice > effectivePrice && (
                    <span className="text-xs text-[#9E968D] font-normal line-through">
                      {originalPrice.toLocaleString('fr-FR')} FCFA
                    </span>
                  )}
                  <span className="text-xs text-[#9E968D] font-normal font-mono">({product.volume})</span>
                </div>
                {savings > 0 && (
                  <p className="text-[11px] font-semibold text-[#967120]">
                    Économisez {savings.toLocaleString('fr-FR')} FCFA jusqu&apos;au 15 décembre
                  </p>
                )}
              </div>
            </div>

            <p className="text-xs text-[#6B655E] leading-relaxed">
              {product.description}
            </p>

            {/* Olfactory Pyramid — affichée uniquement si les 3 niveaux sont renseignés */}
            {Boolean(
              product.topNotes?.some(n => n.trim()) &&
              product.heartNotes?.some(n => n.trim()) &&
              product.baseNotes?.some(n => n.trim())
            ) && (
            <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-2.5">
              <div className="text-[11px] font-bold text-[#171513] tracking-wider uppercase flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C59B3F]" />
                Pyramide Olfactive
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-start gap-2">
                  <Wind className="w-3.5 h-3.5 text-[#C59B3F] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#171513]">Tête : </span>
                    <span className="text-[#6B655E]">{product.topNotes.join(', ')}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Heart className="w-3.5 h-3.5 text-[#C59B3F] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#171513]">Cœur : </span>
                    <span className="text-[#6B655E]">{product.heartNotes.join(', ')}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Droplet className="w-3.5 h-3.5 text-[#C59B3F] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#171513]">Fond : </span>
                    <span className="text-[#6B655E]">{product.baseNotes.join(', ')}</span>
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* Free Delivery Info Row (clean, elegant, not a badge) */}
            {product.freeDelivery && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC2] text-xs text-[#171513]">
                <ShieldCheck className="w-4 h-4 text-[#967120] flex-shrink-0" />
                <span>
                  <strong className="text-[#967120]">Livraison offerte</strong> sur ce parfum.
                </span>
              </div>
            )}

            {/* Action */}
            <div className="pt-1">
              {product.inStock === false ? (
                <button
                  disabled
                  className="w-full py-3 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  Rupture de Stock
                </button>
              ) : (
                <button
                  onClick={() => {
                    onAddToCart({ ...product, price: effectivePrice, originalPrice });
                    try {
                      (window as unknown as { umami?: { track: (e: string, d?: Record<string, unknown>) => void } })
                        .umami?.track('add_to_cart', { id: product.id, name: product.name, brand: product.brand, price: effectivePrice });
                    } catch {}
                    onClose();
                  }}
                  className="w-full py-3 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter au Panier ({effectivePrice.toLocaleString('fr-FR')} FCFA)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
}
