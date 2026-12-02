'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { 
  Lock, 
  KeyRound, 
  Sparkles, 
  Package, 
  Image as ImageIcon, 
  Truck, 
  HelpCircle, 
  Settings, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  Check, 
  AlertCircle, 
  Eye, 
  ArrowLeft, 
  Percent, 
  Tag, 
  Phone, 
  MapPin, 
  Mail, 
  ShieldCheck, 
  LogOut,
  Search,
  LayoutGrid,
  List,
  Upload,
  Sun,
  Moon,
  AlertTriangle,
  X,
  Menu,
  ChevronRight,
  Database,
  CloudUpload,
  RefreshCw,
  Download,
  FileJson,
  Filter,
  Copy,
  SlidersHorizontal,
  FolderSync,
  ExternalLink,
  Award,
  Flame,
  Star,
  Clock,
  Banknote,
  MessageCircle,
  ShoppingBag,
  User,
  Loader2,
  ArrowDownRight,
  Zap,
  CheckSquare,
  Square,
  RotateCcw,
  Archive,
  ArchiveRestore,
  ChevronLeft,
  Box,
  BarChart3,
} from 'lucide-react';
import { siteConfig } from '@/config/site';
import { PerfumeProduct, EditorialBanner, ShippingZone, FAQItem, ScentFamily, SiteBackup, Order, OrderItem, OrderStatus, PaymentStatus } from '@/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useStore } from '@/context/StoreContext';
import { isPromoActive, isoToLocalInput, localInputToIso, type PromoConfig } from '@/lib/promo';
import { isTestOrder } from '@/lib/testOrder';
import { compareNewestFirst } from '@/lib/productSort';
import { availableFamilies, brandFacets, matchesSearchQuery } from '@/lib/productSearch';
import StatsPanel from '@/components/admin/StatsPanel';

