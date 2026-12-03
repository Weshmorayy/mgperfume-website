'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  Clock,
  Save,
  Percent,
  Tag,
  Award,
  Sparkles,
  Search,
  Upload,
  Trash2,
  Check,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import {
  isPromoActive,
  isDuplicatePromoBadge,
  isoToLocalInput,
  localInputToIso,
  type PromoConfig,
} from '@/lib/promo';
import type { PerfumeProduct } from '@/types';

interface PromosStudioProps {
  cardBgClass: string;
  onSuccess: (msg: string) => void;
}

type StudioSection = 'campaign' | 'catalog' | 'featured';
type CatalogFilter = 'all' | 'discounted' | 'badged' | 'duplicate_pct';

const EDITORIAL_BADGES = [
  'Nouveauté',
  'Best-seller',
  'Édition Limitée',
  'Coup de Cœur',
  'Exclusivité',
  'Signature Oriental',
];

const QUICK_PRESETS = [
  { label: 'Desktop Accueil (Photo)', path: '/images/promos/decembre-15-desktop.png' },
  { label: 'Mobile Accueil (Photo)', path: '/images/promos/decembre-15-mobile.png' },
  { label: 'Desktop Boutique (Éditorial)', path: '/images/promos/decembre-15-editorial-desktop.png' },
  { label: 'Mobile Boutique (Éditorial)', path: '/images/promos/decembre-15-editorial-mobile.png' },
];

