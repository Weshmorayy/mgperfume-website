'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Plus,
  Sparkles,
  Droplet,
  Heart,
  Wind,
  ShieldCheck,
  Share2,
  Check,
  ChevronRight,
  Truck,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartDrawer } from '@/components/sections/CartDrawer';
import { ProductModal } from '@/components/sections/ProductModal';
import { PerfumeProduct, CartItem } from '@/types';
import { getEffectiveProductPrices, isDuplicatePromoBadge } from '@/lib/promo';
import { usePromo } from '@/lib/usePromo';

interface ProductDetailClientProps {
  product: PerfumeProduct;
  relatedProducts: PerfumeProduct[];
}

export function ProductDetailClient({ product, relatedProducts }: ProductDetailClientProps) {
  const { active: promoActive, config: promoConfig, percentLabel, label: promoLabel, discountPercent } = usePromo();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedRelated, setSelectedRelated] = useState<PerfumeProduct | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('mg_perfume_cart');
      if (saved) setCartItems(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('mg_perfume_cart', JSON.stringify(cartItems));
    } catch {}
  }, [cartItems]);

  // Suivi Umami de la fiche parfum
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      (window as unknown as { umami?: { track: (e: string, d?: Record<string, unknown>) => void } })
        .umami?.track('product_view', {
          id: product.id,
          name: product.name,
          brand: product.brand || 'MG Perfume',
        });
    } catch {}
  }, [product.id, product.name, product.brand]);

  const { effectivePrice, strikethroughPrice, savings } = getEffectiveProductPrices(
    product.price,
    product.originalPrice,
    promoActive,
    promoConfig,
  );
  const showProductBadge = Boolean(
    product.badge && !(promoActive && isDuplicatePromoBadge(product.badge, discountPercent)),
  );
  const hasCompletePyramid = Boolean(
    product.topNotes?.some(n => n.trim()) &&
    product.heartNotes?.some(n => n.trim()) &&
    product.baseNotes?.some(n => n.trim()),
  );

  const handleAddToCart = (prod: PerfumeProduct, priceToUse: number, origPrice?: number) => {
    const priced = { ...prod, price: priceToUse, originalPrice: origPrice };
    setCartItems(prev => {
      const existing = prev.find(item => item.product.id === prod.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === prod.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { product: priced, quantity: 1 }];
    });
    try {
      (window as unknown as { umami?: { track: (e: string, d?: Record<string, unknown>) => void } })
        .umami?.track('add_to_cart', {
          id: prod.id,
          name: prod.name,
          brand: prod.brand,
          price: priceToUse,
        });
    } catch {}
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCartItems(prev =>
      prev
        .map(item => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[],
    );
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/parfum/${encodeURIComponent(product.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.name} · MG Perfume`,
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

  const totalCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#171513]">
      <Header cartCount={totalCount} onOpenCart={() => setIsCartOpen(true)} />

      <main className="flex-grow max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        {/* Fil d'Ariane */}
        <nav className="flex items-center gap-2 text-xs text-[#6B655E]" aria-label="Fil d'Ariane">
          <Link href="/" className="hover:text-[#171513]">Accueil</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/boutique" className="hover:text-[#171513]">Boutique</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#171513] font-semibold truncate">{product.name}</span>
        </nav>

        {/* Fiche produit */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start bg-white rounded-3xl p-6 sm:p-8 border border-[#E8DCC2] shadow-xs">
          {/* Visuel fond blanc pur */}
          <div className="lg:col-span-5 relative w-full h-80 sm:h-96 rounded-2xl bg-white border border-[#E8DCC2]/60 flex items-center justify-center p-6">
            <div className="relative w-56 h-72">
              <Image src={product.image} alt={product.name} fill className="object-contain" priority />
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

          {/* Détails */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs text-[#967120] font-bold tracking-widest uppercase">
                  {product.brand} · {product.categoryLabel}
                </span>
                <h1 className="font-luxury text-2xl sm:text-3xl font-bold text-[#171513] mt-1">
                  {product.name}
                </h1>
              </div>
              <button
                type="button"
                onClick={handleShare}
                data-umami-event="share_product"
                className="shrink-0 px-3.5 py-2 rounded-full bg-[#FAF8F5] text-[#171513] hover:border-[#C59B3F] border border-[#E8DCC2] transition-colors flex items-center gap-1.5 text-xs font-semibold"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-[#967120]" />}
                <span>{copied ? 'Lien copié' : 'Partager'}</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-[#171513]">
                  {effectivePrice.toLocaleString('fr-FR')}{' '}
                  <span className="text-sm text-[#967120] font-bold">FCFA</span>
                </span>
                {strikethroughPrice && (
                  <span className="text-sm text-[#9E968D] line-through">
                    {strikethroughPrice.toLocaleString('fr-FR')} FCFA
                  </span>
                )}
                <span className="text-xs text-[#9E968D] font-mono">({product.volume})</span>
              </div>
              {savings > 0 && (
                <p className="text-xs font-semibold text-[#967120]">
                  Vous économisez {savings.toLocaleString('fr-FR')} FCFA
                </p>
              )}
            </div>

            {product.description && (
              <p className="text-sm text-[#6B655E] leading-relaxed">{product.description}</p>
            )}

            {hasCompletePyramid && (
              <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-2.5">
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

            {product.freeDelivery && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC2] text-xs text-[#171513]">
                <ShieldCheck className="w-4 h-4 text-[#967120] flex-shrink-0" />
                <span>
                  <strong className="text-[#967120]">Livraison offerte</strong> sur ce parfum.
                </span>
              </div>
            )}

            {product.inStock === false ? (
              <button
                disabled
                className="w-full py-3.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs tracking-wider uppercase cursor-not-allowed"
              >
                Rupture de Stock
              </button>
            ) : (
              <button
                onClick={() => handleAddToCart(product, effectivePrice, strikethroughPrice)}
                className="w-full py-3.5 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Ajouter au Panier ({effectivePrice.toLocaleString('fr-FR')} FCFA)
              </button>
            )}
          </div>
        </div>

        {/* Recommandations similaires */}
        {relatedProducts.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h2 className="font-luxury text-xl sm:text-2xl font-bold text-[#171513]">
                Vous aimerez aussi
              </h2>
              <Link
                href="/boutique"
                className="text-xs font-bold uppercase tracking-wider text-[#967120] hover:underline shrink-0"
              >
                Voir tout le catalogue
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedProducts.map(rel => {
                const relPrices = getEffectiveProductPrices(rel.price, rel.originalPrice, promoActive, promoConfig);
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => setSelectedRelated(rel)}
                    className="group bg-white rounded-2xl p-4 border border-[#E8DCC2] hover:border-[#C59B3F] transition-all flex flex-col justify-between text-left cursor-pointer"
                  >
                    <div className="w-full">
                      <div className="relative w-full h-40 bg-white rounded-xl overflow-hidden mb-3">
                        {promoActive && rel.price > 0 && (
                          <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#171513] text-[#F3E5AB]">
                            {percentLabel}
                          </span>
                        )}
                        <Image
                          src={rel.image}
                          alt={rel.name}
                          fill
                          className="object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#967120]">{rel.brand}</p>
                      <h3 className="font-luxury text-sm font-bold text-[#171513] group-hover:text-[#C59B3F] line-clamp-1">
                        {rel.name}
                      </h3>
                    </div>
                    <div className="mt-2 pt-2 border-t border-[#E8DCC2]/60 flex items-baseline gap-1.5 w-full">
                      <span className="text-sm font-extrabold text-[#171513]">
                        {relPrices.effectivePrice.toLocaleString('fr-FR')} FCFA
                      </span>
                      {relPrices.strikethroughPrice && (
                        <span className="text-[10px] text-[#9E968D] line-through">
                          {relPrices.strikethroughPrice.toLocaleString('fr-FR')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={id => setCartItems(prev => prev.filter(i => i.product.id !== id))}
        onClearCart={() => setCartItems([])}
      />

      <ProductModal
        product={selectedRelated}
        onClose={() => setSelectedRelated(null)}
        onAddToCart={p => handleAddToCart(p, p.price, p.originalPrice)}
      />
    </div>
  );
}
