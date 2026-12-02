'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { usePromo } from '@/lib/usePromo';

interface PromoBannerProps {
  variant?: 'photo' | 'editorial';
  href?: string;
}

export function PromoBanner({ variant = 'photo', href = '/boutique' }: PromoBannerProps) {
  const { active, countdown, percentLabel, label } = usePromo();

  if (!active) return null;

  const desktopSrc =
    variant === 'editorial'
      ? '/images/promos/decembre-15-editorial-desktop.png'
      : '/images/promos/decembre-15-desktop.png';

  const mobileSrc =
    variant === 'editorial'
      ? '/images/promos/decembre-15-editorial-mobile.png'
      : '/images/promos/decembre-15-mobile.png';

  return (
    <section
      aria-label="Offre de décembre : -15 % sur toutes nos fragrances"
      className="py-6 sm:py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
    >
      <Link
        href={href}
        className="group block overflow-hidden rounded-3xl border border-[#E8DCC2] bg-white shadow-sm hover:shadow-xl transition-all duration-500"
      >
        {/* Desktop / Tablet (1920x600) */}
        <div className="relative hidden md:block w-full aspect-[16/5] bg-[#171513]">
          <Image
            src={desktopSrc}
            alt="Offre de décembre MG Perfume : -15 % sur toutes nos fragrances du 2 au 15 décembre"
            fill
            sizes="(max-width: 1280px) 95vw, 1240px"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.01]"
            priority
          />
        </div>

        {/* Mobile (1080x1350) */}
        <div className="relative md:hidden w-full aspect-[4/5] bg-[#171513]">
          <Image
            src={mobileSrc}
            alt="Offre de décembre MG Perfume : -15 % sur toutes nos fragrances du 2 au 15 décembre"
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
        </div>

        {/* Barre d'information raffinée sous la bannière */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] border-t border-[#E8DCC2] px-5 py-3.5 text-xs sm:px-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#171513] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F3E5AB]">
              <Sparkles className="w-3 h-3 text-[#C59B3F]" />
              {percentLabel} automatique
            </span>
            <span className="font-semibold text-[#171513]">
              {label} · sur toutes nos fragrances{countdown ? ` · ${countdown}` : ''}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#967120] group-hover:text-[#171513] transition-colors">
            {href === '#catalogue' ? 'Choisir mon parfum' : 'Découvrir la boutique'}
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </Link>
    </section>
  );
}