export function PromosStudio({ cardBgClass, onSuccess }: PromosStudioProps) {
  const {
    products,
    heroProduct,
    promoConfig,
    savePromoConfig,
    saveProduct,
    setHeroProduct,
    toggleSelectionDuMoment,
  } = useStore();

  const [section, setSection] = useState<StudioSection>('campaign');

  // ── 1. Campagne Globale, Ruban & Bannières ────────────────────────────────
  const [promoDraft, setPromoDraft] = useState<PromoConfig>(promoConfig);
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const bannerUploadRef = useRef<HTMLInputElement>(null);
  const [uploadTargetField, setUploadTargetField] = useState<
    'bannerDesktopHome' | 'bannerMobileHome' | 'bannerDesktopCatalog' | 'bannerMobileCatalog' | null
  >(null);

  useEffect(() => {
    setPromoDraft(promoConfig);
  }, [promoConfig]);

  const campaignActiveNow = isPromoActive(new Date(), promoDraft);

  const handleBannerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetField) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setPromoDraft(prev => ({ ...prev, [uploadTargetField]: reader.result as string }));
      }
      setUploadTargetField(null);
      if (bannerUploadRef.current) bannerUploadRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCampaign = async () => {
    setIsSavingCampaign(true);
    const res = await savePromoConfig(promoDraft);
    setIsSavingCampaign(false);
    if (res.success) {
      onSuccess('Campagne, ruban et bannières enregistrés !');
    } else {
      alert(res.error || 'Erreur lors de la sauvegarde.');
    }
  };

  // ── 2. Catalogue : Remises & Badges Individuels ───────────────────────────
  const activeProducts = useMemo(() => products.filter(p => !p.isArchived), [products]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDiscount, setBulkDiscount] = useState<number>(10);
  const [bulkAmountFcfa, setBulkAmountFcfa] = useState<number>(3000);
  const [customBadge, setCustomBadge] = useState<string>('Nouveauté');
  const [busyBulk, setBusyBulk] = useState(false);

  const duplicatePctProducts = useMemo(
    () => activeProducts.filter(p => isDuplicatePromoBadge(p.badge, promoDraft.discountPercent)),
    [activeProducts, promoDraft.discountPercent],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter(p => {
      if (q && !`${p.name} ${p.brand} ${p.badge || ''}`.toLowerCase().includes(q)) return false;
      if (filter === 'discounted') return Boolean(p.originalPrice && p.originalPrice > p.price);
      if (filter === 'badged') return Boolean(p.badge && p.badge.trim());
      if (filter === 'duplicate_pct') return isDuplicatePromoBadge(p.badge, promoDraft.discountPercent);
      return true;
    });
  }, [activeProducts, search, filter, promoDraft.discountPercent]);

  const toggleSelect = (id: string) =>
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const toggleSelectAllFiltered = () => {
    const filteredIdList = filteredProducts.map(p => p.id);
    const allSelected = filteredIdList.length > 0 && filteredIdList.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !filteredIdList.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...filteredIdList])));
    }
  };

  const applyBulk = async (updater: (p: PerfumeProduct) => PerfumeProduct, successMsg: string, ids = selectedIds) => {
    if (ids.length === 0) return;
    setBusyBulk(true);
    for (const id of ids) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      await saveProduct(updater(prod));
    }
    setBusyBulk(false);
    setSelectedIds([]);
    onSuccess(successMsg);
  };

  const isBlockedPctBadge = campaignActiveNow && isDuplicatePromoBadge(customBadge, promoDraft.discountPercent);

  // ── 3. Mises en Avant Accueil ─────────────────────────────────────────────
  const [featuredSearch, setFeaturedSearch] = useState('');
  const featuredFiltered = useMemo(() => {
    const q = featuredSearch.trim().toLowerCase();
    return activeProducts.filter(p => !q || `${p.name} ${p.brand}`.toLowerCase().includes(q));
  }, [activeProducts, featuredSearch]);

  return (
    <div className="space-y-6">
      <input
        ref={bannerUploadRef}
        type="file"
        accept="image/*"
        onChange={handleBannerFile}
        className="hidden"
      />

      {/* En-tête unifié */}
      <div className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${cardBgClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
              <Percent className="w-5 h-5 text-[#C59B3F]" />
              Promotions, Ruban & Bannières
            </h2>
            <p className="text-xs opacity-75 mt-0.5">
              Gérez la campagne globale auto-expirante, les badges éditoriaux sans doublon et les parfums mis en avant.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className={`px-3 py-1 rounded-full font-bold border ${
              campaignActiveNow
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-[#FAF8F5] text-[#6B655E] border-[#E8DCC2]'
            }`}>
              {campaignActiveNow ? `Campagne -${promoDraft.discountPercent}% active` : 'Aucune campagne active'}
            </span>
            {duplicatePctProducts.length > 0 && (
              <span className="px-3 py-1 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {duplicatePctProducts.length} badge{duplicatePctProducts.length > 1 ? 's' : ''} % manuel{duplicatePctProducts.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Navigation claire en 3 onglets non redondants */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E8DCC2]/60">
          <button
            type="button"
            onClick={() => setSection('campaign')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              section === 'campaign'
                ? 'bg-[#171513] text-white shadow-xs'
                : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
            }`}
          >
            <Clock className="w-4 h-4 text-[#C59B3F]" />
            <span>1. Campagne, Ruban & Bannières</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('catalog')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              section === 'catalog'
                ? 'bg-[#171513] text-white shadow-xs'
                : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
            }`}
          >
            <Tag className="w-4 h-4 text-[#C59B3F]" />
            <span>2. Remises & Badges par Parfum</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('featured')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              section === 'featured'
                ? 'bg-[#171513] text-white shadow-xs'
                : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
            }`}
          >
            <Award className="w-4 h-4 text-[#C59B3F]" />
            <span>3. Mises en Avant Accueil</span>
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SECTION 1 : CAMPAGNE GLOBALE, RUBAN & BANNIÈRES                    */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {section === 'campaign' && (
        <div className={`rounded-3xl p-5 sm:p-6 border space-y-6 ${cardBgClass}`}>
          {duplicatePctProducts.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {duplicatePctProducts.length} parfum{duplicatePctProducts.length > 1 ? 's' : ''} porte{duplicatePctProducts.length > 1 ? 'nt' : ''} un badge manuel en pourcentage (ex. « -15% »).
                  </p>
                  <p className="opacity-80 mt-0.5">
                    Le site masque déjà les doublons automatiquement, mais vous pouvez nettoyer ces anciens badges en un clic pour garder un catalogue propre.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() =>
                  applyBulk(
                    p => ({ ...p, badge: '' }),
                    `${duplicatePctProducts.length} badges % manuels nettoyés !`,
                    duplicatePctProducts.map(p => p.id),
                  )
                }
                className="shrink-0 px-4 py-2 rounded-full bg-amber-900 text-white text-xs font-bold hover:bg-amber-800 transition-colors disabled:opacity-50"
              >
                Nettoyer ({duplicatePctProducts.length})
              </button>
            </div>
          )}

          {/* Toggle Global */}
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2]">
            <div>
              <p className="text-sm font-bold text-[#171513]">Activer la campagne globale</p>
              <p className="text-xs text-[#6B655E]">
                S’applique automatiquement à tous les parfums (y compris les nouveaux ajoutés) entre les deux dates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPromoDraft(prev => ({ ...prev, enabled: !prev.enabled }))}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                promoDraft.enabled
                  ? 'bg-[#171513] text-[#F3E5AB]'
                  : 'bg-white border border-[#E8DCC2] text-[#6B655E]'
              }`}
            >
              {promoDraft.enabled ? 'Activée' : 'Désactivée'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider opacity-80">Nom de la campagne</label>
              <input
                type="text"
                value={promoDraft.label}
                onChange={e => setPromoDraft(prev => ({ ...prev, label: e.target.value }))}
                className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider opacity-80">Remise (%)</label>
              <input
                type="number"
                min={0}
                max={90}
                value={promoDraft.discountPercent}
                onChange={e =>
                  setPromoDraft(prev => ({
                    ...prev,
                    discountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider opacity-80">Date & heure de début</label>
              <input
                type="datetime-local"
                value={isoToLocalInput(promoDraft.startsAt)}
                onChange={e =>
                  setPromoDraft(prev => ({
                    ...prev,
                    startsAt: localInputToIso(e.target.value, prev.startsAt),
                  }))
                }
                className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider opacity-80">Date & heure de fin (expiration auto)</label>
              <input
                type="datetime-local"
                value={isoToLocalInput(promoDraft.endsAt)}
                onChange={e =>
                  setPromoDraft(prev => ({
                    ...prev,
                    endsAt: localInputToIso(e.target.value, prev.endsAt),
                  }))
                }
                className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
              />
            </div>
          </div>

          {/* Ruban d'annonce */}
          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#171513]">Ruban d’annonce en haut du site</p>
                <p className="text-xs text-[#6B655E]">Affiche le message promo au-dessus du menu pendant la campagne.</p>
              </div>
              <button
                type="button"
                onClick={() => setPromoDraft(prev => ({ ...prev, showRibbon: !prev.showRibbon }))}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  promoDraft.showRibbon
                    ? 'bg-[#171513] text-[#F3E5AB]'
                    : 'bg-white border border-[#E8DCC2] text-[#6B655E]'
                }`}
              >
                {promoDraft.showRibbon ? 'Ruban : Affiché' : 'Ruban : Masqué'}
              </button>
            </div>
            <input
              type="text"
              value={promoDraft.ribbonText ?? ''}
              onChange={e => setPromoDraft(prev => ({ ...prev, ribbonText: e.target.value }))}
              placeholder="Offre de Décembre : -15% sur toutes nos fragrances jusqu’au 15 décembre • Livraison Express Dakar (2h-4h)"
              className="w-full text-sm p-3 rounded-xl bg-white border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
            />
          </div>

          {/* Bannières Promo + Upload */}
          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#171513]">Bannières promotionnelles (Accueil & Boutique)</p>
                <p className="text-xs text-[#6B655E]">Téléversez vos propres visuels ou choisissez un format existant.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPromoDraft(prev => ({ ...prev, showBanners: !prev.showBanners }))}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    promoDraft.showBanners
                      ? 'bg-[#171513] text-[#F3E5AB]'
                      : 'bg-white border border-[#E8DCC2] text-[#6B655E]'
                  }`}
                >
                  {promoDraft.showBanners ? 'Bannières : Visibles' : 'Bannières : Masquées'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPromoDraft(prev => ({ ...prev, linkBannersToCampaign: !prev.linkBannersToCampaign }))
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    promoDraft.linkBannersToCampaign
                      ? 'bg-[#967120] text-white'
                      : 'bg-white border border-[#E8DCC2] text-[#6B655E]'
                  }`}
                >
                  {promoDraft.linkBannersToCampaign ? 'Liées aux dates promo' : 'Toujours visibles'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  ['bannerDesktopHome', 'Accueil Desktop (1920×600)'],
                  ['bannerMobileHome', 'Accueil Mobile (1080×1350)'],
                  ['bannerDesktopCatalog', 'Boutique Desktop (1920×600)'],
                  ['bannerMobileCatalog', 'Boutique Mobile (1080×1350)'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="p-3 rounded-2xl bg-white border border-[#E8DCC2] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#171513]">{label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadTargetField(field);
                        bannerUploadRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E8DCC2] hover:border-[#C59B3F] text-[11px] font-bold text-[#171513]"
                    >
                      <Upload className="w-3 h-3 text-[#C59B3F]" />
                      Téléverser
                    </button>
                  </div>
                  {promoDraft[field] && (
                    <div className="relative h-20 w-full rounded-xl overflow-hidden bg-[#171513] border border-[#E8DCC2]">
                      <Image
                        src={promoDraft[field]}
                        alt={label}
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <input
                    type="text"
                    value={promoDraft[field]}
                    onChange={e => setPromoDraft(prev => ({ ...prev, [field]: e.target.value }))}
                    className="w-full text-[11px] p-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] font-mono"
                  />
                  <div className="flex flex-wrap gap-1">
                    {QUICK_PRESETS.map(p => (
                      <button
                        key={p.path}
                        type="button"
                        onClick={() => setPromoDraft(prev => ({ ...prev, [field]: p.path }))}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#FAF8F5] hover:bg-[#FBF4E2] border border-[#E8DCC2] text-[#6B655E]"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isSavingCampaign}
              onClick={handleSaveCampaign}
              className="px-6 py-3 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingCampaign ? 'Enregistrement...' : 'Enregistrer la campagne'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SECTION 2 : REMISES & BADGES PAR PARFUM (UNIFIÉ, SANS CONFLIT)     */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {section === 'catalog' && (
        <div className={`rounded-3xl p-5 sm:p-6 border space-y-5 ${cardBgClass}`}>
          <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-xs text-[#6B655E]">
            <strong className="text-[#171513]">Fonctionnement clair :</strong> Les <strong>badges éditoriaux</strong> (Nouveauté, Best-seller...) décrivent vos parfums en permanence. Pendant une campagne globale, les badges de pourcentage manuels sont interdits pour éviter les doubles affichages.
          </div>

          {/* Recherche + Filtres */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9E968D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher un parfum, une marque ou un badge..."
                className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `Tous (${activeProducts.length})`],
                  ['discounted', `Prix barré (${activeProducts.filter(p => p.originalPrice && p.originalPrice > p.price).length})`],
                  ['badged', `Avec badge (${activeProducts.filter(p => p.badge).length})`],
                  ['duplicate_pct', `Badges % (${duplicatePctProducts.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                    filter === key
                      ? 'bg-[#171513] text-white'
                      : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#6B655E] hover:text-[#171513]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Barre d'actions groupées */}
          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="text-xs font-bold text-[#967120] hover:underline"
              >
                {filteredProducts.length > 0 && filteredProducts.every(p => selectedIds.includes(p.id))
                  ? 'Tout désélectionner'
                  : `Tout sélectionner (${filteredProducts.length})`}
              </button>
              <span className="text-xs font-bold text-[#171513]">
                {selectedIds.length} parfum{selectedIds.length > 1 ? 's' : ''} sélectionné{selectedIds.length > 1 ? 's' : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#E8DCC2]/60">
              {/* Action Remise individuelle (verrouillée si campagne globale active) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-[#6B655E]">Remises individuelles (Prix barré)</span>
                  {campaignActiveNow && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Verrouillé (campagne active)
                    </span>
                  )}
                </div>

                {campaignActiveNow ? (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    La campagne globale (-{promoDraft.discountPercent}%) s’applique à tout le catalogue et remplace les remises manuelles. Désactivez la campagne dans l’onglet 1 pour gérer des remises par parfum.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[10, 15, 20, 25].map(pct => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setBulkDiscount(pct)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
                            bulkDiscount === pct
                              ? 'bg-[#171513] text-[#F3E5AB] border-[#171513]'
                              : 'bg-white border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                          }`}
                        >
                          -{pct}%
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={bulkDiscount}
                        onChange={e => setBulkDiscount(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                        className="w-16 text-xs px-2.5 py-1 rounded-full bg-white border border-[#E8DCC2] text-[#171513]"
                        aria-label="Pourcentage personnalisé"
                      />
                      <button
                        type="button"
                        disabled={busyBulk || selectedIds.length === 0}
                        onClick={() =>
                          applyBulk(
                            p => {
                              const base = p.originalPrice && p.originalPrice > p.price ? p.originalPrice : p.price;
                              return {
                                ...p,
                                originalPrice: base,
                                price: Math.round(base * (1 - bulkDiscount / 100)),
                              };
                            },
                            `Remise -${bulkDiscount}% appliquée à ${selectedIds.length} parfum(s) !`,
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#171513] text-white text-xs font-bold hover:bg-[#C59B3F] disabled:opacity-40"
                      >
                        Appliquer -{bulkDiscount}%
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={500}
                        step={500}
                        value={bulkAmountFcfa}
                        onChange={e => setBulkAmountFcfa(Math.max(500, Number(e.target.value) || 500))}
                        className="w-28 text-xs px-3 py-1.5 rounded-full bg-white border border-[#E8DCC2] text-[#171513]"
                        aria-label="Montant de remise en FCFA"
                      />
                      <button
                        type="button"
                        disabled={busyBulk || selectedIds.length === 0}
                        onClick={() =>
                          applyBulk(
                            p => {
                              const base = p.originalPrice && p.originalPrice > p.price ? p.originalPrice : p.price;
                              return {
                                ...p,
                                originalPrice: base,
                                price: Math.max(500, base - bulkAmountFcfa),
                              };
                            },
                            `Remise -${bulkAmountFcfa.toLocaleString('fr-FR')} FCFA appliquée à ${selectedIds.length} parfum(s) !`,
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-[#967120] text-white text-xs font-bold hover:bg-[#171513] disabled:opacity-40"
                      >
                        Déduire -{bulkAmountFcfa.toLocaleString('fr-FR')} FCFA
                      </button>
                      <button
                        type="button"
                        disabled={busyBulk || selectedIds.length === 0}
                        onClick={() =>
                          applyBulk(
                            p => ({
                              ...p,
                              price: p.originalPrice && p.originalPrice > p.price ? p.originalPrice : p.price,
                              originalPrice: undefined,
                            }),
                            `Prix normaux restaurés sur ${selectedIds.length} parfum(s).`,
                          )
                        }
                        className="px-2.5 py-1.5 rounded-full text-xs font-bold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                      >
                        Retirer prix barré
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Badge éditorial avec garde-fou */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase text-[#6B655E]">Badge :</span>
                  {EDITORIAL_BADGES.map(b => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setCustomBadge(b)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        customBadge === b
                          ? 'bg-[#967120] text-white border-[#967120]'
                          : 'bg-white border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={customBadge}
                    onChange={e => setCustomBadge(e.target.value)}
                    placeholder="Badge personnalisé..."
                    className="flex-1 min-w-[140px] text-xs px-3 py-1.5 rounded-full bg-white border border-[#E8DCC2] text-[#171513]"
                  />
                  <button
                    type="button"
                    disabled={busyBulk || selectedIds.length === 0 || isBlockedPctBadge}
                    onClick={() =>
                      applyBulk(
                        p => ({ ...p, badge: customBadge.trim() }),
                        `Badge « ${customBadge} » appliqué à ${selectedIds.length} parfum(s).`,
                      )
                    }
                    className="px-3.5 py-1.5 rounded-full bg-[#171513] text-white text-xs font-bold hover:bg-[#C59B3F] disabled:opacity-40"
                  >
                    Appliquer
                  </button>
                  <button
                    type="button"
                    disabled={busyBulk || selectedIds.length === 0}
                    onClick={() =>
                      applyBulk(
                        p => ({ ...p, badge: '' }),
                        `Badges retirés sur ${selectedIds.length} parfum(s).`,
                      )
                    }
                    className="px-3 py-1.5 rounded-full bg-white border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-40"
                  >
                    Retirer badge
                  </button>
                </div>
                {isBlockedPctBadge && (
                  <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Badge bloqué : une campagne globale (-{promoDraft.discountPercent}%) est déjà active.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Liste des parfums */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredProducts.map(p => {
              const selected = selectedIds.includes(p.id);
              const hasStrike = Boolean(p.originalPrice && p.originalPrice > p.price);
              return (
                <div
                  key={p.id}
                  onClick={() => toggleSelect(p.id)}
                  className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#FBF4E2] border-[#C59B3F]'
                      : 'bg-white border-[#E8DCC2] hover:border-[#C59B3F]/60'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 ${
                      selected ? 'bg-[#171513] border-[#171513] text-white' : 'border-[#C59B3F]/60 bg-white'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5" />}
                  </div>

                  <div className="relative w-11 h-11 rounded-xl bg-white border border-[#E8DCC2]/60 flex-shrink-0 overflow-hidden">
                    <Image src={p.image} alt={p.name} fill className="object-contain p-1" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#171513] truncate">{p.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                      <span className="font-extrabold text-[#967120]">
                        {p.price.toLocaleString('fr-FR')} FCFA
                      </span>
                      {hasStrike && (
                        <span className="text-[#9E968D] line-through">
                          {p.originalPrice!.toLocaleString('fr-FR')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
                    {p.badge && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E8DCC2] text-[10px] font-bold text-[#171513]">
                        {p.badge}
                        <button
                          type="button"
                          onClick={() => saveProduct({ ...p, badge: '' })}
                          aria-label={`Retirer le badge de ${p.name}`}
                          className="text-[#9E968D] hover:text-rose-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {hasStrike && !campaignActiveNow && (
                      <button
                        type="button"
                        onClick={() =>
                          saveProduct({
                            ...p,
                            price: p.originalPrice!,
                            originalPrice: undefined,
                          })
                        }
                        title="Restaurer le prix normal"
                        className="p-1 rounded-full text-[#9E968D] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SECTION 3 : MISES EN AVANT ACCUEIL                                 */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {section === 'featured' && (
        <div className={`rounded-3xl p-5 sm:p-6 border space-y-5 ${cardBgClass}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-luxury text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C59B3F]" />
                Édition Phare & Sélection du Moment
              </h3>
              <p className="text-xs opacity-75">
                Choisissez le parfum vedette en haut de l’accueil (1 seul) et les parfums de la sélection du moment.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#9E968D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={featuredSearch}
                onChange={e => setFeaturedSearch(e.target.value)}
                placeholder="Filtrer un parfum..."
                className="w-full text-xs pl-9 pr-3 py-2 rounded-full bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {featuredFiltered.map(p => {
              const isHero = heroProduct?.id === p.id;
              const isPop = Boolean(p.isPopular);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-[#E8DCC2]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-10 h-10 rounded-xl bg-white border border-[#E8DCC2]/60 flex-shrink-0 overflow-hidden">
                      <Image src={p.image} alt={p.name} fill className="object-contain p-1" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#171513] truncate">{p.name}</p>
                      <p className="text-[11px] text-[#6B655E]">{p.brand}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setHeroProduct(p.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                        isHero
                          ? 'bg-[#171513] text-[#F3E5AB] border-[#171513]'
                          : 'bg-[#FAF8F5] border-[#E8DCC2] text-[#6B655E] hover:text-[#171513]'
                      }`}
                    >
                      {isHero ? '★ Phare' : 'Phare'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSelectionDuMoment(p.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                        isPop
                          ? 'bg-[#967120] text-white border-[#967120]'
                          : 'bg-[#FAF8F5] border-[#E8DCC2] text-[#6B655E] hover:text-[#171513]'
                      }`}
                    >
                      {isPop ? '✓ Sélection' : 'Sélection'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
