'use client';

import { useState, useEffect, useMemo } from 'react';
import { useStore } from '@/context/StoreContext';
import {
  isPromoActive,
  getPromoCountdownLabel,
  resolvePromoConfig,
  type PromoConfig,
} from '@/lib/promo';

export function usePromo() {
  const { promoConfig } = useStore();
  const config: PromoConfig = useMemo(
    () => resolvePromoConfig(promoConfig),
    [promoConfig],
  );

  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, [config]);

  const active = isPromoActive(now, config);
  const countdown = getPromoCountdownLabel(now, config);

  const percentLabel = `-${config.discountPercent}%`;
  const ribbonText =
    config.ribbonText ||
    `${config.label} : ${percentLabel} sur toutes nos fragrances${countdown ? ` • ${countdown}` : ''}`;
  const showRibbon = active && config.showRibbon;
  const showBanners = config.showBanners && (config.linkBannersToCampaign ? active : true);

  return {
    active,
    countdown,
    config,
    discountPercent: config.discountPercent,
    percentLabel,
    label: config.label,
    ribbonText,
    showRibbon,
    showBanners,
  };
}
