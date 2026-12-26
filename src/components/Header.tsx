import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { storeConfig } from '../config/storeConfig';

interface HeaderProps {
  storeName?: string;
  isLoading?: boolean;
  cartCount: number;
  activeView: 'home' | 'product';
  onNavigateHome: (sectionId?: string) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS = [
  { label: 'Collection', sectionId: 'collection' },
  { label: 'Why Us', sectionId: 'why-us' },
  { label: 'Reviews', sectionId: 'reviews' },
  { label: 'FAQ', sectionId: 'faq' },
];

export function Header({
  storeName = storeConfig.storeName,
  isLoading = false,
  cartCount,
  activeView,
  onNavigateHome,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigateHome(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E2DC]/80 bg-[#FAFAF9]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        {isLoading ? (
          <div
            aria-label="Loading store name"
            className="h-6 w-40 shrink-0 animate-pulse bg-[#E4E2DC]"
          />
        ) : (
          <button
            type="button"
            onClick={() => handleLinkClick()}
            className="font-display shrink-0 cursor-pointer whitespace-nowrap text-2xl font-medium tracking-tight text-[#111110] transition-opacity hover:opacity-75"
            aria-label={`${storeName} home`}
          >
            {storeName}
          </button>
        )}

        {/* Zone 2: Concise single-line desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleLinkClick(item.sectionId)}
              className={`shrink-0 cursor-pointer whitespace-nowrap text-sm font-medium transition-colors ${
                activeView === 'home'
                  ? 'text-[#4C4A46] hover:text-[#111110]'
                  : 'text-[#5C5A55] hover:text-[#111110]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary shopping bag action (+ mobile menu trigger) */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border border-[#111110] bg-[#111110] px-4 text-xs font-medium tracking-wide text-[#FAFAF9] transition-colors hover:bg-[#2A2A27]"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] transition-colors hover:bg-[#F2F1EE] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E4E2DC] bg-[#FAFAF9] px-4 py-4 md:hidden"
        >
          <div className="flex flex-col">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.sectionId}
                type="button"
                onClick={() => handleLinkClick(item.sectionId)}
                className="flex min-h-[44px] w-full cursor-pointer items-center border-b border-[#E4E2DC]/60 text-left text-sm font-medium text-[#111110] last:border-b-0"
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