export default function AdminDashboardPage() {
  const {
    products,
    banners,
    shippingZones,
    faqs,
    contact,
    social,
    heroProduct,
    selectionDuMoment,
    orders,
    freeForAllDelivery,
    promoConfig,
    saveProduct,
    deleteProduct,
    setHeroProduct,
    toggleSelectionDuMoment,
    saveOrder,
    updateOrderStatus,
    deleteOrder,
    updateSettings,
    saveDeliverySettings,
    savePromoConfig,
    refreshStore,
  } = useStore();

  // Theme Toggle: default is 'light' (clean luxury cream white), switchable to 'dark'
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Drawer Menu State (Portal level slide-in drawer from right side)
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);

  // Active Tab & Unsaved Changes Detection
  const [activeTab, setActiveTab] = useState<'orders' | 'products' | 'promotions' | 'banners' | 'shipping' | 'faq' | 'supabase' | 'settings' | 'stats'>('orders');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<string | null>(null);

  // Restore activeTab from localStorage
  useEffect(() => {
    try {
      const savedTab = localStorage.getItem('mg_admin_active_tab');
      if (savedTab && ['orders', 'products', 'promotions', 'banners', 'shipping', 'faq', 'supabase', 'settings', 'stats'].includes(savedTab)) {
        setActiveTab(savedTab as any);
      }
    } catch (_) {}
  }, []);

  // Orders Management States
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<string>('all');
  const [selectedOrderForView, setSelectedOrderForView] = useState<Order | null>(null);

  // Archive des commandes : par défaut on n'affiche que ce qui reste à faire.
  // Les commandes livrées et annulées sont de l'historique — utiles à
  // consulter, mais elles ne doivent pas noyer la commande du jour.
  const [orderArchiveTab, setOrderArchiveTab] = useState<'open' | 'delivered' | 'cancelled' | 'all'>('open');

  // Article agrandi dans la fenêtre d'aperçu (nom complet du parfum, prix unitaire).
  const [previewItem, setPreviewItem] = useState<{ item: OrderItem; order: Order } | null>(null);

  // Échap ferme l'aperçu. L'écouteur n'est posé que pendant que la fenêtre est
  // ouverte, et toujours retiré au démontage, sinon il resterait accroché au
  // document après la fermeture.
  useEffect(() => {
    if (!previewItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewItem]);

  // Products View Mode: 'cards' or 'list'
  const [productsViewMode, setProductsViewMode] = useState<'cards' | 'list'>('cards');

  // Products Tab Filter: 'active' (default catalogue) or 'archived'
  const [productArchiveTab, setProductArchiveTab] = useState<'active' | 'archived'>('active');

  // Products Pagination
  const [adminProductPage, setAdminProductPage] = useState<number>(1);
  const adminProductsPerPage = 12;

  // Bulk Product Management
  const [selectedAdminProductIds, setSelectedAdminProductIds] = useState<string[]>([]);
  const [isBulkApplying, setIsBulkApplying] = useState(false);

  // Products Filters & Sorting
  const [filterFamily, setFilterFamily] = useState<string>('all');
  const [filterBrand, setFilterBrand] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('default');

  // Local Editable States for Forms
  const [localBanners, setLocalBanners] = useState<EditorialBanner[]>(banners);
  const [localShipping, setLocalShipping] = useState<ShippingZone[]>(shippingZones);
  const [localFaqs, setLocalFaqs] = useState<FAQItem[]>(faqs);
  const [localContact, setLocalContact] = useState(contact);
  const [localSocial, setLocalSocial] = useState(social);

  useEffect(() => { setLocalBanners(banners); }, [banners]);
  useEffect(() => { setLocalShipping(shippingZones); }, [shippingZones]);
  useEffect(() => { setLocalFaqs(faqs); }, [faqs]);
  useEffect(() => { setLocalContact(contact); }, [contact]);
  useEffect(() => { setLocalSocial(social); }, [social]);

  // Snapshots State (Supabase Cloud List)
  const [snapshots, setSnapshots] = useState<SiteBackup[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [newSnapshotName, setNewSnapshotName] = useState('');
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [restoringSnapshotId, setRestoringSnapshotId] = useState<string | null>(null);
  const [hasCopiedSql, setHasCopiedSql] = useState(false);

  // Restauration de snapshot : le mot de passe est exigé puis revérifié auprès
  // de Supabase Auth avant d'écraser quoi que ce soit. Le mot de passe vit
  // uniquement dans cet état et repart à zéro dès la fermeture de la boîte.
  const [snapshotPendingRestore, setSnapshotPendingRestore] = useState<SiteBackup | null>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [isVerifyingRestore, setIsVerifyingRestore] = useState(false);

  // Suppression de snapshot : confirmation obligatoire, pas de mot de passe.
  const [snapshotPendingDelete, setSnapshotPendingDelete] = useState<SiteBackup | null>(null);

  // Suppression de parfum : la boîte de dialogue propose l'archivage
  // (isArchived) plutôt que la suppression définitive.
  const [productPendingDelete, setProductPendingDelete] = useState<PerfumeProduct | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<PerfumeProduct | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [isSavingProductModal, setIsSavingProductModal] = useState(false);

  // Promotions & Badges Studio Advanced State
  const [promoSubTab, setPromoSubTab] = useState<'featured' | 'discounts' | 'badges' | 'campaigns'>('featured');
  const [promoDraft, setPromoDraft] = useState<PromoConfig>(promoConfig);
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);

  useEffect(() => {
    setPromoDraft(promoConfig);
  }, [promoConfig]);
  const [promoSearch, setPromoSearch] = useState<string>('');
  const [heroSearch, setHeroSearch] = useState<string>('');
  const [selectedPromoProductIds, setSelectedPromoProductIds] = useState<string[]>([]);
  const [bulkDiscountPercent, setBulkDiscountPercent] = useState<number>(10);
  const [bulkCustomBadge, setBulkCustomBadge] = useState<string>('Offre Spéciale');
  const [isApplyingBulkPromo, setIsApplyingBulkPromo] = useState(false);

  // Image & JSON File Upload Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerFileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const [activeBannerIndexForUpload, setActiveBannerIndexForUpload] = useState<number | null>(null);

  // Global Feedback Message
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isNavDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isNavDrawerOpen]);

  // Loading state for login
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Check Supabase Auth Session & Local Fallback (persisting across page reloads)
  useEffect(() => {
    const checkSession = async () => {
      try {
        // Accès accordé uniquement par une session Supabase Auth réelle :
        // aucun drapeau côté client ne peut ouvrir l'administration.
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data?.session) {
            setIsAuthenticated(true);
            setIsAuthChecking(false);
            return;
          }
        }
        // Purge l'ancien drapeau laissé par une version précédente.
        try {
          localStorage.removeItem('mg_admin_auth');
          sessionStorage.removeItem('mg_admin_auth');
        } catch (_) {}
      } catch (_) {
      } finally {
        setIsAuthChecking(false);
      }
    };
    checkSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLogin = adminEmail.trim().toLowerCase();
    const cleanPass = adminPassword.trim();
    setIsLoggingIn(true);
    setAuthError('');

    try {
      // Map 'admin' alias to the registered Supabase Auth email
      const emailToAuth = cleanLogin === 'admin' ? 'admin@mgperfume.store' : cleanLogin;

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailToAuth,
          password: cleanPass,
        });

        if (!error && data.session) {
          setIsAuthenticated(true);
          setAuthError('');
          // Les commandes sont désormais privées (RLS) : la lecture n'aboutit
          // qu'avec une session ouverte. On recharge donc après connexion.
          await refreshStore();
          return;
        }

        setAuthError(error ? error.message : 'Identifiants invalides.');
      } else {
        setAuthError('Configuration Supabase manquante : connexion impossible.');
      }
    } catch (err: any) {
      setAuthError('Erreur de connexion : ' + (err.message || err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setIsAuthenticated(false);
    setIsNavDrawerOpen(false);
    try {
      localStorage.removeItem('mg_admin_auth');
      sessionStorage.removeItem('mg_admin_auth');
      localStorage.removeItem('mg_admin_active_tab');
    } catch (_) {}
  };

  const showFeedback = (msg: string) => {
    setSaveMessage(msg);
    setHasUnsavedChanges(false);
    setTimeout(() => setSaveMessage(null), 3000);
  };

  // Safe Tab Switcher with Unsaved Warning & Persistence
  const handleTabClick = (tab: typeof activeTab) => {
    setIsNavDrawerOpen(false);
    if (hasUnsavedChanges && tab !== activeTab) {
      setPendingTabSwitch(tab);
    } else {
      setActiveTab(tab);
      try { localStorage.setItem('mg_admin_active_tab', tab); } catch (_) {}
    }
  };

  // Product Image Upload (Convert to base64 preview)
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editingProduct) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditingProduct({
          ...editingProduct,
          image: reader.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // Banner Image Upload
  const handleBannerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeBannerIndexForUpload !== null) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalBanners(prev => prev.map((b, i) => i === activeBannerIndexForUpload ? { ...b, image: reader.result as string } : b));
        setHasUnsavedChanges(true);
      };
      reader.readAsDataURL(file);
    }
  };

  // Product Handlers
  const handleOpenAddProduct = () => {
    setEditingProduct({
      id: `product-${Date.now()}`,
      name: '',
      brand: 'MG Perfume',
      tagline: '',
      price: 25000,
      originalPrice: undefined,
      volume: '100 ml',
      image: '/images/products/khamrah-waha.jpg',
      family: 'oriental',
      categoryLabel: 'Eau de Parfum',
      badge: '',
      topNotes: ['Note de tête 1', 'Note de tête 2'],
      heartNotes: ['Note de cœur 1', 'Note de cœur 2'],
      baseNotes: ['Note de fond 1', 'Note de fond 2'],
      description: '',
      isPopular: false,
      isHero: false,
    });
    setIsProductModalOpen(true);
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    setIsSavingProductModal(true);
    const result = await saveProduct(editingProduct);
    setIsSavingProductModal(false);

    if (result.success) {
      showFeedback('Parfum enregistré et synchronisé avec succès !');
      setIsProductModalOpen(false);
      setEditingProduct(null);
    } else {
      alert('Erreur lors de l’enregistrement : ' + result.error);
    }
  };

  // Ouvre la boîte de dialogue de suppression : elle détaille ce qui disparaît
  // du site et propose l'archivage, plus sûr, juste à côté du bouton danger.
  const handleDeleteProductConfirm = (product: PerfumeProduct) => {
    setProductPendingDelete(product);
  };

  // Archivage depuis la boîte de dialogue : le parfum sort de la boutique
  // publique (voir le filtre !isArchived du catalogue) mais reste en base,
  // donc récupérable depuis l'onglet « Produits Archivés / Masqués ».
  const handleArchiveFromDeleteDialog = async () => {
    const product = productPendingDelete;
    if (!product) return;
    setIsDeletingProduct(true);
    const res = await saveProduct({ ...product, isArchived: true });
    setIsDeletingProduct(false);
    setProductPendingDelete(null);
    if (res.success) {
      showFeedback(`"${product.name}" archivé et masqué de la boutique !`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Suppression définitive : n'est appelée qu'après un clic explicite sur
  // « Supprimer » à l'intérieur de la boîte de dialogue.
  const handleConfirmDeleteProduct = async () => {
    const product = productPendingDelete;
    if (!product) return;
    setIsDeletingProduct(true);
    const res = await deleteProduct(product.id);
    setIsDeletingProduct(false);
    setProductPendingDelete(null);
    if (res.success) {
      showFeedback('Parfum supprimé du catalogue');
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Switch Édition Phare
  const handleSelectHero = async (id: string) => {
    const res = await setHeroProduct(id);
    if (res.success) {
      showFeedback('Édition Phare mise à jour avec succès !');
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Toggle Sélection du Moment
  const handleTogglePopular = async (id: string) => {
    const res = await toggleSelectionDuMoment(id);
    if (res.success) {
      showFeedback('Sélection du Moment mise à jour !');
    } else {
      alert(res.error);
    }
  };

  // Quick Apply Discount to a Single Product (e.g. -10%, -15%, -20%, -30%)
  const handleApplyQuickDiscount = async (product: PerfumeProduct, discountPercent: number) => {
    const basePrice = product.originalPrice || product.price;
    const discountedPrice = Math.round((basePrice * (100 - discountPercent)) / 100 / 1000) * 1000;
    const updated: PerfumeProduct = {
      ...product,
      originalPrice: basePrice,
      price: discountedPrice,
      badge: product.badge || `-${discountPercent}%`,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(`Promotion -${discountPercent}% appliquée à ${product.name} !`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Remove Promotion / Reset Regular Price
  const handleRemoveDiscount = async (product: PerfumeProduct) => {
    const updated: PerfumeProduct = {
      ...product,
      price: product.originalPrice || product.price,
      originalPrice: undefined,
      badge: product.badge && product.badge.startsWith('-') ? undefined : product.badge,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(`Promotion retirée pour ${product.name}`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Toggle Rupture de Stock
  const handleToggleInStock = async (product: PerfumeProduct) => {
    const updated: PerfumeProduct = {
      ...product,
      inStock: product.inStock === false ? true : false,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(updated.inStock ? `"${product.name}" est de nouveau En Stock !` : `"${product.name}" marqué En Rupture de Stock !`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Toggle Masquer / Archiver Produit
  const handleToggleArchive = async (product: PerfumeProduct) => {
    const updated: PerfumeProduct = {
      ...product,
      isArchived: !product.isArchived,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(updated.isArchived ? `"${product.name}" archivé et masqué de la boutique !` : `"${product.name}" restauré dans le catalogue actif !`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Toggle Livraison Gratuite
  const handleToggleFreeDelivery = async (product: PerfumeProduct) => {
    const updated: PerfumeProduct = {
      ...product,
      freeDelivery: !product.freeDelivery,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(updated.freeDelivery ? `Livraison Gratuite activée pour "${product.name}" !` : `Livraison Gratuite désactivée pour "${product.name}"`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Bulk Actions Handlers for Products
  const handleBulkAction = async (action: 'archive' | 'unarchive' | 'out_of_stock' | 'in_stock' | 'free_delivery_on' | 'free_delivery_off' | 'delete') => {
    if (selectedAdminProductIds.length === 0) {
      alert('Veuillez sélectionner au moins un parfum.');
      return;
    }

    if (action === 'delete' && !confirm(`Voulez-vous vraiment supprimer définitivement ${selectedAdminProductIds.length} parfum(s) ?`)) {
      return;
    }

    setIsBulkApplying(true);
    let count = 0;

    for (const id of selectedAdminProductIds) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;

      if (action === 'delete') {
        const res = await deleteProduct(id);
        if (res.success) count++;
      } else {
        const updated: PerfumeProduct = { ...prod };
        if (action === 'archive') updated.isArchived = true;
        if (action === 'unarchive') updated.isArchived = false;
        if (action === 'out_of_stock') updated.inStock = false;
        if (action === 'in_stock') updated.inStock = true;
        if (action === 'free_delivery_on') updated.freeDelivery = true;
        if (action === 'free_delivery_off') updated.freeDelivery = false;

        const res = await saveProduct(updated);
        if (res.success) count++;
      }
    }

    setIsBulkApplying(false);
    setSelectedAdminProductIds([]);
    showFeedback(`Action groupée exécutée avec succès sur ${count} parfum(s) !`);
  };

  // Quick Set Badge on a Product
  const handleSetProductBadge = async (product: PerfumeProduct, badgeName: string | undefined) => {
    const updated: PerfumeProduct = {
      ...product,
      badge: badgeName || undefined,
    };
    const res = await saveProduct(updated);
    if (res.success) {
      showFeedback(badgeName ? `Badge "${badgeName}" appliqué !` : `Badge retiré pour ${product.name}`);
    } else {
      alert('Erreur : ' + res.error);
    }
  };

  // Bulk Apply Discount to Selected Products
  const handleBulkApplyDiscount = async () => {
    if (selectedPromoProductIds.length === 0) {
      alert('Veuillez sélectionner au moins un parfum.');
      return;
    }
    if (bulkDiscountPercent <= 0 || bulkDiscountPercent >= 100) {
      alert('Le pourcentage doit être compris entre 1% et 99%.');
      return;
    }

    setIsApplyingBulkPromo(true);
    let successCount = 0;

    for (const id of selectedPromoProductIds) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      const basePrice = prod.originalPrice || prod.price;
      const discountedPrice = Math.round((basePrice * (100 - bulkDiscountPercent)) / 100 / 1000) * 1000;
      const updated: PerfumeProduct = {
        ...prod,
        originalPrice: basePrice,
        price: discountedPrice,
        badge: prod.badge || `-${bulkDiscountPercent}%`,
      };
      const res = await saveProduct(updated);
      if (res.success) successCount++;
    }

    setIsApplyingBulkPromo(false);
    setSelectedPromoProductIds([]);
    showFeedback(`Promotion -${bulkDiscountPercent}% appliquée à ${successCount} parfum(s) !`);
  };

  // Bulk Apply Badge to Selected Products
  const handleBulkApplyBadge = async (badgeToApply: string | undefined) => {
    if (selectedPromoProductIds.length === 0) {
      alert('Veuillez sélectionner au moins un parfum.');
      return;
    }

    setIsApplyingBulkPromo(true);
    let successCount = 0;

    for (const id of selectedPromoProductIds) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      const updated: PerfumeProduct = {
        ...prod,
        badge: badgeToApply || undefined,
      };
      const res = await saveProduct(updated);
      if (res.success) successCount++;
    }

    setIsApplyingBulkPromo(false);
    setSelectedPromoProductIds([]);
    showFeedback(badgeToApply ? `Badge "${badgeToApply}" appliqué à ${successCount} parfum(s) !` : `Badges retirés pour ${successCount} parfum(s)`);
  };

  // Bulk Clear All Promotions from Selected Products
  const handleBulkClearDiscounts = async () => {
    if (selectedPromoProductIds.length === 0) {
      alert('Veuillez sélectionner au moins un parfum.');
      return;
    }

    setIsApplyingBulkPromo(true);
    let successCount = 0;

    for (const id of selectedPromoProductIds) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      const updated: PerfumeProduct = {
        ...prod,
        price: prod.originalPrice || prod.price,
        originalPrice: undefined,
        badge: prod.badge && prod.badge.startsWith('-') ? undefined : prod.badge,
      };
      const res = await saveProduct(updated);
      if (res.success) successCount++;
    }

    setIsApplyingBulkPromo(false);
    setSelectedPromoProductIds([]);
    showFeedback(`Promotions réinitialisées pour ${successCount} parfum(s)`);
  };

  // Banner Handlers (Max 6 banners limit)
  const handleAddBanner = () => {
    if (localBanners.length >= 6) {
      alert('Limite maximale de 6 bannières atteinte.');
      return;
    }
    const newBanner: EditorialBanner = {
      id: `banner-${Date.now()}`,
      tag: 'Nouvelle Collection',
      title: 'TITRE DE LA BANNIÈRE',
      image: '/images/shooting/naimez-que-moi-model.jpg',
      alt: 'Nouvelle bannière shooting',
      linkText: 'Découvrir',
      href: '/boutique',
      bgColor: '#171513',
      objectPosition: 'center',
    };
    setLocalBanners(prev => [...prev, newBanner]);
    setHasUnsavedChanges(true);
  };

  const handleDeleteBanner = (id: string) => {
    if (confirm('Voulez-vous supprimer cette bannière de shooting ?')) {
      setLocalBanners(prev => prev.filter(b => b.id !== id));
      setHasUnsavedChanges(true);
      showFeedback('Bannière supprimée');
    }
  };

  // Fetch Snapshots from Supabase
  const fetchSnapshots = useCallback(async () => {
    if (!supabase) return;
    setIsLoadingSnapshots(true);
    try {
      const { data, error } = await supabase
        .from('site_backups')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setSnapshots(data as SiteBackup[]);
      }
    } catch (err) {
      console.warn('Error loading snapshots:', err);
    } finally {
      setIsLoadingSnapshots(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'supabase') {
      fetchSnapshots();
    }
  }, [activeTab, fetchSnapshots]);

  // Create Named Snapshot
  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      alert('Supabase n’est pas configuré.');
      return;
    }

    const title = newSnapshotName.trim() || `Sauvegarde du ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`;
    setIsCreatingSnapshot(true);
    try {
      const newBackup: SiteBackup = {
        id: `snapshot-${Date.now()}`,
        backup_name: title,
        products_data: products,
        banners_data: localBanners,
        shipping_data: localShipping,
        faqs_data: localFaqs,
        contact_data: localContact,
        social_data: localSocial,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from('site_backups').insert(newBackup);
      if (error) throw error;

      setNewSnapshotName('');
      showFeedback('Snapshot enregistré avec succès !');
      await fetchSnapshots();
    } catch (err: any) {
      alert('Erreur lors de la création du snapshot : ' + (err.message || err));
    } finally {
      setIsCreatingSnapshot(false);
    }
  };

  // Ouvre la boîte de dialogue de restauration : le mot de passe n'est
  // demandé qu'ici, jamais stocké, et repart à zéro à chaque ouverture.
  const handleRestoreSnapshot = (snapshot: SiteBackup) => {
    setRestorePassword('');
    setRestoreError('');
    setSnapshotPendingRestore(snapshot);
  };

  const handleCancelRestoreSnapshot = () => {
    setSnapshotPendingRestore(null);
    setRestorePassword('');
    setRestoreError('');
  };

  // Vérification du mot de passe puis restauration. Aucun mot de passe n'est
  // écrit dans le code : on redemande à Supabase Auth de valider l'identité de
  // l'admin déjà connecté (l'email vient de la session en cours).
  const handleConfirmRestoreSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    const snapshot = snapshotPendingRestore;
    if (!snapshot) return;

    if (!supabase) {
      setRestoreError('Supabase n’est pas configuré : restauration impossible.');
      return;
    }

    const password = restorePassword.trim();
    if (!password) {
      setRestoreError('Saisissez votre mot de passe pour continuer.');
      return;
    }

    setIsVerifyingRestore(true);
    setRestoreError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const email = userData?.user?.email;
      if (!email) {
        setRestoreError('Session expirée : reconnectez-vous pour restaurer.');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setRestoreError('Mot de passe incorrect.');
        return;
      }
    } catch (err: any) {
      setRestoreError('Vérification impossible : ' + (err.message || err));
      return;
    } finally {
      setIsVerifyingRestore(false);
    }

    // Mot de passe confirmé : on ferme la boîte et on enchaîne sur la
    // restauration, dont la logique reste inchangée.
    setSnapshotPendingRestore(null);
    setRestorePassword('');
    await performRestoreSnapshot(snapshot);
  };

  // Restore Snapshot
  //
  // ── Ce que cette fonction restaure, et pourquoi tout ──────────────────────
  // handleCreateSnapshot enregistre SIX collections : produits, bannières,
  // frais de livraison, FAQ, coordonnées, réseaux sociaux. Pendant longtemps,
  // seuls les produits revenaient : le vendeur croyait restaurer sa boutique
  // et n'en récupérait qu'un cinquième. Les cinq autres sont désormais
  // réécrites ici, avec les MÊMES conversions de champs que les boutons
  // « Enregistrer » de chaque onglet (bannières camelCase → colonnes, FAQ
  // renumérotées, réglages via updateSettings) : restaurer doit produire
  // exactement ce qu'aurait produit l'enregistrement manuel.
  //
  // Chaque collection est gardée deux fois : `Array.isArray` ET une longueur
  // non nulle. Un instantané ancien, créé avant qu'une collection existe,
  // arrive avec un tableau vide ; le restaurer effacerait le contenu actuel au
  // lieu de le remettre. Une table que l'instantané ne couvre pas n'est donc
  // jamais touchée.
  const performRestoreSnapshot = async (snapshot: SiteBackup) => {
    setRestoringSnapshotId(snapshot.id);
    try {
      if (supabase) {
        if (Array.isArray(snapshot.products_data) && snapshot.products_data.length > 0) {
          const formatted = snapshot.products_data.map(p => ({
            id: p.id,
            name: p.name,
            brand: p.brand || 'MG Perfume',
            tagline: p.tagline || '',
            price: p.price,
            original_price: p.originalPrice || null,
            volume: p.volume || '100 ml',
            image: p.image,
            family: p.family || 'oriental',
            category_label: p.categoryLabel || 'Eau de Parfum',
            badge: p.badge || null,
            top_notes: p.topNotes || [],
            heart_notes: p.heartNotes || [],
            base_notes: p.baseNotes || [],
            description: p.description || '',
            is_popular: Boolean(p.isPopular),
            is_archived: Boolean(p.isArchived),
          }));
          await supabase.from('products').upsert(formatted, { onConflict: 'id' });
        }

        if (Array.isArray(snapshot.banners_data) && snapshot.banners_data.length > 0) {
          const formatted = snapshot.banners_data.map((b, i) => ({
            id: b.id,
            tag: b.tag,
            title: b.title,
            image: b.image,
            alt: b.alt || 'Bannière MG Perfume',
            link_text: b.linkText || 'Découvrir',
            href: b.href || '/boutique',
            bg_color: b.bgColor || '#171513',
            object_position: b.objectPosition || 'center',
            display_order: i,
          }));
          await supabase.from('editorial_banners').upsert(formatted, { onConflict: 'id' });
        }

        if (Array.isArray(snapshot.shipping_data) && snapshot.shipping_data.length > 0) {
          await supabase.from('shipping_zones').upsert(snapshot.shipping_data, { onConflict: 'id' });
        }

        if (Array.isArray(snapshot.faqs_data) && snapshot.faqs_data.length > 0) {
          const formatted = snapshot.faqs_data.map((f, i) => ({
            id: `faq-${i}`,
            q: f.q,
            a: f.a,
            display_order: i,
          }));
          await supabase.from('faqs').upsert(formatted, { onConflict: 'id' });
        }

        if (snapshot.contact_data || snapshot.social_data) {
          await updateSettings(
            snapshot.contact_data ?? contact,
            snapshot.social_data ?? social,
          );
        }
      }

      await refreshStore();
      showFeedback('Boutique restaurée avec succès !');
    } catch (err: any) {
      alert('Erreur lors de la restauration : ' + (err.message || err));
    } finally {
      setRestoringSnapshotId(null);
    }
  };

  // Suppression de snapshot : plus de confirm() natif, on passe par la même
  // boîte de dialogue stylée (sans mot de passe, un snapshot reste recréable).
  const handleDeleteSnapshot = (snapshot: SiteBackup) => {
    setSnapshotPendingDelete(snapshot);
  };

  const handleConfirmDeleteSnapshot = async () => {
    const snapshot = snapshotPendingDelete;
    if (!snapshot) return;
    setSnapshotPendingDelete(null);
    try {
      if (supabase) {
        await supabase.from('site_backups').delete().eq('id', snapshot.id);
        setSnapshots(prev => prev.filter(s => s.id !== snapshot.id));
        showFeedback('Snapshot supprimé');
      }
    } catch (err: any) {
      alert('Erreur lors de la suppression : ' + (err.message || err));
    }
  };

  // Copy SQL script
  const handleCopySql = () => {
    const SQL_TEXT = `-- ==============================================================================
-- MG PERFUME - SUPABASE DATABASE SCHEMA & POLICIES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'MG Perfume',
  tagline TEXT,
  price NUMERIC NOT NULL,
  original_price NUMERIC,
  volume TEXT NOT NULL DEFAULT '100 ml',
  image TEXT NOT NULL,
  family TEXT NOT NULL DEFAULT 'oriental',
  category_label TEXT DEFAULT 'Eau de Parfum',
  badge TEXT,
  top_notes TEXT[] DEFAULT '{}',
  heart_notes TEXT[] DEFAULT '{}',
  base_notes TEXT[] DEFAULT '{}',
  description TEXT,
  is_popular BOOLEAN DEFAULT false,
  is_hero BOOLEAN DEFAULT false,
  in_stock BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.editorial_banners (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL,
  title TEXT NOT NULL,
  image TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT 'Bannière MG Perfume',
  link_text TEXT NOT NULL DEFAULT 'Découvrir',
  href TEXT NOT NULL DEFAULT '/boutique',
  bg_color TEXT NOT NULL DEFAULT '#171513',
  object_position TEXT NOT NULL DEFAULT 'center',
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  delay TEXT NOT NULL,
  price NUMERIC NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.faqs (
  id TEXT PRIMARY KEY,
  q TEXT NOT NULL,
  a TEXT NOT NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_backups (
  id TEXT PRIMARY KEY DEFAULT 'latest',
  backup_name TEXT NOT NULL DEFAULT 'Configuration Globale',
  products_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  banners_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  shipping_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  faqs_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  contact_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  social_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- SÉCURITÉ (RLS) — LECTURE PUBLIQUE DU CONTENU VITRINE, ÉCRITURE ADMIN SEULE
--
-- ⚠ Chaque policy est limitée par une clause « TO ». Une policy sans « TO »
--   s'applique à PUBLIC, donc à « anon » — et la clé « anon » est PUBLIQUE : elle
--   est livrée dans le bundle JavaScript du site statique.
--   « orders » (nom, téléphone, adresse) et « site_backups » ne sont jamais
--   lisibles publiquement.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_admins ENABLE ROW LEVEL SECURITY;
-- RLS activée sans policy : PostgREST refuse tout accès à anon et authenticated.
REVOKE ALL ON public.site_admins FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.site_admins TO service_role;

-- Vrai si l'appelant est administrateur du site.
CREATE OR REPLACE FUNCTION public.is_site_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $fn$ SELECT EXISTS (SELECT 1 FROM public.site_admins a WHERE a.user_id = auth.uid()) $fn$;

-- Une fonction est exécutable par PUBLIC par défaut : c'est exactement l'oubli
-- qui avait rendu l'ancien helper « exec_sql » exploitable par n'importe qui.
REVOKE ALL ON FUNCTION public.is_site_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_site_admin() TO authenticated, service_role;

-- Rattache le compte administrateur par son e-mail (rien si le compte n'existe pas).
INSERT INTO public.site_admins (user_id, email)
SELECT u.id, u.email FROM auth.users u WHERE u.email = 'admin@mgperfume.store'
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.products          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_backups      ENABLE ROW LEVEL SECURITY;

-- ── products ──────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Full access products" ON public.products;
DROP POLICY IF EXISTS "Admin insert products" ON public.products;
DROP POLICY IF EXISTS "Admin update products" ON public.products;
DROP POLICY IF EXISTS "Admin delete products" ON public.products;
CREATE POLICY "Public read products" ON public.products
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin insert products" ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin update products" ON public.products
  FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin delete products" ON public.products
  FOR DELETE TO authenticated USING (public.is_site_admin());

-- ── editorial_banners ─────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Public read banners" ON public.editorial_banners;
DROP POLICY IF EXISTS "Full access banners" ON public.editorial_banners;
DROP POLICY IF EXISTS "Admin insert banners" ON public.editorial_banners;
DROP POLICY IF EXISTS "Admin update banners" ON public.editorial_banners;
DROP POLICY IF EXISTS "Admin delete banners" ON public.editorial_banners;
CREATE POLICY "Public read banners" ON public.editorial_banners
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin insert banners" ON public.editorial_banners
  FOR INSERT TO authenticated WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin update banners" ON public.editorial_banners
  FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin delete banners" ON public.editorial_banners
  FOR DELETE TO authenticated USING (public.is_site_admin());

-- ── shipping_zones ────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Public read shipping" ON public.shipping_zones;
DROP POLICY IF EXISTS "Full access shipping" ON public.shipping_zones;
DROP POLICY IF EXISTS "Admin insert shipping" ON public.shipping_zones;
DROP POLICY IF EXISTS "Admin update shipping" ON public.shipping_zones;
DROP POLICY IF EXISTS "Admin delete shipping" ON public.shipping_zones;
CREATE POLICY "Public read shipping" ON public.shipping_zones
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin insert shipping" ON public.shipping_zones
  FOR INSERT TO authenticated WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin update shipping" ON public.shipping_zones
  FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin delete shipping" ON public.shipping_zones
  FOR DELETE TO authenticated USING (public.is_site_admin());

-- ── faqs ──────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Public read faqs" ON public.faqs;
DROP POLICY IF EXISTS "Full access faqs" ON public.faqs;
DROP POLICY IF EXISTS "Admin insert faqs" ON public.faqs;
DROP POLICY IF EXISTS "Admin update faqs" ON public.faqs;
DROP POLICY IF EXISTS "Admin delete faqs" ON public.faqs;
CREATE POLICY "Public read faqs" ON public.faqs
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin insert faqs" ON public.faqs
  FOR INSERT TO authenticated WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin update faqs" ON public.faqs
  FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin delete faqs" ON public.faqs
  FOR DELETE TO authenticated USING (public.is_site_admin());

-- ── site_backups — PRIVÉ (un snapshot contient tout le catalogue) ─────────
DROP POLICY IF EXISTS "Public read backups" ON public.site_backups;
DROP POLICY IF EXISTS "Full access backups" ON public.site_backups;
DROP POLICY IF EXISTS "Admin read backups" ON public.site_backups;
DROP POLICY IF EXISTS "Admin insert backups" ON public.site_backups;
DROP POLICY IF EXISTS "Admin update backups" ON public.site_backups;
DROP POLICY IF EXISTS "Admin delete backups" ON public.site_backups;
CREATE POLICY "Admin read backups" ON public.site_backups
  FOR SELECT TO authenticated USING (public.is_site_admin());
CREATE POLICY "Admin insert backups" ON public.site_backups
  FOR INSERT TO authenticated WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin update backups" ON public.site_backups
  FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
CREATE POLICY "Admin delete backups" ON public.site_backups
  FOR DELETE TO authenticated USING (public.is_site_admin());

-- ── orders et site_settings ───────────────────────────────────────────────
-- Ces deux tables ne sont pas créées ci-dessus : elles sont durcies seulement
-- si elles existent, pour que ce script reste rejouable sur une base neuve.
DO $guard$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public select own order" ON public.orders';
    EXECUTE 'DROP POLICY IF EXISTS "Full access orders" ON public.orders';
    EXECUTE 'DROP POLICY IF EXISTS "Admin read orders" ON public.orders';
    EXECUTE 'DROP POLICY IF EXISTS "Admin update orders" ON public.orders';
    EXECUTE 'DROP POLICY IF EXISTS "Admin delete orders" ON public.orders';
    EXECUTE 'CREATE POLICY "Admin read orders" ON public.orders FOR SELECT TO authenticated USING (public.is_site_admin())';
    EXECUTE 'CREATE POLICY "Admin update orders" ON public.orders FOR UPDATE TO authenticated USING (public.is_site_admin()) WITH CHECK (public.is_site_admin())';
    EXECUTE 'CREATE POLICY "Admin delete orders" ON public.orders FOR DELETE TO authenticated USING (public.is_site_admin())';
    -- Aucune policy INSERT : la commande passe par le RPC create_order
    -- (SECURITY DEFINER), qui recalcule prix et livraison côté serveur.
  END IF;

  IF to_regclass('public.site_settings') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Public insert site_settings" ON public.site_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Public update site_settings" ON public.site_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Admin insert site_settings" ON public.site_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Admin update site_settings" ON public.site_settings';
    EXECUTE 'CREATE POLICY "Public read site_settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true)';
    EXECUTE 'CREATE POLICY "Admin insert site_settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.is_site_admin())';
    EXECUTE 'CREATE POLICY "Admin update site_settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.is_site_admin()) WITH CHECK (public.is_site_admin())';
  END IF;
END $guard$;
`;

    navigator.clipboard.writeText(SQL_TEXT);
    setHasCopiedSql(true);
    showFeedback('Code SQL copié !');
    setTimeout(() => setHasCopiedSql(false), 3000);
  };

  // Full JSON File Export
  const handleExportJsonBackup = () => {
    const backupData = {
      app: 'MG Perfume',
      exportedAt: new Date().toISOString(),
      products,
      banners: localBanners,
      shippingZones: localShipping,
      faqs: localFaqs,
      contact: localContact,
      social: localSocial,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mgperfume_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showFeedback('Fichier de sauvegarde JSON exporté !');
  };

  // Full JSON File Import
  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.products && Array.isArray(parsed.products)) {
          if (supabase) {
            const formatted = parsed.products.map((p: any) => ({
              id: p.id,
              name: p.name,
              brand: p.brand || 'MG Perfume',
              tagline: p.tagline || '',
              price: p.price,
              original_price: p.originalPrice || null,
              volume: p.volume || '100 ml',
              image: p.image,
              family: p.family || 'oriental',
              category_label: p.categoryLabel || 'Eau de Parfum',
              badge: p.badge || null,
              top_notes: p.topNotes || [],
              heart_notes: p.heartNotes || [],
              base_notes: p.baseNotes || [],
              description: p.description || '',
              is_popular: Boolean(p.isPopular),
            }));
            await supabase.from('products').upsert(formatted, { onConflict: 'id' });
          }
          await refreshStore();
          showFeedback('Sauvegarde JSON importée avec succès !');
        } else {
          alert('Fichier de sauvegarde invalide : tableau de parfums manquant.');
        }
      } catch (err: any) {
        alert('Erreur lors de la lecture du fichier JSON : ' + err.message);
      }
    };
    reader.readAsText(file);
    if (e.target) e.target.value = '';
  };

  // Maisons uniques : regroupées sur la marque normalisée, sinon « Rasasi » et
  // « Rasasi » (espace finale en base) apparaissent deux fois dans la liste.
  const uniqueBrands = brandFacets(products, filterBrand, 500)
    .facets.map(f => f.brand)
    .sort((a, b) => a.localeCompare(b, 'fr'));

  // Familles réellement utilisées : jamais de filtre qui ne renvoie rien.
  const availableFamilyOptions = availableFamilies(products);

  // Filtered & Sorted Products
  const filteredProducts = products
    .filter(p => {
      // Archive tab filter: 'active' shows non-archived, 'archived' shows only archived
      if (productArchiveTab === 'active' && p.isArchived) return false;
      if (productArchiveTab === 'archived' && !p.isArchived) return false;

      // Recherche texte — mêmes champs que la boutique (notes, description,
      // catégorie, badge, contenance) et insensible aux accents.
      if (!matchesSearchQuery(p, productSearch)) return false;

      // Family filter
      if (filterFamily !== 'all' && p.family !== filterFamily) return false;

      // Brand filter
      if (filterBrand !== 'all' && p.brand !== filterBrand) return false;

      // Status filter
      if (filterStatus === 'promo' && !p.originalPrice) return false;
      if (filterStatus === 'badge' && !p.badge) return false;
      if (filterStatus === 'popular' && !p.isPopular) return false;
      if (filterStatus === 'out_of_stock' && p.inStock !== false) return false;
      if (filterStatus === 'in_stock' && p.inStock === false) return false;
      if (filterStatus === 'free_delivery' && !p.freeDelivery) return false;

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      // Même ordre que la boutique : les nouveautés en tête.
      return compareNewestFirst(a, b);
    });

  // Admin Products Pagination
  const totalAdminProductPages = Math.ceil(filteredProducts.length / adminProductsPerPage) || 1;
  const paginatedAdminProducts = filteredProducts.slice(
    (adminProductPage - 1) * adminProductsPerPage,
    adminProductPage * adminProductsPerPage
  );

  // Reset page when search or filters change
  useEffect(() => {
    setAdminProductPage(1);
    setSelectedAdminProductIds([]);
  }, [productSearch, filterFamily, filterBrand, filterStatus, sortBy, productArchiveTab]);

  // ----------------------------------------------------
  // LOADING SCREEN (While session is being verified)
  // ----------------------------------------------------
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#171513] flex flex-col justify-center items-center px-4">
        <div className="w-full max-w-sm bg-white border border-[#E8DCC2] rounded-3xl p-8 shadow-lg text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto animate-pulse">
            <Image
              src="/images/brand/logo.png"
              alt="MG Perfume Logo"
              fill
              className="object-contain"
            />
          </div>
          <div className="space-y-1">
            <h2 className="font-luxury text-lg font-bold tracking-wider text-[#171513]">
              MG PERFUME DAKAR
            </h2>
            <div className="flex items-center justify-center gap-2 text-xs text-[#967120] font-medium pt-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#C59B3F]" />
              <span>Chargement du tableau de bord...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // LOGIN SCREEN (White default or Dark with @mgperfume.store)
  // ----------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#171513] flex flex-col justify-center items-center px-4">
        <div className="w-full max-w-md bg-white border border-[#E8DCC2] rounded-3xl p-8 sm:p-10 shadow-xl space-y-6 text-center relative overflow-hidden">
          
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C59B3F] to-transparent" />

          <div className="relative w-16 h-16 mx-auto">
            <Image
              src="/images/brand/logo.png"
              alt="MG Perfume Logo"
              fill
              className="object-contain"
            />
          </div>

          <div className="space-y-1">
            <h1 className="font-luxury text-2xl font-bold uppercase tracking-widest text-[#171513]">
              Administration
            </h1>
            <p className="text-xs text-[#6B655E]">
              MG Perfume — Accès sécurisé
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <div>
              <label className="text-[11px] font-bold text-[#967120] uppercase tracking-wider block mb-1.5">
                Identifiant
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9E968D] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminEmail}
                  onChange={e => setAdminEmail(e.target.value)}
                  placeholder="Votre identifiant"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] placeholder-[#9E968D] text-xs focus:outline-none focus:border-[#C59B3F] focus:bg-white transition-all"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#967120] uppercase tracking-wider block mb-1.5">
                Mot de Passe
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#9E968D] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={adminPassword}
                  onChange={e => setAdminPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] placeholder-[#9E968D] text-xs focus:outline-none focus:border-[#C59B3F] focus:bg-white transition-all"
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-widest transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Accéder au Dashboard</span>
            </button>
          </form>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#6B655E] hover:text-[#171513] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retourner sur la boutique</span>
            </Link>
          </div>

        </div>
      </div>
    );
  }

  // Theme-dependent styles (White default)
  const isDark = theme === 'dark';
  const bgClass = isDark ? 'bg-[#110F0D] text-[#FAF8F5]' : 'bg-[#FAF8F5] text-[#171513]';
  const cardBgClass = isDark ? 'bg-[#171513] border-[#C59B3F]/20' : 'bg-white border-[#E8DCC2] shadow-xs';
  const subCardBg = isDark ? 'bg-[#221F1B] border-white/10' : 'bg-[#FAF8F5] border-[#E8DCC2]';
  const inputBg = isDark ? 'bg-[#171513] border-white/10 text-white' : 'bg-white border-[#E8DCC2] text-[#171513]';

  return (
    <div className={`min-h-screen ${bgClass} flex flex-col font-sans transition-colors duration-200`}>
      
      {/* Top Header Bar */}
      <header className={`sticky top-0 z-30 ${isDark ? 'bg-[#171513]/95 border-[#C59B3F]/20' : 'bg-white/95 border-[#E8DCC2] shadow-xs'} backdrop-blur-md border-b px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 flex-shrink-0">
            <Image src="/images/brand/logo.png" alt="MG Perfume" fill className="object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-luxury text-sm sm:text-base font-bold uppercase tracking-wider">
                MG Perfume
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#C59B3F]/20 text-[#967120] border border-[#C59B3F]/40 uppercase">
                Admin
              </span>
              {hasUnsavedChanges && (
                <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 animate-pulse">
                  <AlertTriangle className="w-3 h-3" />
                  <span className="hidden sm:inline">Modifications non enregistrées</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Dark / Light Mode Toggle */}
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className={`p-2 rounded-full border transition-colors ${isDark ? 'bg-[#221F1B] border-white/10 text-[#F3E5AB] hover:text-white' : 'bg-[#FAF8F5] border-[#E8DCC2] text-[#171513]'}`}
            title={`Basculer en mode ${isDark ? 'clair' : 'sombre'}`}
            aria-label="Changer le thème"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#171513]" />}
          </button>

          <Link
            href="/"
            target="_blank"
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${isDark ? 'bg-[#221F1B] border-[#C59B3F]/30 text-[#F3E5AB] hover:text-white' : 'bg-[#FAF8F5] border-[#E8DCC2] text-[#171513] hover:text-[#967120]'}`}
          >
            <Eye className="w-3.5 h-3.5 text-[#C59B3F]" />
            <span>Voir le site</span>
          </Link>

          {/* Drawer Trigger Button */}
          <button
            onClick={() => setIsNavDrawerOpen(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white text-xs font-bold transition-all shadow-xs"
            aria-label="Ouvrir le menu de navigation admin"
          >
            <Menu className="w-4 h-4 text-[#C59B3F]" />
            <span className="hidden sm:inline">Onglets & Modules</span>
          </button>
        </div>
      </header>

      {/* PORTAL-LEVEL RIGHT-SIDE DRAWER (Rule 7.2: Root level !z-[999999], scroll locked, includes Logout) */}
      {isNavDrawerOpen && (
        <div className="fixed inset-0 !z-[999999] overflow-hidden">
          <div 
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsNavDrawerOpen(false)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className={`w-screen max-w-xs border-l flex flex-col justify-between shadow-2xl p-6 relative z-10 animate-in slide-in-from-right duration-300 ${isDark ? 'bg-[#171513] border-[#C59B3F]/30 text-white' : 'bg-white border-[#E8DCC2] text-[#171513]'}`}>
              
              <div>
                <div className="flex items-center justify-between pb-5 border-b border-[#E8DCC2]">
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-8 h-8">
                      <Image src="/images/brand/logo.png" alt="MG Perfume" fill className="object-contain" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-luxury text-sm font-bold uppercase tracking-wider">
                        MG Perfume
                      </span>
                      <span className="text-[8px] tracking-widest text-[#967120] uppercase font-semibold">
                        Menu Admin
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsNavDrawerOpen(false)}
                    className="p-1.5 rounded-full border border-[#E8DCC2] text-[#6B655E] hover:text-[#171513]"
                    aria-label="Fermer le tiroir"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Drawer Tab Navigation Links */}
                <nav className="py-6 space-y-2">
                  <button
                    onClick={() => handleTabClick('orders')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'orders'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ShoppingBag className="w-4 h-4 text-[#C59B3F]" />
                      <span>Commandes ({orders.length})</span>
                    </div>
                    {orders.filter(o => o.order_status === 'new').length > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse">
                        {orders.filter(o => o.order_status === 'new').length} new
                      </span>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    )}
                  </button>

                  <button
                    onClick={() => handleTabClick('stats')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'stats'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <BarChart3 className="w-4 h-4 text-[#C59B3F]" />
                      <span>Statistiques</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('products')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'products'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Package className="w-4 h-4 text-[#C59B3F]" />
                      <span>Catalogue Parfums ({products.length})</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('promotions')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'promotions'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Percent className="w-4 h-4 text-[#C59B3F]" />
                      <span>Promos & Badges</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('banners')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'banners'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ImageIcon className="w-4 h-4 text-[#C59B3F]" />
                      <span>Bannières Shooting ({banners.length})</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('shipping')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'shipping'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Truck className="w-4 h-4 text-[#C59B3F]" />
                      <span>Frais de Livraison</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('faq')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'faq'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <HelpCircle className="w-4 h-4 text-[#C59B3F]" />
                      <span>Foire Aux Questions</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('supabase')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'supabase'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-[#3ECF8E]" />
                      <span>Supabase Cloud</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    onClick={() => handleTabClick('settings')}
                    className={`w-full flex items-center justify-between py-3 px-3.5 rounded-xl text-xs font-bold tracking-wide transition-colors ${
                      activeTab === 'settings'
                        ? 'bg-[#171513] text-white shadow-xs font-bold'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-[#C59B3F]" />
                      <span>Contact & Réseaux</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>
                </nav>
              </div>

              {/* Drawer Bottom: Logout & Session info */}
              <div className="pt-6 border-t border-[#E8DCC2] space-y-3 text-xs">
                <button
                  onClick={handleLogout}
                  className="w-full py-3 rounded-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white border border-red-200 font-bold transition-all flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Se Déconnecter</span>
                </button>
                <p className="text-[10px] text-center opacity-60">
                  Connecté : {adminEmail || 'admin@mgperfume.store'}
                </p>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {pendingTabSwitch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`p-6 rounded-3xl border max-w-sm w-full space-y-4 shadow-2xl ${cardBgClass}`}>
            <div className="flex items-center gap-3 text-amber-600 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Modifications non enregistrées</span>
            </div>
            <p className="text-xs opacity-75">
              Vous avez des modifications en cours. Voulez-vous continuer sans enregistrer ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingTabSwitch(null)}
                className="px-4 py-2 rounded-full border text-xs font-bold"
              >
                Annuler
              </button>
              <button
                onClick={() => {
                  setActiveTab(pendingTabSwitch as any);
                  try { localStorage.setItem('mg_admin_active_tab', pendingTabSwitch as string); } catch (_) {}
                  setPendingTabSwitch(null);
                  setHasUnsavedChanges(false);
                }}
                className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold"
              >
                Changer d'onglet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Product Modal: supprimer reste possible, mais l'archivage est
          proposé juste à côté parce qu'il ne perd rien. */}
      {productPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setProductPendingDelete(null)}
        >
          <div
            className={`p-6 rounded-3xl border max-w-md w-full space-y-4 shadow-2xl ${cardBgClass}`}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-red-600 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Supprimer « {productPendingDelete.name} » ?</span>
            </div>

            <p className="text-xs opacity-75 leading-relaxed">
              Le parfum disparaît de la boutique, pour de bon. Les photos, les notes et
              les prix que vous avez saisis seront perdus : on ne pourra pas le remettre.
              Si vous voulez simplement le retirer du site le temps de refaire le stock,
              archivez-le. Il part dans « Produits Archivés / Masqués » et vous le
              remettez en vente quand vous voulez.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductPendingDelete(null)}
                className="px-4 py-2 rounded-full border text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleArchiveFromDeleteDialog}
                disabled={isDeletingProduct}
                className="px-4 py-2 rounded-full bg-[#171513] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Archive className="w-3.5 h-3.5 text-[#C59B3F]" />
                <span>Archiver plutôt</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                disabled={isDeletingProduct}
                className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isDeletingProduct ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Supprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Snapshot Modal: le mot de passe est exigé ici et revérifié
          auprès de Supabase Auth avant tout écrasement du catalogue. */}
      {snapshotPendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={handleCancelRestoreSnapshot}
        >
          <form
            onSubmit={handleConfirmRestoreSnapshot}
            className={`p-6 rounded-3xl border max-w-md w-full space-y-4 shadow-2xl ${cardBgClass}`}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-amber-600 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Restaurer « {snapshotPendingRestore.backup_name} » ?</span>
            </div>

            <p className="text-xs opacity-75 leading-relaxed">
              La sauvegarde remet en ligne tout ce qu&apos;elle avait enregistré :
              les parfums, les bannières, les frais de livraison, la FAQ, vos
              coordonnées et vos réseaux. Tout ce que vous avez modifié depuis —
              prix, stocks, fiches produit, textes — sera écrasé. Ce que cette
              sauvegarde n&apos;avait pas encore enregistré reste intact.
            </p>
            <p className="text-xs opacity-75">
              Tapez votre mot de passe administrateur pour confirmer.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="restore-password" className="block text-xs font-bold">
                Votre mot de passe
              </label>
              <input
                id="restore-password"
                type="password"
                autoComplete="current-password"
                value={restorePassword}
                onChange={e => setRestorePassword(e.target.value)}
                placeholder="••••••••"
                autoFocus
                className={`w-full px-4 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
              />
            </div>

            {restoreError && (
              <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{restoreError}</span>
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCancelRestoreSnapshot}
                className="px-4 py-2 rounded-full border text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isVerifyingRestore}
                className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {isVerifyingRestore ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FolderSync className="w-3.5 h-3.5" />
                )}
                <span>{isVerifyingRestore ? 'Vérification...' : 'Restaurer maintenant'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Snapshot Modal: confirmation obligatoire, sans mot de passe. */}
      {snapshotPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setSnapshotPendingDelete(null)}
        >
          <div
            className={`p-6 rounded-3xl border max-w-md w-full space-y-4 shadow-2xl ${cardBgClass}`}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-red-600 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Supprimer « {snapshotPendingDelete.backup_name} » ?</span>
            </div>

            <p className="text-xs opacity-75 leading-relaxed">
              Cette sauvegarde sera effacée de Supabase. Elle ne pourra plus être
              restaurée : vérifiez qu’une autre sauvegarde récente existe avant de
              la supprimer.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSnapshotPendingDelete(null)}
                className="px-4 py-2 rounded-full border text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSnapshot}
                className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer la sauvegarde</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Notification */}
      {saveMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#C59B3F] text-[#171513] px-5 py-3 rounded-2xl font-bold text-xs shadow-2xl flex items-center gap-2 animate-in slide-in-from-bottom-5">
          <Check className="w-4 h-4" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Hidden File Input for Banner Uploads */}
      <input
        type="file"
        ref={bannerFileInputRef}
        onChange={handleBannerFileChange}
        accept="image/*"
        className="hidden"
      />

      {/* Main Container */}
      <div className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* Module Header Bar with Current Active Tab Title */}
        <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-3xl border ${cardBgClass}`}>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#967120] uppercase tracking-wider">
              <span>Module Actif :</span>
              <span className="capitalize">{activeTab}</span>
            </div>
            <h1 className="font-luxury text-xl sm:text-2xl font-bold mt-0.5">
              {activeTab === 'orders' && 'Commandes & Ventes (WhatsApp)'}
              {activeTab === 'stats' && 'Statistiques de Visites'}
              {activeTab === 'products' && 'Catalogue des Parfums Orientaux'}
              {activeTab === 'promotions' && 'Promotions & Badges'}
              {activeTab === 'banners' && 'Bannières de Shooting & Visuels'}
              {activeTab === 'shipping' && 'Frais & Délais de Livraison'}
              {activeTab === 'faq' && 'Questions Fréquentes'}
              {activeTab === 'supabase' && 'Synchronisation Supabase Cloud'}
              {activeTab === 'settings' && 'Coordonnées & Réseaux Sociaux'}
            </h1>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {activeTab === 'products' && (
              <div className="flex items-center gap-2">
                <div className={`flex items-center p-1 rounded-full border ${subCardBg}`}>
                  <button
                    onClick={() => setProductsViewMode('cards')}
                    className={`p-1.5 rounded-full transition-colors ${productsViewMode === 'cards' ? 'bg-[#C59B3F] text-[#171513]' : 'opacity-60'}`}
                    title="Vue Grille"
                    aria-label="Vue Grille"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setProductsViewMode('list')}
                    className={`p-1.5 rounded-full transition-colors ${productsViewMode === 'list' ? 'bg-[#C59B3F] text-[#171513]' : 'opacity-60'}`}
                    title="Vue Liste"
                    aria-label="Vue Liste"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={handleOpenAddProduct}
                  className="px-4 py-2 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm"
                >
                  <Plus className="w-4 h-4 text-[#C59B3F]" />
                  <span>Nouveau Parfum</span>
                </button>
              </div>
            )}

            {activeTab === 'banners' && (
              <button
                onClick={handleAddBanner}
                className="px-4 py-2 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Plus className="w-4 h-4 text-[#C59B3F]" />
                <span>Ajouter une Bannière (Max 6)</span>
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Content Body */}
        <main className="space-y-6">
          
          {/* ============================================================ */}
          {/* TAB 0: COMMANDES (WHATSAPP) */}
          {/* ============================================================ */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              
              {/* Financial & Volume Statistics Overview */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className={`p-4 sm:p-5 rounded-2xl border ${cardBgClass} space-y-1`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E968D]">Total Commandes</span>
                    <ShoppingBag className="w-4 h-4 text-[#C59B3F]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-[#171513]">
                    {orders.length}
                  </div>
                  <p className="text-[10px] text-[#6B655E]">Toutes méthodes confondues</p>
                </div>

                <div className={`p-4 sm:p-5 rounded-2xl border ${cardBgClass} space-y-1`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E968D]">Chiffre d’Affaires</span>
                    <Sparkles className="w-4 h-4 text-[#C59B3F]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-[#967120]">
                    {orders
                      .filter(o => o.order_status !== 'cancelled')
                      .reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0)
                      .toLocaleString('fr-FR')}{' '}
                    <span className="text-xs font-bold text-[#171513]">FCFA</span>
                  </div>
                  <p className="text-[10px] text-[#6B655E]">Hors commandes annulées</p>
                </div>

                <div className={`p-4 sm:p-5 rounded-2xl border ${cardBgClass} space-y-1`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E968D]">À Traiter</span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-amber-600">
                    {orders.filter(o => o.order_status === 'new' || o.order_status === 'processing').length}
                  </div>
                  <p className="text-[10px] text-[#6B655E]">Nouvelles ou en préparation</p>
                </div>

                <div className={`p-4 sm:p-5 rounded-2xl border ${cardBgClass} space-y-1`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E968D]">Commandes WhatsApp</span>
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-emerald-700">
                    {orders.filter(o => o.payment_method === 'whatsapp').length}
                  </div>
                  <p className="text-[10px] text-[#6B655E]">Paiement à la livraison</p>
                </div>
              </div>

              {/* Filtres & Recherche */}
              <div className={`p-4 rounded-3xl border space-y-3 ${cardBgClass}`}>

                {/* Archives : on garde les commandes livrées et annulées de côté,
                    le flux principal ne montre que ce qu'il reste à traiter. */}
                <div className="flex flex-wrap gap-2">
                  {([
                    { key: 'open' as const, label: 'À traiter', icon: <Clock className="w-3.5 h-3.5" /> },
                    { key: 'delivered' as const, label: 'Livrées', icon: <CheckSquare className="w-3.5 h-3.5" /> },
                    { key: 'cancelled' as const, label: 'Annulées', icon: <X className="w-3.5 h-3.5" /> },
                    { key: 'all' as const, label: 'Toutes', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
                  ]).map(tab => {
                    const count =
                      tab.key === 'open'
                        ? orders.filter(o => o.order_status === 'new' || o.order_status === 'processing' || o.order_status === 'shipped').length
                        : tab.key === 'all'
                        ? orders.length
                        : orders.filter(o => o.order_status === tab.key).length;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setOrderArchiveTab(tab.key)}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                          orderArchiveTab === tab.key
                            ? 'bg-[#171513] text-white shadow-xs'
                            : `${subCardBg} text-[#6B655E] hover:border-[#C59B3F]`
                        }`}
                      >
                        <span className={orderArchiveTab === tab.key ? 'text-[#C59B3F]' : ''}>{tab.icon}</span>
                        <span>{tab.label} ({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 opacity-50 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Rechercher par référence (#MGP-...), nom du client, ou téléphone..."
                    value={orderSearch}
                    onChange={e => setOrderSearch(e.target.value)}
                    className={`w-full pl-11 pr-4 py-2.5 rounded-2xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                  {orderSearch && (
                    <button
                      onClick={() => setOrderSearch('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs opacity-50 hover:opacity-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Statut de la commande
                    </label>
                    <select
                      value={orderStatusFilter}
                      onChange={e => {
                        const nextStatus = e.target.value;
                        setOrderStatusFilter(nextStatus);
                        // On garde l'onglet et le filtre de statut cohérents : demander
                        // « Livrée » alors qu'on est sur « À traiter » viderait la liste
                        // pour une raison invisible. Dans ce cas on bascule sur « Toutes ».
                        const tabFamily: Record<typeof orderArchiveTab, OrderStatus[]> = {
                          open: ['new', 'processing', 'shipped'],
                          delivered: ['delivered'],
                          cancelled: ['cancelled'],
                          all: ['new', 'processing', 'shipped', 'delivered', 'cancelled'],
                        };
                        if (nextStatus !== 'all' && !tabFamily[orderArchiveTab].includes(nextStatus as OrderStatus)) {
                          setOrderArchiveTab('all');
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    >
                      <option value="all">Tous les statuts de livraison</option>
                      <option value="new">Nouvelle commande</option>
                      <option value="processing">En préparation</option>
                      <option value="shipped">En cours de livraison</option>
                      <option value="delivered">Livrée avec succès</option>
                      <option value="cancelled">Annulée</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Méthode & Paiement
                    </label>
                    <select
                      value={orderPaymentFilter}
                      onChange={e => setOrderPaymentFilter(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    >
                      <option value="all">Tous les modes de règlement</option>
                      <option value="whatsapp">WhatsApp (Paiement à la livraison)</option>
                      <option value="cod">Paiement à la livraison</option>
                      <option value="paid">Payé</option>
                      <option value="pending">En attente de paiement</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Orders List */}
              {(() => {
                const filteredOrders = orders.filter(o => {
                  if (orderSearch) {
                    const q = orderSearch.toLowerCase();
                    const match =
                      o.ref_command?.toLowerCase().includes(q) ||
                      o.customer_name?.toLowerCase().includes(q) ||
                      o.customer_phone?.toLowerCase().includes(q) ||
                      o.customer_address?.toLowerCase().includes(q);
                    if (!match) return false;
                  }
                  // Onglet d'archive : « À traiter » regroupe les commandes qui
                  // demandent encore une action (nouvelle, en préparation, en livraison).
                  if (orderArchiveTab === 'open' && !['new', 'processing', 'shipped'].includes(o.order_status)) return false;
                  if (orderArchiveTab === 'delivered' && o.order_status !== 'delivered') return false;
                  if (orderArchiveTab === 'cancelled' && o.order_status !== 'cancelled') return false;
                  if (orderStatusFilter !== 'all' && o.order_status !== orderStatusFilter) return false;
                  if (orderPaymentFilter === 'cod' && o.payment_method !== 'cod') return false;
                  if (orderPaymentFilter === 'whatsapp' && o.payment_method !== 'whatsapp') return false;
                  if (orderPaymentFilter === 'paid' && o.payment_status !== 'paid') return false;
                  if (orderPaymentFilter === 'pending' && o.payment_status !== 'pending') return false;
                  return true;
                });

                if (filteredOrders.length === 0) {
                  // Pourquoi la liste est vide ? Si c'est l'onglet d'archive qui a
                  // tout écarté, le dire clairement — sinon le propriétaire cherche
                  // un problème de filtre ou de recherche qui n'existe pas.
                  const emptyFromArchiveTab = orders.length > 0 && orderArchiveTab !== 'all';
                  const emptyArchiveMessage: Record<'open' | 'delivered' | 'cancelled', string> = {
                    open: 'Aucune commande en attente : tout est traité. Les commandes livrées et annulées sont rangées dans leurs propres onglets « Livrées » et « Annulées ».',
                    delivered: 'Aucune commande livrée pour le moment. Dès qu’une commande arrive à son terme, elle se range ici — et non dans « À traiter ».',
                    cancelled: 'Aucune commande annulée pour le moment. Une commande annulée se range ici, hors du flux « À traiter ».',
                  };

                  return (
                    <div className={`p-10 rounded-3xl border text-center space-y-3 ${cardBgClass}`}>
                      <ShoppingBag className="w-10 h-10 text-[#C59B3F]/40 mx-auto" />
                      <h3 className="font-luxury text-base font-bold">
                        {emptyFromArchiveTab ? 'Aucune commande dans cet état' : 'Aucune commande trouvée'}
                      </h3>
                      <p className="text-xs text-[#6B655E] max-w-sm mx-auto">
                        {emptyFromArchiveTab
                          ? emptyArchiveMessage[orderArchiveTab]
                          : 'Aucune commande ne correspond à vos filtres actuels. Dès qu’un client commande via WhatsApp, elle apparaîtra ici.'}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {filteredOrders.map(order => (
                      <div
                        key={order.id}
                        className={`p-5 rounded-3xl border space-y-4 transition-all hover:border-[#C59B3F]/60 ${cardBgClass}`}
                      >
                        {/* Order Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8DCC2]/60">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-extrabold text-[#171513]">
                              #{order.ref_command}
                            </span>
                            <span className="text-[11px] text-[#9E968D]">
                              {order.created_at ? new Date(order.created_at).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit'
                              }) : 'Récent'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {/* Payment Badge */}
                            {order.payment_method === 'cod' ? (
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1 ${
                                order.payment_status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}>
                                <Banknote className="w-3 h-3" />
                                {order.payment_status === 'paid' ? 'Payé (À la livraison)' : 'Paiement à la livraison'}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-sky-800 border border-sky-300 flex items-center gap-1">
                                <MessageCircle className="w-3 h-3 text-sky-600" />
                                Commande WhatsApp
                              </span>
                            )}

                            {/* Order Status Badge */}
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              order.order_status === 'new'
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : order.order_status === 'processing'
                                ? 'bg-blue-100 text-blue-900 border-blue-300'
                                : order.order_status === 'shipped'
                                ? 'bg-purple-100 text-purple-900 border-purple-300'
                                : order.order_status === 'delivered'
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-red-100 text-red-900 border-red-300'
                            }`}>
                              {order.order_status === 'new' && 'Nouvelle'}
                              {order.order_status === 'processing' && 'En préparation'}
                              {order.order_status === 'shipped' && 'En livraison'}
                              {order.order_status === 'delivered' && 'Livrée'}
                              {order.order_status === 'cancelled' && 'Annulée'}
                            </span>
                          </div>
                        </div>

                        {/* Customer & Delivery Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-bold text-[#171513]">
                              <User className="w-3.5 h-3.5 text-[#C59B3F]" />
                              <span>{order.customer_name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#6B655E]">
                              <Phone className="w-3.5 h-3.5 text-[#C59B3F]" />
                              <a href={`tel:${order.customer_phone}`} className="hover:underline font-semibold text-[#171513]">
                                {order.customer_phone}
                              </a>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#6B655E]">
                              <MapPin className="w-3.5 h-3.5 text-[#C59B3F] flex-shrink-0" />
                              <span>{order.customer_address}</span>
                            </div>
                          </div>

                          <div className="space-y-1 sm:text-right">
                            <div className="text-[11px] text-[#9E968D]">Zone : {order.shipping_zone_name}</div>
                            <div className="text-sm font-extrabold text-[#967120]">
                              Total : {Number(order.total_amount).toLocaleString('fr-FR')} FCFA
                            </div>
                            <div className="text-[11px] text-[#6B655E]">
                              (Sous-total : {Number(order.subtotal).toLocaleString('fr-FR')} + Port : {Number(order.shipping_cost).toLocaleString('fr-FR')} FCFA)
                            </div>
                          </div>
                        </div>

                        {/* Ordered Items Preview */}
                        {order.items && order.items.length > 0 && (
                          <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2]/60 space-y-2">
                            <span className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block">
                              Articles ({order.items.reduce((s, i) => s + (i.quantity || 1), 0)}) :
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {order.items.map((item, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setPreviewItem({ item, order })}
                                  title={item.name}
                                  className="flex items-center gap-2 text-xs text-left rounded-xl px-1.5 py-1 -mx-1.5 transition-colors hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B3F]"
                                >
                                  <div className="relative w-8 h-8 rounded-lg bg-white border border-[#E8DCC2] flex-shrink-0 p-0.5">
                                    {item.image && (
                                      <Image src={item.image} alt={item.name} fill className="object-contain" />
                                    )}
                                  </div>
                                  <div className="truncate">
                                    <span className="font-bold text-[#171513]">{item.name}</span>{' '}
                                    <span className="text-[#9E968D]">x{item.quantity}</span>
                                  </div>
                                  <span className="ml-auto font-bold text-[#967120] text-[11px]">
                                    {((item.price || 0) * (item.quantity || 1)).toLocaleString('fr-FR')} F
                                  </span>
                                  {/* Petit repère : l'article s'ouvre en grand au clic. */}
                                  <Eye className="w-3.5 h-3.5 text-[#C59B3F] flex-shrink-0" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Order Management Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8DCC2]/60">
                          {/* Quick Status Dropdown */}
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-[#6B655E]">Changer statut :</span>
                            <select
                              value={order.order_status}
                              onChange={e => {
                                const newStatus = e.target.value as OrderStatus;
                                updateOrderStatus(order.id, newStatus);
                                showFeedback(`Statut mis à jour : ${newStatus}`);
                              }}
                              className={`text-xs px-2.5 py-1.5 rounded-xl border font-bold ${inputBg}`}
                            >
                              <option value="new">Nouvelle</option>
                              <option value="processing">En préparation</option>
                              <option value="shipped">En livraison</option>
                              <option value="delivered">Livrée</option>
                              <option value="cancelled">Annulée</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Contact Customer on WhatsApp */}
                            <a
                              href={`https://wa.me/${(order.customer_phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                `Bonjour ${order.customer_name}, c’est MG Perfume Dakar concernant votre commande #${order.ref_command} !`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5B] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp Client</span>
                            </a>

                            {/* Supprimer une commande : uniquement pour les commandes
                                de test. Une commande client est la preuve de la vente,
                                elle reste en base — le bouton n'est même pas rendu. */}
                            {isTestOrder(order) && (
                              <button
                                onClick={async () => {
                                  if (confirm(`Commande de test #${order.ref_command} — la supprimer définitivement ?`)) {
                                    const res = await deleteOrder(order.id);
                                    if (res.success) {
                                      showFeedback('Commande de test supprimée');
                                    } else {
                                      showFeedback(res.error || 'Suppression impossible');
                                    }
                                  }
                                }}
                                className="p-1.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-600 hover:text-white border border-red-200 transition-colors"
                                title="Supprimer la commande de test"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>
                );
              })()}

            </div>
          )}

          {/* ============================================================ */}
          {/* APERÇU D'UN ARTICLE COMMANDÉ */}
          {/* ============================================================ */}
          {/* Le nom d'un parfum dépasse la largeur de la ligne : ici on affiche
              l'image et le nom en entier, pour que le vendeur sache enfin quel
              produit le client a commandé. Fermeture : la croix, le clic à
              côté, ou la touche Échap (voir le useEffect plus haut). */}
          {previewItem && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
              onClick={() => setPreviewItem(null)}
            >
              <div
                className="bg-white rounded-3xl border border-[#E8DCC2] max-w-md w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8DCC2]/60">
                  <div>
                    <span className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block">
                      Article commandé
                    </span>
                    <span className="font-mono text-xs font-extrabold text-[#171513]">
                      #{previewItem.order.ref_command}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="p-1.5 rounded-xl border border-[#E8DCC2] text-[#6B655E] hover:bg-[#171513] hover:text-white transition-colors"
                    title="Fermer l’aperçu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="relative w-28 h-28 rounded-2xl bg-white border border-[#E8DCC2] p-2">
                    {previewItem.item.image ? (
                      <Image
                        src={previewItem.item.image}
                        alt={previewItem.item.name}
                        fill
                        className="object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#C59B3F]/50">
                        <ShoppingBag className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  {/* Nom complet : jamais tronqué, il peut passer sur plusieurs lignes. */}
                  <h3 className="font-luxury text-base font-bold text-[#171513] leading-snug">
                    {previewItem.item.name}
                  </h3>
                  {previewItem.item.brand && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#C59B3F]">
                      {previewItem.item.brand}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B655E]">Prix unitaire</span>
                    <span className="font-bold text-[#171513]">
                      {Number(previewItem.item.price || 0).toLocaleString('fr-FR')} FCFA
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B655E]">Quantité</span>
                    <span className="font-bold text-[#171513]">x{previewItem.item.quantity || 1}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-[#E8DCC2]/60">
                    <span className="font-bold text-[#171513]">Total de la ligne</span>
                    <span className="font-extrabold text-[#967120]">
                      {((previewItem.item.price || 0) * (previewItem.item.quantity || 1)).toLocaleString('fr-FR')} FCFA
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-[#6B655E] text-center">
                  Client : {previewItem.order.customer_name}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 1: CATALOGUE PRODUITS (With Archive, Rupture, Free Delivery, Bulk & Pagination) */}
          {/* ============================================================ */}
          {activeTab === 'products' && (
            <div className="space-y-6">

              {/* Sub Navigation: Actifs vs Archivés */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#E8DCC2]/80">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setProductArchiveTab('active')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      productArchiveTab === 'active'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : `${subCardBg} text-[#6B655E] hover:border-[#C59B3F]`
                    }`}
                  >
                    <Package className="w-4 h-4 text-[#C59B3F]" />
                    <span>Catalogue Actif ({products.filter(p => !p.isArchived).length})</span>
                  </button>

                  <button
                    onClick={() => setProductArchiveTab('archived')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      productArchiveTab === 'archived'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : `${subCardBg} text-[#6B655E] hover:border-[#C59B3F]`
                    }`}
                  >
                    <Archive className="w-4 h-4 text-amber-500" />
                    <span>Produits Archivés / Masqués ({products.filter(p => p.isArchived).length})</span>
                  </button>
                </div>

                <span className="text-xs text-[#9E968D]">
                  {productArchiveTab === 'active' 
                    ? 'Ces produits sont visibles sur la boutique publique' 
                    : 'Ces produits sont masqués pour vos clients'}
                </span>
              </div>

              {/* Search bar & Advanced Filters Bar */}
              <div className={`p-4 rounded-3xl border space-y-3 ${cardBgClass}`}>
                <div className="relative">
                  <Search className="w-4 h-4 opacity-50 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Rechercher par nom, maison (Lattafa, Afnan...), ou description..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                    className={`w-full pl-11 pr-4 py-2.5 rounded-2xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                  {productSearch && (
                    <button
                      onClick={() => setProductSearch('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs opacity-50 hover:opacity-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filter Dropdowns Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {/* Family Filter */}
                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Famille Olfactive
                    </label>
                    <select
                      value={filterFamily}
                      onChange={e => setFilterFamily(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] capitalize ${inputBg}`}
                    >
                      {availableFamilyOptions.map(family => (
                        <option key={family.id} value={family.id}>{family.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Brand Filter */}
                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Maison / Marque
                    </label>
                    <select
                      value={filterBrand}
                      onChange={e => setFilterBrand(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    >
                      <option value="all">Toutes les maisons</option>
                      {uniqueBrands.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>

                  {/* Status / Stock Filter */}
                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Statut & Stock
                    </label>
                    <select
                      value={filterStatus}
                      onChange={e => setFilterStatus(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    >
                      <option value="all">Tous les états</option>
                      <option value="in_stock">En Stock</option>
                      <option value="out_of_stock">⚠️ Rupture de Stock</option>
                      <option value="free_delivery">🚚 Livraison Gratuite</option>
                      <option value="promo">En promotion (Prix barré)</option>
                      <option value="badge">Avec Badge</option>
                      <option value="popular">Sélection du Moment</option>
                    </select>
                  </div>

                  {/* Sort By */}
                  <div>
                    <label className="text-[10px] font-bold text-[#967120] uppercase tracking-wider block mb-1">
                      Trier par
                    </label>
                    <select
                      value={sortBy}
                      onChange={e => setSortBy(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    >
                      <option value="default">Nouveautés</option>
                      <option value="price-asc">Prix : Croissant</option>
                      <option value="price-desc">Prix : Décroissant</option>
                      <option value="name-asc">Nom : A à Z</option>
                      <option value="name-desc">Nom : Z à A</option>
                    </select>
                  </div>
                </div>

                {/* Filter Results Summary & Reset */}
                <div className="flex items-center justify-between pt-2 border-t border-[#E8DCC2]/60 text-[11px]">
                  <span className="opacity-70">
                    Affichage de <strong className="text-[#967120]">{filteredProducts.length}</strong> parfum(s) {productArchiveTab === 'archived' ? 'archivé(s)' : 'actif(s)'}
                  </span>

                  {(filterFamily !== 'all' || filterBrand !== 'all' || filterStatus !== 'all' || sortBy !== 'default' || productSearch) && (
                    <button
                      onClick={() => {
                        setFilterFamily('all');
                        setFilterBrand('all');
                        setFilterStatus('all');
                        setSortBy('default');
                        setProductSearch('');
                      }}
                      className="text-[#967120] hover:underline font-bold"
                    >
                      Réinitialiser les filtres
                    </button>
                  )}
                </div>
              </div>

              {/* BULK ACTIONS TOOLBAR */}
              <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${subCardBg}`}>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      if (selectedAdminProductIds.length === paginatedAdminProducts.length) {
                        setSelectedAdminProductIds([]);
                      } else {
                        setSelectedAdminProductIds(paginatedAdminProducts.map(p => p.id));
                      }
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#171513] hover:text-[#967120]"
                  >
                    {selectedAdminProductIds.length > 0 && selectedAdminProductIds.length === paginatedAdminProducts.length ? (
                      <CheckSquare className="w-4 h-4 text-[#C59B3F]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#9E968D]" />
                    )}
                    <span>Tout cocher sur la page ({selectedAdminProductIds.length} sélectionné{selectedAdminProductIds.length > 1 ? 's' : ''})</span>
                  </button>
                </div>

                {selectedAdminProductIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in duration-200">
                    <span className="text-[11px] font-bold text-[#967120] mr-1">Actions groupées :</span>
                    
                    {productArchiveTab === 'active' ? (
                      <button
                        onClick={() => handleBulkAction('archive')}
                        disabled={isBulkApplying}
                        className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1 border border-amber-300"
                        title="Archiver et masquer ces produits"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archiver / Masquer</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleBulkAction('unarchive')}
                        disabled={isBulkApplying}
                        className="px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-xs flex items-center gap-1 border border-emerald-300"
                        title="Désarchiver et restaurer"
                      >
                        <ArchiveRestore className="w-3.5 h-3.5" />
                        <span>Restaurer Actif</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleBulkAction('out_of_stock')}
                      disabled={isBulkApplying}
                      className="px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs flex items-center gap-1 border border-rose-300"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>Marquer Rupture</span>
                    </button>

                    <button
                      onClick={() => handleBulkAction('in_stock')}
                      disabled={isBulkApplying}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center gap-1 border border-emerald-200"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>En Stock</span>
                    </button>

                    <button
                      onClick={() => handleBulkAction('free_delivery_on')}
                      disabled={isBulkApplying}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-xs flex items-center gap-1 border border-blue-200"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Livraison Gratuite</span>
                    </button>

                    <button
                      onClick={() => handleBulkAction('delete')}
                      disabled={isBulkApplying}
                      className="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white font-bold text-xs flex items-center gap-1 border border-red-200 transition-colors"
                      title="Supprimer la sélection"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* PRODUCTS: CARDS VIEW */}
              {productsViewMode === 'cards' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {paginatedAdminProducts.map(product => {
                    const isSelected = selectedAdminProductIds.includes(product.id);
                    return (
                      <div 
                        key={product.id}
                        className={`relative rounded-2xl p-4 border flex flex-col justify-between space-y-4 transition-all ${
                          isSelected ? 'border-[#C59B3F] ring-2 ring-[#C59B3F]/30' : 'hover:border-[#C59B3F]/60'
                        } ${cardBgClass} ${product.isArchived ? 'opacity-85' : ''}`}
                      >
                        <div>
                          {/* Selection Checkbox & Badges */}
                          <div className="flex items-center justify-between mb-2">
                            <button
                              onClick={() => {
                                setSelectedAdminProductIds(prev =>
                                  prev.includes(product.id) ? prev.filter(id => id !== product.id) : [...prev, product.id]
                                );
                              }}
                              className="flex items-center gap-1.5 text-xs font-bold text-[#171513]"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-[#C59B3F]" />
                              ) : (
                                <Square className="w-4 h-4 text-[#9E968D]" />
                              )}
                              <span className="text-[10px] text-[#9E968D]">Sélectionner</span>
                            </button>

                            <div className="flex items-center gap-1">
                              {product.isArchived && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                  Archivé / Masqué
                                </span>
                              )}
                              {product.inStock === false && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                                  Rupture
                                </span>
                              )}
                              {product.freeDelivery && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-0.5">
                                  <Truck className="w-2.5 h-2.5" /> Gratuit
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Product Thumbnail on Pure White Box */}
                          <div className="relative w-full h-44 bg-white rounded-xl overflow-hidden p-2 flex items-center justify-center border border-[#E8DCC2]">
                            <div className="relative w-28 h-36">
                              <Image src={product.image} alt={product.name} fill className="object-contain" />
                            </div>

                            {/* Product Badges (Phare / Sélection / Badge) */}
                            <div className="absolute top-2 left-2 flex flex-wrap gap-1 z-10 max-w-[85%] pointer-events-none">
                              {product.isHero && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#C59B3F] text-[#171513] border border-[#967120] shadow-xs">
                                  ★ Édition Phare
                                </span>
                              )}
                              {product.isPopular && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#171513] text-[#F3E5AB] border border-[#C59B3F]/40 shadow-xs">
                                  Sélection
                                </span>
                              )}
                              {product.badge && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#FBF4E2] text-[#967120] border border-[#E8DCC2] shadow-xs">
                                  {product.badge}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 space-y-1">
                            <span className="text-[10px] font-bold text-[#967120] uppercase tracking-wider">
                              {product.brand} • {product.volume}
                            </span>
                            <h3 className="font-luxury text-base font-bold leading-tight">
                              {product.name}
                            </h3>
                            <p className="text-xs opacity-70 line-clamp-1">{product.tagline}</p>
                          </div>

                          <div className="mt-2 pt-2 border-t border-[#E8DCC2]/60 flex items-center justify-between">
                            <div className="text-sm font-extrabold">
                              {product.price.toLocaleString('fr-FR')} <span className="text-xs text-[#967120]">FCFA</span>
                            </div>
                            {product.originalPrice && (
                              <div className="text-[10px] text-red-500 line-through">
                                {product.originalPrice.toLocaleString('fr-FR')} FCFA
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Quick Toggle Controls Grid */}
                        <div className="space-y-2 pt-2 border-t border-[#E8DCC2]/60 text-[11px]">
                          <div className="grid grid-cols-2 gap-1.5">
                            {/* In Stock Toggle */}
                            <button
                              onClick={() => handleToggleInStock(product)}
                              className={`py-1.5 px-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-colors ${
                                product.inStock === false
                                  ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              }`}
                              title="Changer l'état du stock"
                            >
                              <Box className="w-3 h-3" />
                              <span>{product.inStock === false ? 'En Rupture' : 'En Stock'}</span>
                            </button>

                            {/* Free Delivery Toggle */}
                            <button
                              onClick={() => handleToggleFreeDelivery(product)}
                              className={`py-1.5 px-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-colors ${
                                product.freeDelivery
                                  ? 'bg-blue-100 text-blue-900 border-blue-300'
                                  : 'bg-white border-[#E8DCC2] text-[#6B655E] hover:border-[#C59B3F]'
                              }`}
                              title="Basculer Livraison Gratuite"
                            >
                              <Truck className="w-3 h-3 text-[#C59B3F]" />
                              <span>{product.freeDelivery ? 'Livraison Gratuite' : 'Livraison Payante'}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            {/* Archive / Unarchive Button */}
                            <button
                              onClick={() => handleToggleArchive(product)}
                              className={`py-1.5 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1 border flex-1 transition-colors ${
                                product.isArchived
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-700'
                                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border-amber-200'
                              }`}
                              title={product.isArchived ? "Restaurer dans la boutique active" : "Masquer / Archiver du site"}
                            >
                              {product.isArchived ? (
                                <>
                                  <ArchiveRestore className="w-3.5 h-3.5" />
                                  <span>Restaurer</span>
                                </>
                              ) : (
                                <>
                                  <Archive className="w-3.5 h-3.5" />
                                  <span>Archiver</span>
                                </>
                              )}
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => {
                                setEditingProduct(product);
                                setIsProductModalOpen(true);
                              }}
                              className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 border ${subCardBg} hover:bg-[#171513] hover:text-white`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDeleteProductConfirm(product)}
                              className="p-1.5 rounded-xl bg-red-50 hover:bg-red-600 border border-red-200 text-red-500 hover:text-white transition-colors"
                              title="Supprimer définitivement"
                              aria-label="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* PRODUCTS: LIST VIEW */
                <div className={`rounded-3xl border overflow-hidden ${cardBgClass}`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className={`border-b ${subCardBg}`}>
                        <tr>
                          <th className="p-3.5 w-10">
                            <input
                              type="checkbox"
                              checked={selectedAdminProductIds.length > 0 && selectedAdminProductIds.length === paginatedAdminProducts.length}
                              onChange={() => {
                                if (selectedAdminProductIds.length === paginatedAdminProducts.length) {
                                  setSelectedAdminProductIds([]);
                                } else {
                                  setSelectedAdminProductIds(paginatedAdminProducts.map(p => p.id));
                                }
                              }}
                            />
                          </th>
                          <th className="p-3.5">Parfum</th>
                          <th className="p-3.5">Maison</th>
                          <th className="p-3.5">Stock</th>
                          <th className="p-3.5">Livraison</th>
                          <th className="p-3.5">Prix Actuel</th>
                          <th className="p-3.5">Statut</th>
                          <th className="p-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DCC2]/60">
                        {paginatedAdminProducts.map(product => {
                          const isSelected = selectedAdminProductIds.includes(product.id);
                          return (
                            <tr key={product.id} className={`hover:bg-black/5 transition-colors ${isSelected ? 'bg-amber-50/50' : ''}`}>
                              <td className="p-3.5">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {
                                    setSelectedAdminProductIds(prev =>
                                      prev.includes(product.id) ? prev.filter(id => id !== product.id) : [...prev, product.id]
                                    );
                                  }}
                                />
                              </td>
                              <td className="p-3.5 flex items-center gap-2.5">
                                <div className="relative w-9 h-9 bg-white rounded-lg p-0.5 border flex-shrink-0">
                                  <Image src={product.image} alt={product.name} fill className="object-contain" />
                                </div>
                                <div>
                                  <span className="font-bold block">{product.name}</span>
                                  <span className="text-[10px] opacity-60">{product.volume}</span>
                                </div>
                              </td>
                              <td className="p-3.5 opacity-80">{product.brand}</td>
                              <td className="p-3.5">
                                <button
                                  onClick={() => handleToggleInStock(product)}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    product.inStock === false
                                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                                      : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                  }`}
                                >
                                  {product.inStock === false ? 'Rupture' : 'En Stock'}
                                </button>
                              </td>
                              <td className="p-3.5">
                                <button
                                  onClick={() => handleToggleFreeDelivery(product)}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    product.freeDelivery
                                      ? 'bg-blue-100 text-blue-900 border-blue-300'
                                      : 'bg-gray-100 text-gray-600 border-gray-200'
                                  }`}
                                >
                                  {product.freeDelivery ? 'Gratuite' : 'Standard'}
                                </button>
                              </td>
                              <td className="p-3.5 font-bold text-[#967120]">
                                {product.price.toLocaleString('fr-FR')} FCFA
                              </td>
                              <td className="p-3.5">
                                {product.isArchived ? (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    Archivé
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Actif
                                  </span>
                                )}
                              </td>
                              <td className="p-3.5 text-right space-x-1.5">
                                <button
                                  onClick={() => handleToggleArchive(product)}
                                  className={`p-1.5 rounded-lg border transition-colors ${
                                    product.isArchived ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                                  }`}
                                  title={product.isArchived ? "Restaurer" : "Archiver"}
                                >
                                  {product.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setIsProductModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg border hover:bg-[#171513] hover:text-white transition-colors"
                                  title="Modifier"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProductConfirm(product)}
                                  className="p-1.5 rounded-lg border border-red-300 text-red-500 hover:bg-red-600 hover:text-white transition-colors"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ADMIN PRODUCTS PAGINATION CONTROLS WITH PAGE SELECTOR */}
              {totalAdminProductPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-6 border-t border-[#E8DCC2]/60">
                  <button
                    onClick={() => {
                      setAdminProductPage(prev => Math.max(prev - 1, 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={adminProductPage === 1}
                    className="p-2 rounded-full border border-[#E8DCC2] bg-white text-[#171513] disabled:opacity-30 disabled:cursor-not-allowed hover:border-[#C59B3F] transition-all"
                    aria-label="Page précédente"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Direct Page Dropdown Selector */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#171513]">Page</span>
                    <select
                      value={adminProductPage}
                      onChange={e => {
                        setAdminProductPage(Number(e.target.value));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl border border-[#E8DCC2] bg-white text-[#171513] focus:outline-none focus:border-[#C59B3F]"
                    >
                      {Array.from({ length: totalAdminProductPages }, (_, i) => i + 1).map(p => (
                        <option key={p} value={p}>
                          {p} / {totalAdminProductPages}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick Page Number Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto max-w-xs py-1">
                    {Array.from({ length: totalAdminProductPages }, (_, i) => i + 1).map(p => (
                      <button
                        key={p}
                        onClick={() => {
                          setAdminProductPage(p);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`w-7 h-7 rounded-lg text-xs font-bold transition-all flex items-center justify-center ${
                          adminProductPage === p
                            ? 'bg-[#171513] text-[#F3E5AB]'
                            : 'bg-white text-[#6B655E] border border-[#E8DCC2] hover:border-[#C59B3F]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setAdminProductPage(prev => Math.min(prev + 1, totalAdminProductPages));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={adminProductPage === totalAdminProductPages}
                    className="p-2 rounded-full border border-[#E8DCC2] bg-white text-[#171513] disabled:opacity-30 disabled:cursor-not-allowed hover:border-[#C59B3F] transition-all"
                    aria-label="Page suivante"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 2: PROMOTIONS & BADGES STUDIO (RETHOUGHT & ENHANCED) */}
          {/* ============================================================ */}
          {activeTab === 'promotions' && (
            <div className="space-y-6">
              
              {/* Module Header & Sub-Navigation */}
              <div className={`p-6 rounded-3xl border space-y-4 ${cardBgClass}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
                      <Percent className="w-5 h-5 text-[#C59B3F]" />
                      Studio Promotions & Badges Marketing
                    </h2>
                    <p className="text-xs opacity-75 mt-0.5">
                      Contrôlez les remises en pourcentage, prix barrés, badges d'attractivité et mises en avant sur l'accueil.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-3 py-1 rounded-full font-bold bg-[#FAF8F5] border border-[#E8DCC2] text-[#967120] flex items-center gap-1.5">
                      <Percent className="w-3.5 h-3.5" />
                      {products.filter(p => p.originalPrice).length} en Promotion
                    </span>
                    <span className="px-3 py-1 rounded-full font-bold bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#C59B3F]" />
                      {products.filter(p => p.badge).length} avec Badge
                    </span>
                  </div>
                </div>

                {/* Sub Tabs Switcher */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E8DCC2]/60">
                  <button
                    onClick={() => setPromoSubTab('featured')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      promoSubTab === 'featured'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                    }`}
                  >
                    <Award className="w-4 h-4 text-[#C59B3F]" />
                    <span>Mises en Avant (Accueil)</span>
                  </button>

                  <button
                    onClick={() => setPromoSubTab('discounts')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      promoSubTab === 'discounts'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                    }`}
                  >
                    <Percent className="w-4 h-4 text-emerald-600" />
                    <span>Prix Barrés & Remises Rapides</span>
                  </button>

                  <button
                    onClick={() => setPromoSubTab('badges')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      promoSubTab === 'badges'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                    }`}
                  >
                    <Tag className="w-4 h-4 text-[#C59B3F]" />
                    <span>Bibliothèque de Badges</span>
                  </button>

                  <button
                    onClick={() => setPromoSubTab('campaigns')}
                    className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
                      promoSubTab === 'campaigns'
                        ? 'bg-[#171513] text-white shadow-xs'
                        : 'bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] hover:border-[#C59B3F]'
                    }`}
                  >
                    <Clock className="w-4 h-4 text-[#C59B3F]" />
                    <span>Campagne Globale (Auto-Expirante)</span>
                  </button>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* SUBTAB 1: MISES EN AVANT ACCUEIL (HERO + SÉLECTION DU MOMENT) */}
              {/* ------------------------------------------------------------- */}
              {promoSubTab === 'featured' && (
                <div className="space-y-6">
                  {/* 1. ÉDITION PHARE (1 SLOT STRICT) */}
                  <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8DCC2]/60">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#C59B3F] text-[#171513]">
                            1 Slot Unique
                          </span>
                          <h3 className="font-luxury text-lg font-bold flex items-center gap-2">
                            <Award className="w-5 h-5 text-[#C59B3F]" />
                            Édition Phare (Hero Accueil)
                          </h3>
                        </div>
                        <p className="text-xs opacity-75 mt-1">
                          Le parfum roi affiché en grand format dans la section principale de la page d'accueil.
                        </p>
                      </div>

                      <div className="text-xs font-bold text-[#967120]">
                        Actuel : <strong className="text-[#171513]">{heroProduct.name}</strong> ({heroProduct.brand})
                      </div>
                    </div>

                    {/* Current Hero Preview Card */}
                    <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 ${subCardBg}`}>
                      <div className="relative w-20 h-24 bg-white rounded-xl p-2 border flex-shrink-0 flex items-center justify-center">
                        <Image src={heroProduct.image} alt={heroProduct.name} fill className="object-contain" />
                      </div>
                      <div className="space-y-1 text-center sm:text-left flex-grow">
                        <span className="text-[10px] font-bold text-[#967120] uppercase tracking-wider">
                          Édition Phare Actuelle • {heroProduct.volume}
                        </span>
                        <h4 className="font-luxury text-base font-bold">{heroProduct.name}</h4>
                        <p className="text-xs opacity-75">{heroProduct.tagline || heroProduct.categoryLabel}</p>
                        <div className="text-sm font-extrabold text-[#967120] pt-0.5">
                          {heroProduct.price.toLocaleString('fr-FR')} FCFA
                        </div>
                      </div>
                    </div>

                    {/* Switch Hero Selector */}
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-[#967120] block">
                          Cliquez pour désigner un autre parfum comme Édition Phare :
                        </label>
                        <div className="relative w-full sm:w-64">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Rechercher un parfum..."
                            value={heroSearch}
                            onChange={e => setHeroSearch(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E8DCC2] bg-white focus:outline-none focus:border-[#C59B3F]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-1">
                        {products
                          .filter(p => !heroSearch || p.name.toLowerCase().includes(heroSearch.toLowerCase()) || p.brand?.toLowerCase().includes(heroSearch.toLowerCase()))
                          .map(product => {
                          const isSelected = product.id === heroProduct.id;
                          return (
                            <button
                              key={product.id}
                              onClick={() => handleSelectHero(product.id)}
                              className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                                isSelected 
                                  ? 'border-[#C59B3F] bg-[#FAF8F5] shadow-xs ring-2 ring-[#C59B3F]' 
                                  : 'hover:border-[#C59B3F]/50 bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="relative w-10 h-10 bg-white rounded-lg p-0.5 border flex-shrink-0">
                                  <Image src={product.image} alt={product.name} fill className="object-contain" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-xs truncate">{product.name}</div>
                                  <div className="text-[10px] opacity-60 truncate">{product.brand} • {product.price.toLocaleString('fr-FR')} FCFA</div>
                                </div>
                              </div>

                              <div className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-[#C59B3F] border-[#C59B3F]' : 'border-[#9E968D]'}`}>
                                {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 2. SÉLECTION DU MOMENT */}
                  <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8DCC2]/60">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                            selectionDuMoment.length >= 4 ? 'bg-amber-100 text-amber-800 font-extrabold border border-amber-300' : selectionDuMoment.length < 2 ? 'bg-red-100 text-red-700' : 'bg-[#171513] text-[#F3E5AB]'
                          }`}>
                            {selectionDuMoment.length} / 4 Slots Occupés
                          </span>
                          <h3 className="font-luxury text-lg font-bold flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-[#C59B3F]" />
                            Sélection du Moment (Grille Accueil)
                          </h3>
                        </div>
                        <p className="text-xs opacity-75 mt-1">
                          Présentez 2 à 4 parfums en vedette sur l’accueil. Vous pouvez ajouter ou retirer des parfums librement.
                        </p>
                      </div>

                      {selectionDuMoment.length < 2 && (
                        <div className="text-xs font-bold text-red-600 flex items-center gap-1.5 animate-pulse">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Minimum 2 parfums requis</span>
                        </div>
                      )}
                    </div>

                    {/* Active Selected Slots Panel */}
                    <div className="bg-[#FAF8F5] p-4 rounded-2xl border border-[#E8DCC2]/80 space-y-3">
                      <div className="text-xs font-bold text-[#171513] uppercase tracking-wider flex items-center justify-between">
                        <span>Slots Actifs ({selectionDuMoment.length}/4) :</span>
                        <span className="text-[10px] text-[#8C8377] font-normal">Cliquez sur X pour libérer un slot</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {selectionDuMoment.map((product, idx) => (
                          <div key={product.id} className="bg-white p-3 rounded-xl border border-[#C59B3F] flex items-center justify-between gap-2 shadow-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="relative w-9 h-9 bg-[#FAF8F5] rounded-lg p-0.5 border flex-shrink-0">
                                <Image src={product.image} alt={product.name} fill className="object-contain" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-xs truncate text-[#171513]">{product.name}</div>
                                <div className="text-[9px] text-[#8C8377] font-medium">Slot #{idx + 1}</div>
                              </div>
                            </div>
                            <button
                              onClick={() => handleTogglePopular(product.id)}
                              className="p-1.5 rounded-full hover:bg-red-50 text-red-500 hover:text-red-700 transition-colors"
                              title="Retirer de la sélection"
                              aria-label="Retirer du moment"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Quick Search Input */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#9E968D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Rechercher un parfum dans le catalogue à ajouter..."
                        value={promoSearch}
                        onChange={e => setPromoSearch(e.target.value)}
                        className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-2xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                      />
                    </div>

                    {/* Scrollable Product Picker Grid */}
                    <div className="max-h-[380px] overflow-y-auto pr-2 space-y-2 border-t border-[#E8DCC2]/40 pt-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {products
                          .filter(p => !p.isArchived)
                          .filter(p => !promoSearch || p.name.toLowerCase().includes(promoSearch.toLowerCase()) || p.brand?.toLowerCase().includes(promoSearch.toLowerCase()))
                          .map(product => {
                            const isSelected = Boolean(product.isPopular);
                            const isLimitReached = selectionDuMoment.length >= 4 && !isSelected;
                            return (
                              <div
                                key={product.id}
                                className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                                  isSelected ? 'border-[#C59B3F] bg-[#FAF8F5] shadow-xs' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative w-10 h-10 bg-[#FAF8F5] rounded-xl p-1 border flex-shrink-0">
                                    <Image src={product.image} alt={product.name} fill className="object-contain" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-xs truncate">{product.name}</div>
                                    <div className="text-[10px] opacity-70">{product.brand} • {product.price.toLocaleString('fr-FR')} FCFA</div>
                                    {isSelected && (
                                      <span className="inline-block mt-0.5 text-[9px] font-bold text-[#967120] uppercase">
                                        ★ En vedette
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <button
                                  onClick={() => handleTogglePopular(product.id)}
                                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex-shrink-0 ${
                                    isSelected 
                                      ? 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white border border-red-200' 
                                      : isLimitReached
                                      ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                                      : 'border border-[#E8DCC2] hover:bg-[#C59B3F] hover:text-white'
                                  }`}
                                >
                                  {isSelected ? 'Retirer' : isLimitReached ? 'Remplacer' : 'Ajouter'}
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* SUBTAB 2: REMISES & PRIX BARRÉS (GESTION INDIVIDUELLE & PAR LOT) */}
              {/* ------------------------------------------------------------- */}
              {promoSubTab === 'discounts' && (
                <div className="space-y-6">
                  
                  {/* Bulk Promotion Toolbar */}
                  <div className={`p-5 rounded-3xl border space-y-4 bg-gradient-to-br from-[#FAF8F5] to-white border-[#E8DCC2]`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCC2]/60">
                      <div>
                        <h3 className="font-luxury text-base font-bold flex items-center gap-2 text-[#171513]">
                          <Zap className="w-4 h-4 text-[#C59B3F]" />
                          Actions Promotionnelles par Lot (Multi-Sélection)
                        </h3>
                        <p className="text-xs text-[#6B655E]">
                          Cochez un ou plusieurs parfums ci-dessous pour leur appliquer une remise simultanée.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (selectedPromoProductIds.length === products.length) {
                              setSelectedPromoProductIds([]);
                            } else {
                              setSelectedPromoProductIds(products.map(p => p.id));
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl border border-[#E8DCC2] bg-white text-xs font-semibold hover:border-[#C59B3F] flex items-center gap-1.5"
                        >
                          {selectedPromoProductIds.length === products.length ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#C59B3F]" />
                          ) : (
                            <Square className="w-3.5 h-3.5 opacity-50" />
                          )}
                          <span>{selectedPromoProductIds.length === products.length ? 'Tout désélectionner' : 'Tout sélectionner'}</span>
                        </button>

                        <span className="text-xs font-bold text-[#967120] bg-[#FAF8F5] px-2.5 py-1 rounded-xl border border-[#E8DCC2]">
                          {selectedPromoProductIds.length} sélectionné(s)
                        </span>
                      </div>
                    </div>

                    {/* Bulk Action Controls */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171513]">Appliquer une remise de :</span>
                        <div className="flex items-center gap-1">
                          {[10, 15, 20, 25, 30].map(pct => (
                            <button
                              key={pct}
                              onClick={() => setBulkDiscountPercent(pct)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                bulkDiscountPercent === pct 
                                  ? 'bg-[#171513] text-[#F3E5AB]' 
                                  : 'bg-white border border-[#E8DCC2] hover:border-[#C59B3F]'
                              }`}
                            >
                              -{pct}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          max="90"
                          value={bulkDiscountPercent}
                          onChange={e => setBulkDiscountPercent(Number(e.target.value))}
                          className={`w-16 px-2 py-1 rounded-xl border text-xs text-center font-bold ${inputBg}`}
                        />
                        <span className="text-xs font-bold">%</span>
                      </div>

                      <button
                        onClick={handleBulkApplyDiscount}
                        disabled={selectedPromoProductIds.length === 0 || isApplyingBulkPromo}
                        className="px-4 py-1.5 rounded-xl bg-[#C59B3F] hover:bg-[#967120] text-white font-bold text-xs transition-colors disabled:opacity-40 flex items-center gap-1.5 shadow-xs"
                      >
                        {isApplyingBulkPromo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Percent className="w-3.5 h-3.5" />
                        )}
                        <span>Appliquer à la sélection</span>
                      </button>

                      <button
                        onClick={handleBulkClearDiscounts}
                        disabled={selectedPromoProductIds.length === 0 || isApplyingBulkPromo}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold transition-colors disabled:opacity-40 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Réinitialiser prix normaux</span>
                      </button>
                    </div>
                  </div>

                  {/* Search & Filter Toolbar */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${cardBgClass}`}>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#9E968D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Rechercher un parfum par nom ou marque pour appliquer une remise..."
                        value={promoSearch}
                        onChange={e => setPromoSearch(e.target.value)}
                        className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                      />
                    </div>
                  </div>

                  {/* Scrollable Individual Products Pricing & Quick Promo Cards */}
                  <div className="max-h-[500px] overflow-y-auto pr-2 border-t border-[#E8DCC2]/40 pt-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {products
                        .filter(p => !p.isArchived)
                        .filter(p => !promoSearch || p.name.toLowerCase().includes(promoSearch.toLowerCase()) || p.brand?.toLowerCase().includes(promoSearch.toLowerCase()))
                        .map(product => {
                      const isSelectedForBulk = selectedPromoProductIds.includes(product.id);
                      const hasDiscount = Boolean(product.originalPrice && product.originalPrice > product.price);
                      const discountPct = hasDiscount && product.originalPrice
                        ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
                        : null;

                      return (
                        <div
                          key={product.id}
                          className={`p-4 rounded-3xl border space-y-3 transition-all ${
                            isSelectedForBulk 
                              ? 'border-[#C59B3F] ring-2 ring-[#C59B3F]/40 bg-[#FAF8F5]' 
                              : cardBgClass
                          }`}
                        >
                          {/* Card Header with Checkbox & Title */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelectedForBulk}
                                onChange={e => {
                                  if (e.target.checked) {
                                    setSelectedPromoProductIds(prev => [...prev, product.id]);
                                  } else {
                                    setSelectedPromoProductIds(prev => prev.filter(id => id !== product.id));
                                  }
                                }}
                                className="w-4 h-4 rounded text-[#C59B3F] focus:ring-[#C59B3F] cursor-pointer"
                              />
                              <div className="relative w-12 h-12 bg-white rounded-xl p-1 border flex-shrink-0">
                                <Image src={product.image} alt={product.name} fill className="object-contain" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-luxury font-bold text-xs truncate">{product.name}</h4>
                                <span className="text-[10px] text-[#967120] font-bold uppercase">{product.brand}</span>
                              </div>
                            </div>

                            {hasDiscount ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-700 border border-red-300">
                                -{discountPct}%
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FAF8F5] text-[#9E968D] border border-[#E8DCC2]">
                                Prix Standard
                              </span>
                            )}
                          </div>

                          {/* Current Price Display */}
                          <div className="p-2.5 rounded-xl bg-black/5 flex items-center justify-between">
                            <div>
                              <span className="text-[9px] opacity-60 uppercase font-bold block">Prix Boutique</span>
                              <span className="text-sm font-extrabold text-[#171513]">
                                {product.price.toLocaleString('fr-FR')} <span className="text-xs text-[#967120]">FCFA</span>
                              </span>
                            </div>

                            {product.originalPrice && (
                              <div className="text-right">
                                <span className="text-[9px] text-red-600 uppercase font-bold block">Prix Barré</span>
                                <span className="text-xs text-red-500 line-through font-semibold">
                                  {product.originalPrice.toLocaleString('fr-FR')} FCFA
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Quick 1-Click Discount Presets */}
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[10px] font-bold text-[#967120] uppercase block">
                              Appliquer une remise rapide :
                            </span>
                            <div className="grid grid-cols-4 gap-1">
                              {[10, 15, 20, 30].map(pct => (
                                <button
                                  key={pct}
                                  onClick={() => handleApplyQuickDiscount(product, pct)}
                                  className="py-1 rounded-lg border border-[#E8DCC2] bg-white hover:bg-[#171513] hover:text-white text-[10px] font-bold transition-colors text-center"
                                >
                                  -{pct}%
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="pt-2 border-t border-[#E8DCC2]/60 flex items-center justify-between gap-2">
                            {hasDiscount && (
                              <button
                                onClick={() => handleRemoveDiscount(product)}
                                className="text-[10px] font-bold text-red-600 hover:underline flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Annuler remise
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setEditingProduct(product);
                                setIsProductModalOpen(true);
                              }}
                              className="text-[10px] font-bold text-[#967120] hover:underline ml-auto flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              Éditer prix exact
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

              {/* ------------------------------------------------------------- */}
              {/* SUBTAB 3: BIBLIOTHÈQUE & GESTIONNAIRE DE BADGES MARKETING */}
              {/* ------------------------------------------------------------- */}
              {promoSubTab === 'badges' && (
                <div className="space-y-6">
                  
                  {/* Badge Studio Toolbar */}
                  <div className={`p-5 rounded-3xl border space-y-4 bg-gradient-to-br from-[#FAF8F5] to-white border-[#E8DCC2]`}>
                    <div>
                      <h3 className="font-luxury text-base font-bold flex items-center gap-2 text-[#171513]">
                        <Tag className="w-4 h-4 text-[#C59B3F]" />
                        Bibliothèque de Badges Marketing Recommandés
                      </h3>
                      <p className="text-xs text-[#6B655E] mt-0.5">
                        Sélectionnez des parfums ci-dessous puis cliquez sur un badge prédéfini pour l’attribuer instantanément.
                      </p>
                    </div>

                    {/* Pre-made Badge Badges Palette */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {[
                        'Bestseller',
                        'Coup de Cœur',
                        'Nouveauté',
                        'Édition Limitée',
                        'Tendance',
                        'Offre Spéciale',
                        'Cadeau Idéal',
                        'Exclusivité Dakar',
                        '-15% Flash',
                        '-20% Promo',
                        '-30% VIP',
                      ].map(badgePreset => (
                        <button
                          key={badgePreset}
                          onClick={() => handleBulkApplyBadge(badgePreset)}
                          disabled={selectedPromoProductIds.length === 0 || isApplyingBulkPromo}
                          className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white border border-[#E8DCC2] hover:border-[#C59B3F] hover:bg-[#FAF8F5] text-[#967120] transition-all disabled:opacity-40 shadow-xs flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{badgePreset}</span>
                        </button>
                      ))}

                      <button
                        onClick={() => handleBulkApplyBadge(undefined)}
                        disabled={selectedPromoProductIds.length === 0 || isApplyingBulkPromo}
                        className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition-all disabled:opacity-40 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Retirer les badges</span>
                      </button>
                    </div>

                    {/* Custom Badge Input */}
                    <div className="pt-2 border-t border-[#E8DCC2]/60 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold">Ou créer un badge personnalisé :</span>
                      <input
                        type="text"
                        placeholder="ex: Sélection Tabaski, Coffret Luxe..."
                        value={bulkCustomBadge}
                        onChange={e => setBulkCustomBadge(e.target.value)}
                        className={`px-3 py-1.5 text-xs rounded-xl border font-bold ${inputBg}`}
                      />
                      <button
                        onClick={() => handleBulkApplyBadge(bulkCustomBadge)}
                        disabled={selectedPromoProductIds.length === 0 || !bulkCustomBadge.trim() || isApplyingBulkPromo}
                        className="px-4 py-1.5 rounded-xl bg-[#171513] text-[#F3E5AB] text-xs font-bold hover:bg-[#C59B3F] hover:text-white transition-colors disabled:opacity-40"
                      >
                        Appliquer aux {selectedPromoProductIds.length} sélectionné(s)
                      </button>
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${cardBgClass}`}>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#9E968D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Rechercher un parfum par nom ou marque pour attribuer un badge..."
                        value={promoSearch}
                        onChange={e => setPromoSearch(e.target.value)}
                        className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                      />
                    </div>
                  </div>

                  {/* Scrollable Badges Product Matrix */}
                  <div className="max-h-[500px] overflow-y-auto pr-2 border-t border-[#E8DCC2]/40 pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {products
                        .filter(p => !p.isArchived)
                        .filter(p => !promoSearch || p.name.toLowerCase().includes(promoSearch.toLowerCase()) || p.brand?.toLowerCase().includes(promoSearch.toLowerCase()))
                        .map(product => {
                      const isSelectedForBulk = selectedPromoProductIds.includes(product.id);

                      return (
                        <div
                          key={product.id}
                          className={`p-4 rounded-3xl border space-y-3 transition-all ${
                            isSelectedForBulk 
                              ? 'border-[#C59B3F] ring-2 ring-[#C59B3F]/40 bg-[#FAF8F5]' 
                              : cardBgClass
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelectedForBulk}
                                onChange={e => {
                                  if (e.target.checked) {
                                    setSelectedPromoProductIds(prev => [...prev, product.id]);
                                  } else {
                                    setSelectedPromoProductIds(prev => prev.filter(id => id !== product.id));
                                  }
                                }}
                                className="w-4 h-4 rounded text-[#C59B3F] focus:ring-[#C59B3F] cursor-pointer"
                              />
                              <div className="relative w-12 h-12 bg-white rounded-xl p-1 border flex-shrink-0">
                                <Image src={product.image} alt={product.name} fill className="object-contain" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-luxury font-bold text-xs truncate">{product.name}</h4>
                                <span className="text-[10px] text-[#967120] font-bold uppercase">{product.brand}</span>
                              </div>
                            </div>

                            {product.badge ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#FBF4E2] text-[#967120] border border-[#E8DCC2] shadow-xs">
                                {product.badge}
                              </span>
                            ) : (
                              <span className="text-[10px] opacity-40 italic">Aucun badge</span>
                            )}
                          </div>

                          {/* Quick 1-Click Badge Selector for this card */}
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[9px] font-bold text-[#967120] uppercase block">
                              Changer le badge rapidement :
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {['Bestseller', 'Coup de Cœur', 'Nouveauté', 'Tendance'].map(b => (
                                <button
                                  key={b}
                                  onClick={() => handleSetProductBadge(product, product.badge === b ? undefined : b)}
                                  className={`px-2 py-0.5 rounded-lg text-[9px] font-bold transition-all ${
                                    product.badge === b
                                      ? 'bg-[#171513] text-[#F3E5AB] border border-[#C59B3F]'
                                      : 'bg-white border border-[#E8DCC2] hover:border-[#C59B3F] text-[#171513]'
                                  }`}
                                >
                                  {product.badge === b ? '✓ ' + b : b}
                                </button>
                              ))}
                              {product.badge && (
                                <button
                                  onClick={() => handleSetProductBadge(product, undefined)}
                                  className="px-2 py-0.5 rounded-lg text-[9px] font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                                >
                                  Effacer
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

              {/* ------------------------------------------------------------- */}
              {/* SUBTAB 4: CAMPAGNE GLOBALE, RUBAN & BANNIÈRES AUTO-EXPIRANTES */}
              {/* ------------------------------------------------------------- */}
              {promoSubTab === 'campaigns' && (
                <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8DCC2]/60">
                    <div>
                      <h3 className="font-luxury text-lg font-bold flex items-center gap-2">
                        <Clock className="w-5 h-5 text-[#C59B3F]" />
                        Campagne Globale, Ruban & Bannières (Auto-Expirants)
                      </h3>
                      <p className="text-xs opacity-75 mt-0.5">
                        La campagne globale s’applique par-dessus tout le catalogue entre les deux dates. Les badges manuels « -15% » en doublon sont masqués automatiquement.
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      isPromoActive(new Date(), promoDraft)
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-[#FAF8F5] text-[#6B655E] border border-[#E8DCC2]'
                    }`}>
                      {isPromoActive(new Date(), promoDraft)
                        ? 'Active en ce moment'
                        : promoDraft.enabled
                        ? 'Hors période programmée'
                        : 'Désactivée'}
                    </span>
                  </div>

                  {/* Activation campagne */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2]">
                    <div>
                      <p className="text-sm font-bold text-[#171513]">Activer la remise globale</p>
                      <p className="text-xs text-[#6B655E]">Applique automatiquement le pourcentage de remise sur toutes les fragrances.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromoDraft(prev => ({ ...prev, enabled: !prev.enabled }))}
                      className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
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
                        placeholder="Offre de Décembre"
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
                        onChange={e => setPromoDraft(prev => ({ ...prev, discountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)) }))}
                        className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider opacity-80">Date et heure de début</label>
                      <input
                        type="datetime-local"
                        value={isoToLocalInput(promoDraft.startsAt)}
                        onChange={e => setPromoDraft(prev => ({ ...prev, startsAt: localInputToIso(e.target.value, prev.startsAt) }))}
                        className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider opacity-80">Date et heure de fin (expiration auto)</label>
                      <input
                        type="datetime-local"
                        value={isoToLocalInput(promoDraft.endsAt)}
                        onChange={e => setPromoDraft(prev => ({ ...prev, endsAt: localInputToIso(e.target.value, prev.endsAt) }))}
                        className="w-full text-sm p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] text-[#171513] focus:outline-none focus:border-[#C59B3F]"
                      />
                    </div>
                  </div>

                  {/* Ruban en haut du site */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#171513]">Ruban d’annonce en haut du site</p>
                        <p className="text-xs text-[#6B655E]">Affiché uniquement pendant la campagne active (sinon le bandeau livraison normal revient).</p>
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
                        {promoDraft.showRibbon ? 'Affiché' : 'Masqué'}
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

                  {/* Bannières promotionnelles */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8DCC2] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#171513]">Bannières promotionnelles (Accueil & Boutique)</p>
                        <p className="text-xs text-[#6B655E]">Contrôlez la visibilité des bannières et liez-les aux dates de la campagne.</p>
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
                          onClick={() => setPromoDraft(prev => ({ ...prev, linkBannersToCampaign: !prev.linkBannersToCampaign }))}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#6B655E]">Accueil Desktop (1920×600)</label>
                        <input
                          type="text"
                          value={promoDraft.bannerDesktopHome}
                          onChange={e => setPromoDraft(prev => ({ ...prev, bannerDesktopHome: e.target.value }))}
                          className="w-full text-xs p-2.5 rounded-xl bg-white border border-[#E8DCC2] text-[#171513]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#6B655E]">Accueil Mobile (1080×1350)</label>
                        <input
                          type="text"
                          value={promoDraft.bannerMobileHome}
                          onChange={e => setPromoDraft(prev => ({ ...prev, bannerMobileHome: e.target.value }))}
                          className="w-full text-xs p-2.5 rounded-xl bg-white border border-[#E8DCC2] text-[#171513]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#6B655E]">Boutique Desktop (1920×600)</label>
                        <input
                          type="text"
                          value={promoDraft.bannerDesktopCatalog}
                          onChange={e => setPromoDraft(prev => ({ ...prev, bannerDesktopCatalog: e.target.value }))}
                          className="w-full text-xs p-2.5 rounded-xl bg-white border border-[#E8DCC2] text-[#171513]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#6B655E]">Boutique Mobile (1080×1350)</label>
                        <input
                          type="text"
                          value={promoDraft.bannerMobileCatalog}
                          onChange={e => setPromoDraft(prev => ({ ...prev, bannerMobileCatalog: e.target.value }))}
                          className="w-full text-xs p-2.5 rounded-xl bg-white border border-[#E8DCC2] text-[#171513]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={isSavingCampaign}
                      onClick={async () => {
                        setIsSavingCampaign(true);
                        const res = await savePromoConfig(promoDraft);
                        setIsSavingCampaign(false);
                        if (res.success) {
                          setSaveMessage('Campagne, ruban et bannières enregistrés !');
                          setTimeout(() => setSaveMessage(null), 3500);
                        } else {
                          alert(res.error || 'Erreur lors de la sauvegarde.');
                        }
                      }}
                      className="px-6 py-3 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSavingCampaign ? 'Enregistrement...' : 'Enregistrer la campagne'}</span>
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 3: BANNIÈRES SHOOTING EDITORIAL (With Image Upload & ObjectPosition) */}
          {/* ============================================================ */}
          {activeTab === 'banners' && (
            <div className="space-y-6">
              <div className={`p-6 rounded-3xl border space-y-6 ${cardBgClass}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-[#C59B3F]" />
                      Bannières Éditoriales de Shooting
                    </h2>
                    <p className="text-xs opacity-75">
                      Gérez les visuels, titres, tags, liens et cadrages photos (Position de l'image).
                    </p>
                  </div>
                </div>

                {banners.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl border border-dashed border-[#E8DCC2] space-y-3">
                    <ImageIcon className="w-8 h-8 text-[#9E968D] mx-auto" />
                    <p className="text-xs opacity-70">Aucune bannière de shooting configurée. La page d’accueil s’adapte automatiquement sans bannière.</p>
                    <button
                      onClick={handleAddBanner}
                      className="px-4 py-2 rounded-full bg-[#171513] text-white text-xs font-bold"
                    >
                      Ajouter une bannière
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {banners.map((banner, index) => (
                      <div key={banner.id} className={`p-4 rounded-2xl border space-y-3 ${subCardBg}`}>
                        <div className="relative w-full h-48 rounded-xl overflow-hidden border">
                          <Image 
                            src={banner.image} 
                            alt={banner.alt} 
                            fill 
                            style={{ objectPosition: banner.objectPosition || 'center' }}
                            className="object-cover" 
                          />
                          <button
                            onClick={() => handleDeleteBanner(banner.id)}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700"
                            title="Supprimer la bannière"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div>
                            <label className="text-[10px] text-[#967120] uppercase font-bold">Tag Supérieur</label>
                            <input
                              type="text"
                              value={banner.tag}
                              onChange={e => {
                                const val = e.target.value;
                                setLocalBanners(prev => prev.map((b, i) => i === index ? { ...b, tag: val } : b));
                                setHasUnsavedChanges(true);
                              }}
                              className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-[#967120] uppercase font-bold">Titre Principal</label>
                            <input
                              type="text"
                              value={banner.title}
                              onChange={e => {
                                const val = e.target.value;
                                setLocalBanners(prev => prev.map((b, i) => i === index ? { ...b, title: val } : b));
                                setHasUnsavedChanges(true);
                              }}
                              className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-[#967120] uppercase font-bold">Texte Bouton</label>
                              <input
                                type="text"
                                value={banner.linkText}
                                onChange={e => {
                                  const val = e.target.value;
                                  setLocalBanners(prev => prev.map((b, i) => i === index ? { ...b, linkText: val } : b));
                                  setHasUnsavedChanges(true);
                                }}
                                className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                              />
                            </div>

                            <div>
                              <label className="text-[10px] text-[#967120] uppercase font-bold">Lien Cible</label>
                              <input
                                type="text"
                                value={banner.href}
                                onChange={e => {
                                  const val = e.target.value;
                                  setLocalBanners(prev => prev.map((b, i) => i === index ? { ...b, href: val } : b));
                                  setHasUnsavedChanges(true);
                                }}
                                className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                              />
                            </div>
                          </div>

                          {/* Image position (cadrage) */}
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-[#967120] uppercase font-bold">Cadrage / Position</label>
                              <select
                                value={banner.objectPosition || 'center'}
                                onChange={e => {
                                  const val = e.target.value;
                                  setLocalBanners(prev => prev.map((b, i) => i === index ? { ...b, objectPosition: val } : b));
                                  setHasUnsavedChanges(true);
                                }}
                                className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                              >
                                <option value="center">Centré (Center)</option>
                                <option value="top">Haut (Top)</option>
                                <option value="bottom">Bas (Bottom)</option>
                                <option value="left">Gauche (Left)</option>
                                <option value="right">Droite (Right)</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-[10px] text-[#967120] uppercase font-bold">Changer la Photo</label>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveBannerIndexForUpload(index);
                                  bannerFileInputRef.current?.click();
                                }}
                                className="w-full py-1.5 px-3 rounded-xl bg-[#171513] text-white hover:bg-[#C59B3F] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Uploader</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-[#E8DCC2] flex justify-end">
                  <button
                    onClick={async () => {
                      if (supabase) {
                        const formatted = localBanners.map((b, i) => ({
                          id: b.id,
                          tag: b.tag,
                          title: b.title,
                          image: b.image,
                          alt: b.alt || 'Bannière MG Perfume',
                          link_text: b.linkText || 'Découvrir',
                          href: b.href || '/boutique',
                          bg_color: b.bgColor || '#171513',
                          object_position: b.objectPosition || 'center',
                          display_order: i,
                        }));
                        await supabase.from('editorial_banners').upsert(formatted, { onConflict: 'id' });
                      }
                      await refreshStore();
                      showFeedback('Bannières shooting enregistrées');
                    }}
                    className="px-5 py-2.5 rounded-full bg-[#171513] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#C59B3F] flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Enregistrer les bannières</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 4: FRAIS DE LIVRAISON */}
          {/* ============================================================ */}
          {activeTab === 'shipping' && (
            <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
              <div>
                <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#C59B3F]" />
                  Zones & Frais de Livraison
                </h2>
                <p className="text-xs opacity-75">
                  Ajustez les tarifs et délais pour Dakar Centre, banlieues et régions.
                </p>
              </div>

              <div className="space-y-3">
                {localShipping.map((zone, index) => (
                  <div key={zone.id} className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${subCardBg}`}>
                    <div className="space-y-1">
                      <span className="font-bold text-sm">{zone.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] opacity-70">Délai :</span>
                        <input
                          type="text"
                          value={zone.delay}
                          onChange={e => {
                            const val = e.target.value;
                            setLocalShipping(prev => prev.map((z, i) => i === index ? { ...z, delay: val } : z));
                            setHasUnsavedChanges(true);
                          }}
                          className={`px-2 py-1 text-xs rounded-lg border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs opacity-70">Prix (FCFA) :</span>
                      <input
                        type="number"
                        value={zone.price}
                        onChange={e => {
                          const val = Number(e.target.value);
                          setLocalShipping(prev => prev.map((z, i) => i === index ? { ...z, price: val } : z));
                          setHasUnsavedChanges(true);
                        }}
                        className={`px-3 py-1.5 text-xs rounded-xl border font-bold focus:outline-none focus:border-[#C59B3F] w-28 text-right ${inputBg}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#E8DCC2] flex justify-end">
                <button
                  onClick={async () => {
                    if (supabase) {
                      await supabase.from('shipping_zones').upsert(localShipping, { onConflict: 'id' });
                    }
                    await refreshStore();
                    showFeedback('Frais de livraison mis à jour');
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#171513] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#C59B3F] flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Enregistrer les tarifs</span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 5: FAQ */}
          {/* ============================================================ */}
          {activeTab === 'faq' && (
            <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-[#C59B3F]" />
                    Foire Aux Questions (FAQ)
                  </h2>
                  <p className="text-xs opacity-75 mt-0.5">Modifiez ou ajoutez des questions fréquentes pour vos clients.</p>
                </div>

                <button
                  onClick={() => {
                    setLocalFaqs(prev => [...prev, { q: 'Nouvelle Question ?', a: 'Réponse détaillée ici...' }]);
                    setHasUnsavedChanges(true);
                  }}
                  className="self-start sm:self-auto shrink-0 px-3.5 py-2 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C59B3F]" />
                  <span>Ajouter une question</span>
                </button>
              </div>

              <div className="space-y-4">
                {localFaqs.map((faq, index) => (
                  <div key={index} className={`p-4 rounded-2xl border space-y-2 relative ${subCardBg}`}>
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={faq.q}
                        onChange={e => {
                          const val = e.target.value;
                          setLocalFaqs(prev => prev.map((f, i) => i === index ? { ...f, q: val } : f));
                          setHasUnsavedChanges(true);
                        }}
                        className={`w-full px-3 py-1.5 text-xs font-bold rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                      />
                      <button
                        onClick={() => {
                          setLocalFaqs(prev => prev.filter((_, i) => i !== index));
                          setHasUnsavedChanges(true);
                        }}
                        className="p-1.5 text-red-500 hover:text-red-400"
                        title="Supprimer la question"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <textarea
                      value={faq.a}
                      rows={2}
                      onChange={e => {
                        const val = e.target.value;
                        setLocalFaqs(prev => prev.map((f, i) => i === index ? { ...f, a: val } : f));
                        setHasUnsavedChanges(true);
                      }}
                      className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                    />
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#E8DCC2] flex justify-end">
                <button
                  onClick={async () => {
                    if (supabase) {
                      const formatted = localFaqs.map((f, i) => ({
                        id: `faq-${i}`,
                        q: f.q,
                        a: f.a,
                        display_order: i,
                      }));
                      await supabase.from('faqs').upsert(formatted, { onConflict: 'id' });
                    }
                    await refreshStore();
                    showFeedback('FAQ enregistrée avec succès');
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#171513] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#C59B3F] flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Enregistrer la FAQ</span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 6: SUPABASE CLOUD & HISTORIQUE DES SNAPSHOTS */}
          {/* ============================================================ */}
          {activeTab === 'supabase' && (
            <div className={`rounded-3xl p-6 border space-y-8 ${cardBgClass}`}>
              <div>
                <h2 className="font-luxury text-xl sm:text-2xl font-bold flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#3ECF8E]" />
                  Supabase Cloud & Historique des Snapshots
                </h2>
                <p className="text-xs opacity-75 mt-1">
                  Créez des points de sauvegarde complets et restaurez n’importe quel état de votre catalogue en un clic.
                </p>
              </div>

              {/* Status & SQL Script helper */}
              <div className={`p-5 rounded-2xl border space-y-3 ${subCardBg}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCC2]/60">
                  <div className="flex items-center gap-2.5 font-bold text-xs">
                    <span className={`w-3 h-3 rounded-full ${isSupabaseConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    <span>Statut Connexion Supabase : {isSupabaseConfigured ? 'Connecté & Opérationnel' : 'Identifiants en attente'}</span>
                  </div>

                  <button
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#171513] text-white text-xs font-bold hover:bg-[#C59B3F] transition-all"
                  >
                    {hasCopiedSql ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#C59B3F]" />}
                    <span>{hasCopiedSql ? 'Code SQL Copié' : 'Copier le Script SQL'}</span>
                  </button>
                </div>

                <p className="text-xs opacity-75 leading-relaxed">
                  Toutes les tables PostgreSQL (<code>products</code>, <code>editorial_banners</code>, <code>shipping_zones</code>, <code>faqs</code>, <code>site_backups</code>) sont actives et synchronisées en temps réel.
                </p>
              </div>

              {/* Create Snapshot Card */}
              <div className={`p-5 rounded-2xl border space-y-4 ${subCardBg}`}>
                <div className="flex items-center gap-2 text-[#3ECF8E] font-bold text-sm">
                  <CloudUpload className="w-4 h-4" />
                  <h3>Créer un Nouveau Snapshot Cloud</h3>
                </div>

                <form onSubmit={handleCreateSnapshot} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={newSnapshotName}
                    onChange={e => setNewSnapshotName(e.target.value)}
                    placeholder="Nom du snapshot (ex: Sauvegarde Rentrée 2026)..."
                    className={`flex-grow px-4 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-[#3ECF8E] ${inputBg}`}
                  />

                  <button
                    type="submit"
                    disabled={isCreatingSnapshot}
                    className="px-6 py-2.5 rounded-xl bg-[#3ECF8E] hover:bg-[#34b27b] text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-xs whitespace-nowrap"
                  >
                    {isCreatingSnapshot ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Enregistrement...</span>
                      </>
                    ) : (
                      <>
                        <CloudUpload className="w-4 h-4" />
                        <span>Enregistrer Snapshot</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Snapshots History List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-luxury text-base font-bold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#C59B3F]" />
                    <span>Liste des Snapshots Cloud ({snapshots.length})</span>
                  </h3>

                  <button
                    onClick={fetchSnapshots}
                    className="text-xs text-[#967120] hover:underline font-bold flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSnapshots ? 'animate-spin' : ''}`} />
                    <span>Actualiser</span>
                  </button>
                </div>

                {isLoadingSnapshots ? (
                  <div className="p-8 text-center text-xs opacity-60">
                    Chargement des snapshots...
                  </div>
                ) : snapshots.length === 0 ? (
                  <div className={`p-6 rounded-2xl border text-center text-xs opacity-75 ${subCardBg}`}>
                    Aucun snapshot enregistré pour le moment. Utilisez le formulaire ci-dessus pour en créer un.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {snapshots.map(s => {
                      const prodCount = Array.isArray(s.products_data) ? s.products_data.length : 0;
                      const dateStr = s.created_at ? new Date(s.created_at).toLocaleString('fr-FR') : 'Date inconnue';
                      const isRestoring = restoringSnapshotId === s.id;

                      return (
                        <div 
                          key={s.id}
                          className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all hover:border-[#C59B3F]/60 ${subCardBg}`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm">{s.backup_name}</h4>
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#C59B3F]/20 text-[#967120] border border-[#C59B3F]/40">
                                {prodCount} Parfums
                              </span>
                            </div>
                            <div className="text-[11px] opacity-60 flex items-center gap-1.5">
                              <Clock className="w-3 h-3" />
                              <span>Enregistré le {dateStr}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-auto">
                            <button
                              onClick={() => handleRestoreSnapshot(s)}
                              disabled={isRestoring}
                              className="px-4 py-2 rounded-xl bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50"
                            >
                              {isRestoring ? (
                                <>
                                  <RefreshCw className="w-4 h-4 animate-spin" />
                                  <span>Restauration...</span>
                                </>
                              ) : (
                                <>
                                  <FolderSync className="w-3.5 h-3.5 text-[#C59B3F]" />
                                  <span>Restaurer</span>
                                </>
                              )}
                            </button>

                            <button
                              onClick={() => handleDeleteSnapshot(s)}
                              className="p-2 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                              title="Supprimer ce snapshot"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Local JSON Export/Import */}
              <div className={`p-5 rounded-2xl border space-y-3 ${subCardBg}`}>
                <div className="flex items-center gap-2 font-bold text-sm">
                  <FileJson className="w-4 h-4 text-[#C59B3F]" />
                  <h4>Export / Import Fichier Local (.json)</h4>
                </div>
                <p className="text-xs opacity-75">
                  Téléchargez une copie autonome complète sur votre appareil ou importez un ancien fichier.
                </p>

                <input
                  type="file"
                  ref={jsonFileInputRef}
                  onChange={handleImportJsonBackup}
                  accept=".json,application/json"
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    onClick={handleExportJsonBackup}
                    className="px-5 py-2.5 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-xs"
                  >
                    <Download className="w-4 h-4 text-[#C59B3F]" />
                    <span>Télécharger Sauvegarde (.json)</span>
                  </button>

                  <button
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="px-5 py-2.5 rounded-full border border-[#E8DCC2] hover:bg-black/5 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all"
                  >
                    <Upload className="w-4 h-4 text-[#967120]" />
                    <span>Importer un fichier (.json)</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 8: STATISTIQUES (mesure d'audience, même contrat que Continental) */}
          {/* ============================================================ */}
          {activeTab === 'stats' && <StatsPanel />}

          {/* ============================================================ */}
          {/* TAB 7: CONTACT & RÉSEAUX */}
          {/* ============================================================ */}
          {activeTab === 'settings' && (
            <div className={`rounded-3xl p-6 border space-y-6 ${cardBgClass}`}>
              <div>
                <h2 className="font-luxury text-xl font-bold flex items-center gap-2">
                  <Settings className="w-5 h-5 text-[#C59B3F]" />
                  Coordonnées & Réseaux Sociaux
                </h2>
                <p className="text-xs opacity-75">
                  Mettez à jour le numéro WhatsApp pour les commandes directes et vos liens sociaux.
                </p>
              </div>

              {/* Livraison offerte pour tous les produits */}
              <div className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${isDark ? 'border-white/10 bg-white/5' : 'border-[#E8DCC2] bg-[#FAF8F5]'}`}>
                <div className="min-w-0">
                  <p className="text-xs font-bold flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#C59B3F]" />
                    Livraison offerte pour tous les produits
                  </p>
                  <p className="text-[10px] text-[#6B655E] mt-1">
                    {freeForAllDelivery
                      ? 'Activé : toutes les commandes sont livrées gratuitement, quel que soit le panier.'
                      : 'Désactivé : la livraison est offerte uniquement pour les parfums marqués « Livraison Gratuite ».'}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const next = !freeForAllDelivery;
                    const res = await saveDeliverySettings(next);
                    if (res.success) {
                      showFeedback(next
                        ? 'Livraison offerte activée pour tous les produits'
                        : 'Livraison offerte limitée aux parfums sélectionnés');
                    } else {
                      showFeedback(res.error || 'Erreur lors de l’enregistrement de la livraison');
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${freeForAllDelivery ? 'bg-emerald-500' : 'bg-[#D8CFC0]'}`}
                  aria-label="Activer ou désactiver la livraison offerte pour tous les produits"
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${freeForAllDelivery ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Numéro WhatsApp (sans +)</label>
                  <input
                    type="text"
                    value={localContact.whatsappNumber}
                    onChange={e => {
                      setLocalContact({ ...localContact, whatsappNumber: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Téléphone d'appel</label>
                  <input
                    type="text"
                    value={localContact.phoneFormatted}
                    onChange={e => {
                      setLocalContact({ ...localContact, phoneFormatted: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Email de Contact</label>
                  <input
                    type="email"
                    value={localContact.email}
                    onChange={e => {
                      setLocalContact({ ...localContact, email: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Page Facebook</label>
                  <input
                    type="text"
                    value={localSocial.facebook || ''}
                    onChange={e => {
                      setLocalSocial({ ...localSocial, facebook: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="https://facebook.com/..."
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Compte Instagram</label>
                  <input
                    type="text"
                    value={localSocial.instagram || ''}
                    onChange={e => {
                      setLocalSocial({ ...localSocial, instagram: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="https://instagram.com/..."
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Compte TikTok</label>
                  <input
                    type="text"
                    value={localSocial.tiktok || ''}
                    onChange={e => {
                      setLocalSocial({ ...localSocial, tiktok: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="https://tiktok.com/@..."
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Horaires d'ouverture</label>
                  <input
                    type="text"
                    value={localContact.hours}
                    onChange={e => {
                      setLocalContact({ ...localContact, hours: e.target.value });
                      setHasUnsavedChanges(true);
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8DCC2] flex justify-end">
                <button
                  onClick={async () => {
                    const updatedContact = {
                      ...localContact,
                      phoneFormatted: localContact.phoneFormatted || localContact.phone,
                      whatsappNumber: localContact.whatsappNumber || localContact.phone
                    };
                    await updateSettings(updatedContact, localSocial);
                    setHasUnsavedChanges(false);
                    showFeedback('Coordonnées et réseaux sociaux enregistrés avec succès');
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#171513] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#C59B3F] flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Enregistrer les coordonnées</span>
                </button>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* ============================================================ */}
      {/* MODAL: AJOUTER / MODIFIER UN PRODUIT (With Sticky Close Bar) */}
      {/* ============================================================ */}
      {isProductModalOpen && editingProduct && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setIsProductModalOpen(false)}
        >
          <div 
            className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl flex flex-col ${cardBgClass}`}
            onClick={e => e.stopPropagation()}
          >
            
            {/* STICKY MODAL HEADER BAR (Rule 7.2: Always visible upon scrolling) */}
            <div className={`sticky top-0 z-30 px-6 py-3.5 border-b flex items-center justify-between backdrop-blur-md ${isDark ? 'bg-[#171513]/95 border-white/10' : 'bg-white/95 border-[#E8DCC2]'}`}>
              <h3 className="font-luxury text-base sm:text-lg font-bold flex items-center gap-2">
                <Package className="w-5 h-5 text-[#C59B3F]" />
                <span>{editingProduct.id.startsWith('product-') ? 'Nouveau Parfum' : 'Modifier le Parfum'}</span>
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1.5 rounded-full border text-xs font-bold hover:bg-red-500 hover:text-white transition-colors"
                aria-label="Fermer la modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductForm} className="p-6 sm:p-8 space-y-6 text-xs">
              
              {/* Image Upload Area with Pure White Box */}
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border border-dashed border-[#C59B3F]/40 bg-black/5">
                <div className="relative w-24 h-28 bg-white rounded-xl p-1 border flex-shrink-0 flex items-center justify-center">
                  {editingProduct.image ? (
                    <Image src={editingProduct.image} alt="Preview" fill className="object-contain p-1" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-gray-400" />
                  )}
                </div>

                <div className="flex-grow space-y-2 text-center sm:text-left">
                  <span className="font-bold text-[11px] block">Image du Flacon (Fond Blanc recommandé)</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageFileChange}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-full bg-[#171513] text-white font-bold text-xs flex items-center gap-1.5 hover:bg-[#C59B3F]"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#C59B3F]" />
                      <span>Uploader une photo</span>
                    </button>
                    <span className="text-[10px] opacity-70">ou saisir le chemin</span>
                  </div>
                  <input
                    type="text"
                    value={editingProduct.image}
                    onChange={e => setEditingProduct({ ...editingProduct, image: e.target.value })}
                    placeholder="/images/products/... ou https://..."
                    className={`w-full px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Nom du Parfum *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={e => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Maison / Marque</label>
                  <input
                    type="text"
                    value={editingProduct.brand || ''}
                    onChange={e => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Prix Actuel (FCFA) *</label>
                  <input
                    type="number"
                    required
                    value={editingProduct.price}
                    onChange={e => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Prix Barré Promo (Optionnel)</label>
                  <input
                    type="number"
                    placeholder="ex: 30000"
                    value={editingProduct.originalPrice || ''}
                    onChange={e => setEditingProduct({ ...editingProduct, originalPrice: e.target.value ? Number(e.target.value) : undefined })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Volume / Contenance</label>
                  <input
                    type="text"
                    value={editingProduct.volume}
                    onChange={e => setEditingProduct({ ...editingProduct, volume: e.target.value })}
                    placeholder="ex: 100 ml, 50 ml, 30 ml"
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Badge Promotionnel</label>
                  <input
                    type="text"
                    value={editingProduct.badge || ''}
                    onChange={e => setEditingProduct({ ...editingProduct, badge: e.target.value || undefined })}
                    placeholder="ex: Bestseller, Coup de Cœur, Nouveauté"
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Famille Olfactive</label>
                  <select
                    value={editingProduct.family}
                    onChange={e => setEditingProduct({ ...editingProduct, family: e.target.value as ScentFamily })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  >
                    <option value="oriental">Oriental & Épices</option>
                    <option value="gourmand">Gourmand & Sucré</option>
                    <option value="boise">Boisé & Cèdre</option>
                    <option value="floral">Floral & Fruité</option>
                    <option value="aquatique">Frais & Hespéridé</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#967120] uppercase">Catégorie / Titre</label>
                  <input
                    type="text"
                    value={editingProduct.categoryLabel}
                    onChange={e => setEditingProduct({ ...editingProduct, categoryLabel: e.target.value })}
                    placeholder="ex: Eau de Parfum, Élixir Féminin"
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#967120] uppercase">Slogan Poétique (Tagline)</label>
                <input
                  type="text"
                  value={editingProduct.tagline}
                  onChange={e => setEditingProduct({ ...editingProduct, tagline: e.target.value })}
                  placeholder="ex: Sillage ambré chaleureux et vanille précieuse"
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#967120] uppercase">Description Détaillée</label>
                <textarea
                  rows={3}
                  value={editingProduct.description}
                  onChange={e => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                />
              </div>

              {/* Olfactory Pyramid Inputs */}
              <div className={`p-4 rounded-2xl border space-y-3 ${subCardBg}`}>
                <span className="font-bold text-[#967120] uppercase tracking-wider text-[11px] block">
                  Pyramide Olfactive (Séparer par des virgules)
                </span>

                <div>
                  <label className="text-[10px] opacity-70">Notes de Tête :</label>
                  <input
                    type="text"
                    value={editingProduct.topNotes.join(', ')}
                    onChange={e => setEditingProduct({ ...editingProduct, topNotes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                    className={`w-full px-3 py-1.5 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] opacity-70">Notes de Cœur :</label>
                  <input
                    type="text"
                    value={editingProduct.heartNotes.join(', ')}
                    onChange={e => setEditingProduct({ ...editingProduct, heartNotes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                    className={`w-full px-3 py-1.5 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] opacity-70">Notes de Fond :</label>
                  <input
                    type="text"
                    value={editingProduct.baseNotes.join(', ')}
                    onChange={e => setEditingProduct({ ...editingProduct, baseNotes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                    className={`w-full px-3 py-1.5 rounded-xl border focus:outline-none focus:border-[#C59B3F] ${inputBg}`}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8DCC2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className={`px-4 py-2 rounded-full border text-xs font-bold ${subCardBg}`}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={isSavingProductModal}
                  className="px-6 py-2.5 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingProductModal ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Enregistrer</span>
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
