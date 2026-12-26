import { ArrowRight } from 'lucide-react';
import { type StoreSettings } from '../utils/storeSettingsValidation';
import { SafeImage } from './SafeImage';

interface HeroSectionProps {
  settings: StoreSettings;
  isLoading?: boolean;
  onShopNow: () => void;
  onExploreCollection: () => void;
}

export function HeroSection({
  settings,
  isLoading = false,
  onShopNow,
  onExploreCollection,
}: HeroSectionProps) {
  if (isLoading) {
    return (
      <section
        aria-label="Loading hero showcase"
        aria-busy="true"
        className="relative overflow-hidden bg-[#111110] text-[#FAFAF9]"
      >
        <div className="mx-auto flex min-h-[480px] w-full max-w-6xl items-center px-4 py-14 sm:min-h-[560px] sm:px-6 sm:py-20 lg:min-h-[min(640px,calc(100svh-4rem))] lg:px-8">
          <div className="w-full max-w-xl animate-pulse space-y-6">
            <div className="h-3 w-36 bg-[#FAFAF9]/15" />
            <div className="space-y-3">
              <div className="h-12 w-full max-w-md bg-[#FAFAF9]/15" />
              <div className="h-12 w-3/4 bg-[#FAFAF9]/15" />
            </div>
            <div className="h-5 w-full max-w-sm bg-[#FAFAF9]/10" />
            <div className="flex gap-4 pt-3">
              <div className="h-12 w-36 bg-[#FAFAF9]/20" />
              <div className="h-12 w-44 border border-[#FAFAF9]/25 bg-transparent" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Hero showcase"
      className="relative overflow-hidden bg-[#111110] text-[#FAFAF9]"
    >
      {/* Full-bleed campaign photograph across entire viewport width */}
      <SafeImage
        src={settings.heroImage}
        alt={settings.heroImageAlt}
        loading="eager"
        fetchPriority="high"
        maxWidth={1440}
        sizes="100vw"
        containerClassName="absolute inset-0 bg-[#111110]"
        className="h-full w-full object-cover object-center sm:object-[66%_center] lg:object-center"
      />

      {/* Measured contrast scrims for guaranteed WCAG AA legibility across mobile & desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C0C0B]/92 via-[#0C0C0B]/78 to-[#0C0C0B]/50 sm:via-[#0C0C0B]/64 sm:to-[#0C0C0B]/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0C0B]/75 via-transparent to-[#0C0C0B]/20"
      />

      {/* Foreground editorial copy aligned to container */}
      <div className="relative z-10 mx-auto flex min-h-[480px] w-full max-w-6xl items-center px-4 py-14 sm:min-h-[560px] sm:px-6 sm:py-20 lg:min-h-[min(640px,calc(100svh-4rem))] lg:px-8">
        <div className="max-w-xl">
          {settings.tagline && (
            <p className="mb-5 text-xs font-medium tracking-[0.18em] text-[#D8D3C8] uppercase">
              {settings.tagline}
            </p>
          )}
          <h1 className="font-display text-balance text-[clamp(2.6rem,5.2vw,4.5rem)] leading-[1.04] font-medium tracking-[-0.015em] text-[#FAFAF9]">
            {settings.heroHeadline}
          </h1>
          {settings.heroSupportingText && (
            <p className="mt-6 max-w-lg text-base leading-relaxed text-[#E4E1DA] sm:text-lg">
              {settings.heroSupportingText}
            </p>
          )}

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onShopNow}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap bg-[#FAFAF9] px-7 text-sm font-semibold text-[#111110] transition-colors hover:bg-[#E7E4DC]"
            >
              <span>{settings.heroPrimaryCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onExploreCollection}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center whitespace-nowrap border border-[#FAFAF9]/55 bg-[#0C0C0B]/35 px-7 text-sm font-medium text-[#FAFAF9] transition-colors hover:border-[#FAFAF9] hover:bg-[#FAFAF9]/15"
            >
              {settings.heroSecondaryCta}
            </button>
          </div>

          <ul className="mt-10 flex flex-col gap-1.5 text-xs text-[#D5D0C6] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
            <li>Cash on Delivery available</li>
            <li aria-hidden="true" className="hidden sm:inline">·</li>
            <li>Delivery across Nepal only</li>
            <li aria-hidden="true" className="hidden sm:inline">·</li>
            <li>Order confirmation before dispatch</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
