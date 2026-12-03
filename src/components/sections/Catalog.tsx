'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { Plus, Eye, Check, Sparkles, ArrowUpDown, Search, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { PerfumeProduct, ScentFamily } from '@/types';
import { siteConfig } from '@/config/site';
import { useStore } from '@/context/StoreContext';
import { sortNewestFirst } from '@/lib/productSort';
import { getEffectiveProductPrices, isDuplicatePromoBadge } from '@/lib/promo';
import { usePromo } from '@/lib/usePromo';
import {
  availableFamilies,
  brandFacets,
  matchesBrand,
  matchesFamily,
  matchesSearchQuery,
} from '@/lib/productSearch';

interface CatalogProps {
  onAddToCart: (product: PerfumeProduct) => void;
  onSelectProduct: (product: PerfumeProduct) => void;
  showFilters?: boolean;
  products?: PerfumeProduct[];
  itemsPerPage?: number;
}

export function Catalog({
  onAddToCart,
  onSelectProduct,
  showFilters = true,
  products: overrideProducts,
  itemsPerPage = 12,
}: CatalogProps) {
  const { products: storeProducts, isLoading } = useStore();
  const { active: promoActive, config: promoConfig, percentLabel, discountPercent } = usePromo();
  const rawProducts = overrideProducts || storeProducts;

  const [selectedFamily, setSelectedFamily] = useState<ScentFamily>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const [addedId, setAddedId] = useState<string | null>(null);
  
  // Page persistence via SessionStorage & URL hash/query
  const [currentPage, setCurrentPage] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const p = urlParams.get('page');
        if (p && !isNaN(Number(p))) return Math.max(1, Number(p));
        const saved = sessionStorage.getItem('mg_catalog_page');
        if (saved) return Math.max(1, Number(saved));
      } catch (_) {}
    }
    return 1;
  });

  // Sync page change to sessionStorage & URL
  const changePage = (newPage: number) => {
    setCurrentPage(newPage);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('mg_catalog_page', String(newPage));
        const url = new URL(window.location.href);
        url.searchParams.set('page', String(newPage));
        window.history.replaceState({}, '', url.toString());
      } catch (_) {}
      const elem = document.getElementById('catalog-products-grid') || document.getElementById('catalogue');
      if (elem) {
        elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
    if (typeof window !== 'undefined') {
      try { sessionStorage.setItem('mg_catalog_page', '1'); } catch (_) {}
    }
  }, [selectedFamily, selectedBrand, searchQuery, sortBy]);

  // Public active products (exclude archived)
  const activeProducts = useMemo(() => {
    return rawProducts.filter(p => !p.isArchived);
  }, [rawProducts]);

  // Familles réellement présentes dans le catalogue actif : aucun onglet vide.
  const familyOptions = useMemo(() => availableFamilies(activeProducts), [activeProducts]);

  // Étape 1 — recherche texte. Elle ne dépend ni du tri ni des autres filtres :
  // choisir « Nouveautés » ne doit retirer aucun résultat.
  const searchMatched = useMemo(
    () =>
      searchQuery.trim()
        ? activeProducts.filter(p => matchesSearchQuery(p, searchQuery))
        : activeProducts,
    [activeProducts, searchQuery]
  );

  // Étape 2 — famille olfactive.
  const familyMatched = useMemo(
    () => searchMatched.filter(p => matchesFamily(p, selectedFamily)),
    [searchMatched, selectedFamily]
  );

  // Compteurs « Maison » calculés après recherche et famille : ils suivent la frappe.
  const { total: brandMatchedTotal, facets: brandOptions } = useMemo(
    () => brandFacets(familyMatched, selectedBrand),
    [familyMatched, selectedBrand]
  );

  // Étape 3 — maison, puis tri. Le tri réordonne, il ne filtre jamais.
  const filteredProducts = useMemo(() => {
    const result = familyMatched.filter(p => matchesBrand(p, selectedBrand));

    if (sortBy === 'price-asc') {
      return [...result].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...result].sort((a, b) => b.price - a.price);
    }
    // Tri par défaut : les nouveautés en tête de catalogue.
    return sortNewestFirst(result);
  }, [familyMatched, selectedBrand, sortBy]);

  // Pagination Logic
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, currentPage, itemsPerPage]);

  const handleAdd = (product: PerfumeProduct) => {
    const { effectivePrice, strikethroughPrice } = getEffectiveProductPrices(
      product.price,
      product.originalPrice,
      promoActive,
      promoConfig,
    );
    const pricedProduct = promoActive
      ? {
          ...product,
          price: effectivePrice,
          originalPrice: strikethroughPrice,
        }
      : product;
    onAddToCart(pricedProduct);
    try {
      (window as unknown as { umami?: { track: (e: string, d?: Record<string, unknown>) => void } })
        .umami?.track('add_to_cart', { id: product.id, name: product.name, brand: product.brand, price: pricedProduct.price });
    } catch {}
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
  };

  return (
    <section id="catalogue" className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      
      {showFilters && (
        <div className="space-y-6 mb-10">
          
          {/* Integrated Search Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-[#E8DCC2] shadow-xs space-y-4">
            <div className="relative">
              <Search className="w-5 h-5 text-[#9E968D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Rechercher un parfum, une maison (Lattafa, Afnan...), ou une note olfactive..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full text-sm pl-12 pr-10 py-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] placeholder-[#9E968D] focus:outline-none focus:border-[#C59B3F] focus:bg-white transition-all shadow-inner"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[#9E968D] hover:text-[#171513]"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Brand Filter Pills (Dynamic from all products) */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E8DCC2]/60">
              <span className="text-xs font-bold text-[#171513] uppercase tracking-wider mr-1">
                Maison :
              </span>
              <button
                onClick={() => setSelectedBrand('all')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  selectedBrand === 'all'
                    ? 'bg-[#171513] text-white shadow-xs'
                    : 'bg-[#FAF8F5] text-[#6B655E] border border-[#E8DCC2] hover:border-[#C59B3F]'
                }`}
              >
                Toutes ({brandMatchedTotal})
              </button>
              {brandOptions.map(({ brand, count }) => (
                <button
                  key={brand}
                  onClick={() => setSelectedBrand(brand)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    selectedBrand.toLowerCase() === brand.toLowerCase()
                      ? 'bg-[#171513] text-white shadow-xs'
                      : 'bg-[#FAF8F5] text-[#6B655E] border border-[#E8DCC2] hover:border-[#C59B3F]'
                  }`}
                >
                  {brand} ({count})
                </button>
              ))}
            </div>
          </div>

          {/* Scent Families and Sorting Bar */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#E8DCC2] pb-4">
            {/* Olfactory Tabs */}
            <div className="flex flex-wrap gap-2">
              {familyOptions.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedFamily(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                    selectedFamily === cat.id
                      ? 'bg-[#967120] text-white shadow-xs font-bold'
                      : 'bg-white text-[#6B655E] border border-[#E8DCC2] hover:border-[#C59B3F]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Counter and Sort Selector */}
            <div className="flex items-center justify-between w-full md:w-auto gap-4 self-stretch md:self-auto pt-2 md:pt-0">
              <span className="text-xs text-[#6B655E]">
                {filteredProducts.length} {filteredProducts.length > 1 ? 'parfums trouvés' : 'parfum trouvé'}
              </span>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#9E968D] font-medium flex items-center gap-1">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Tri :
                </span>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as any)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
                >
                  <option value="default">Nouveautés</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* Empty State */}
      {isLoading && !overrideProducts ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-4 border border-[#E8DCC2] h-[420px] animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center space-y-3 bg-white rounded-2xl border border-[#E8DCC2] p-8">
          <Sparkles className="w-8 h-8 text-[#C59B3F] mx-auto opacity-50" />
          <h3 className="font-luxury text-base font-bold text-[#171513]">Aucun parfum trouvé</h3>
          <p className="text-xs text-[#6B655E] max-w-sm mx-auto">
            Veuillez ajuster votre recherche ou réinitialiser les filtres pour afficher l'ensemble de la collection.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedBrand('all');
              setSelectedFamily('all');
            }}
            className="px-5 py-2 text-xs font-bold rounded-full bg-[#171513] text-white hover:bg-[#C59B3F] transition-colors"
          >
            Réinitialiser tous les filtres
          </button>
        </div>
      ) : (
        <>
          {/* Products Grid */}
          <div id="catalog-products-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 scroll-mt-24">
            {paginatedProducts.map(product => (
              <div
                key={product.id}
                className="group bg-white rounded-2xl p-4 border border-[#E8DCC2] hover:border-[#C59B3F] transition-all duration-300 shadow-xs hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  {/* Badge & Volume & Status */}
                  <div className="flex items-center justify-between mb-2 text-[10px] gap-1 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {product.inStock === false && (
                        <span className="px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200">
                          Rupture de stock
                        </span>
                      )}
                      {promoActive && product.price > 0 && (
                        <span className="px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#171513] text-[#F3E5AB] border border-[#C59B3F]/40">
                          {percentLabel}
                        </span>
                      )}
                      {product.badge && !(promoActive && isDuplicatePromoBadge(product.badge, discountPercent)) ? (
                        <span className="px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#FBF4E2] text-[#967120] border border-[#E8DCC2]">
                          {product.badge}
                        </span>
                      ) : !promoActive ? (
                        <span className="font-semibold uppercase text-[#9E968D]">
                          {product.categoryLabel}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[#9E968D] font-mono">{product.volume}</span>
                  </div>

                  {/* Product Image */}
                  <div
                    onClick={() => onSelectProduct(product)}
                    className="relative w-full h-64 bg-white flex items-center justify-center cursor-pointer rounded-xl overflow-hidden"
                  >
                    <div className="relative w-48 h-56 transition-transform duration-500 group-hover:scale-105">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        className="object-contain"
                      />
                    </div>
                    <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="px-3 py-1.5 rounded-full bg-white text-[#171513] text-xs font-semibold border border-[#E8DCC2] shadow-sm flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-[#C59B3F]" />
                        Pyramide olfactive
                      </span>
                    </div>
                  </div>

                  {/* Product Content */}
                  <div className="mt-3 space-y-1">
                    <span className="text-[10px] font-bold text-[#967120] tracking-widest uppercase">
                      {product.brand}
                    </span>
                    <h3
                      onClick={() => onSelectProduct(product)}
                      className="font-luxury text-base font-bold text-[#171513] hover:text-[#C59B3F] cursor-pointer transition-colors"
                    >
                      {product.name}
                    </h3>
                    <p className="text-xs text-[#6B655E] line-clamp-2 leading-relaxed">
                      {product.tagline}
                    </p>
                  </div>

                  {/* Notes Tags */}
                  <div className="mt-2.5 pt-2.5 border-t border-[#E8DCC2]/60 flex flex-wrap gap-1">
                    {product.topNotes.slice(0, 3).map((note, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded bg-white text-[#6B655E] border border-[#E8DCC2]"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Price & Action Button */}
                <div className="mt-4 pt-3 border-t border-[#E8DCC2] flex items-center justify-between gap-3">
                  {(() => {
                    const { effectivePrice, strikethroughPrice } = getEffectiveProductPrices(
                      product.price,
                      product.originalPrice,
                      promoActive,
                      promoConfig,
                    );
                    return (
                      <div>
                        <div className="text-base font-extrabold text-[#171513]">
                          {effectivePrice.toLocaleString('fr-FR')}{' '}
                          <span className="text-xs text-[#967120] font-bold">FCFA</span>
                        </div>
                        {strikethroughPrice && (
                          <div className="text-[10px] text-[#9E968D] line-through">
                            {strikethroughPrice.toLocaleString('fr-FR')} FCFA
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <button
                    onClick={() => product.inStock !== false && handleAdd(product)}
                    disabled={product.inStock === false}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase transition-all duration-300 ${
                      product.inStock === false
                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                        : addedId === product.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#171513] hover:bg-[#C59B3F] text-white hover:scale-105'
                    }`}
                    aria-label={`Ajouter ${product.name} au panier`}
                  >
                    {product.inStock === false ? (
                      <span>Épuisé</span>
                    ) : addedId === product.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Ajouté</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls with Direct Page Selector */}
          {totalPages > 1 && (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => changePage(Math.max(currentPage - 1, 1))}
                disabled={currentPage === 1}
                className="p-2.5 rounded-full border border-[#E8DCC2] bg-white text-[#171513] disabled:opacity-30 disabled:cursor-not-allowed hover:border-[#C59B3F] transition-all shadow-xs"
                aria-label="Page précédente"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <div className="flex items-center gap-2 px-3.5 py-1.5 bg-white border border-[#E8DCC2] rounded-full shadow-xs text-xs font-bold text-[#171513]">
                <span>Page</span>
                <select
                  value={currentPage}
                  onChange={e => changePage(Number(e.target.value))}
                  className="bg-[#FAF8F5] border border-[#E8DCC2] rounded-lg px-2 py-0.5 text-xs font-extrabold text-[#967120] focus:outline-none focus:border-[#C59B3F] cursor-pointer"
                >
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <span>sur {totalPages}</span>
              </div>

              <button
                onClick={() => changePage(Math.min(currentPage + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-2.5 rounded-full border border-[#E8DCC2] bg-white text-[#171513] disabled:opacity-30 disabled:cursor-not-allowed hover:border-[#C59B3F] transition-all shadow-xs"
                aria-label="Page suivante"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
