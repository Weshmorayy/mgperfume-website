import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] text-[#171513] px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8DCC2] p-8 text-center space-y-5 shadow-xs">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF4E2] border border-[#E8DCC2] text-[#967120] text-[11px] font-bold uppercase tracking-widest">
          <Sparkles className="w-3.5 h-3.5 text-[#C59B3F]" />
          MG Perfume
        </div>
        <h1 className="font-luxury text-4xl font-bold text-[#171513]">404</h1>
        <p className="text-sm text-[#6B655E] leading-relaxed">
          Ce parfum ou cette page n’est plus disponible. Découvrez nos fragrances en stock dans la boutique.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
          <Link
            href="/boutique"
            className="px-6 py-3 rounded-full bg-[#171513] hover:bg-[#C59B3F] text-white text-xs font-bold uppercase tracking-wider transition-colors"
          >
            Voir la boutique
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 px-6 py-3 rounded-full bg-[#FAF8F5] border border-[#E8DCC2] hover:border-[#C59B3F] text-[#171513] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
