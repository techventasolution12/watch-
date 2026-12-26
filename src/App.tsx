import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { FeaturedCollection } from './components/FeaturedCollection';
import { TrustAndInfoSections } from './components/TrustAndInfoSections';
import { CartDrawer } from './components/CartDrawer';
import { OrderModal, type OrderInitialSelection } from './components/OrderModal';
import { PolicyModal } from './components/PolicyModal';
import { Footer } from './components/Footer';

const ProductDetailsView = lazy(() =>
  import('./components/ProductDetailsView').then((m) => ({ default: m.ProductDetailsView })),
);
const AdminLogin = lazy(() =>
  import('./components/AdminLogin').then((m) => ({ default: m.AdminLogin })),
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);
import {
  storeConfig,
  type PolicyKey,
  type WatchProduct,
  type WatchVariant,
} from './config/storeConfig';
import { auth, checkIsAuthorizedAdmin } from './lib/firebase';
import {
  addCartItem,
  getCartCount,
  getCartSubtotal,
  loadCartFromStorage,
  removeCartItem,
  saveCartToStorage,
  updateCartQuantity,
  type CartItem,
} from './utils/cart';
import {
  initMetaPixel,
  isMetaPixelHeadLoaded,
  trackAddToCart,
  trackInitiateCheckout,
  trackPageView,
  trackViewContent,
} from './utils/metaPixel';
import { type CodOrderPayload, type OrderSubmissionResult } from './utils/order';
import { subscribePublicProducts } from './utils/productService';
import { syncCartWithProducts } from './utils/productValidation';
import {
  loadCachedPublicProducts,
  loadCachedStoreSettings,
  saveCachedPublicProducts,
  saveCachedStoreSettings,
} from './utils/storeCache';
import { subscribeStoreSettings } from './utils/storeSettingsService';
import { getDefaultStoreSettings, type StoreSettings } from './utils/storeSettingsValidation';

type ActiveView = 'home' | 'product' | 'admin';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.location.pathname === '/admin' || window.location.hash === '#/admin';
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    isAdminLocation() ? 'admin' : 'home',
  );
  const [initialProductsCache] = useState<WatchProduct[] | null>(() => loadCachedPublicProducts());
  const [initialSettingsCache] = useState<StoreSettings | null>(() => loadCachedStoreSettings());
  const [liveProducts, setLiveProducts] = useState<WatchProduct[]>(
    () => initialProductsCache ?? [],
  );
  const [productsReady, setProductsReady] = useState<boolean>(
    () => initialProductsCache !== null,
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    () => initialSettingsCache ?? getDefaultStoreSettings(),
  );
  const [settingsReady, setSettingsReady] = useState<boolean>(
    () => initialSettingsCache !== null,
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => initialProductsCache?.[0]?.id || storeConfig.featuredWatches[0].id,
  );
  const [cart, setCart] = useState<CartItem[]>(() => loadCartFromStorage());
  const [cartOpen, setCartOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderSelection, setOrderSelection] = useState<OrderInitialSelection>({
    productId: storeConfig.featuredWatches[0].id,
    variantId: storeConfig.featuredWatches[0].variants[0].id,
    quantity: 1,
  });
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [checkoutFromCart, setCheckoutFromCart] = useState(false);

  // Firebase Auth readiness gate
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  const verifyUserAdmin = useCallback(async (user: User | null) => {
    setCheckingAdmin(true);
    try {
      const ok = await checkIsAuthorizedAdmin(user);
      setIsAuthorizedAdmin(ok);
    } finally {
      setCheckingAdmin(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      void verifyUserAdmin(user);
    });
    return unsubscribe;
  }, [verifyUserAdmin]);

  // Public real-time Firestore watch catalog subscription (strictly active == true).
  useEffect(() => {
    const unsubscribe = subscribePublicProducts(
      (products) => {
        setLiveProducts(products);
        setProductsReady(true);
        saveCachedPublicProducts(products);
      },
      (err) => {
        console.warn('Unable to load live catalog; using starter preview:', err);
        setProductsReady(true);
      },
    );
    return unsubscribe;
  }, []);

  // Public real-time Firestore store settings subscription (/settings/store).
  useEffect(() => {
    const unsubscribe = subscribeStoreSettings(
      (nextSettings) => {
        setStoreSettings(nextSettings);
        setSettingsReady(true);
        saveCachedStoreSettings(nextSettings);
      },
      (err) => {
        console.warn('Unable to load live store settings; using defaults:', err);
        setSettingsReady(true);
      },
    );
    return unsubscribe;
  }, []);

  // Keep the browser tab title aligned with the admin-edited store name once loaded.
  useEffect(() => {
    if (!settingsReady) {
      return;
    }
    document.title = `${storeSettings.storeName} — Curated Timepieces | Nepal Cash on Delivery`;
  }, [settingsReady, storeSettings.storeName]);

  // Never flash the starter sample watch while Firestore is still loading on an uncached first visit.
  const catalogWatches = useMemo(() => {
    if (!productsReady) {
      return [];
    }
    return liveProducts.length > 0 ? liveProducts : storeConfig.featuredWatches;
  }, [liveProducts, productsReady]);

  // Keep shopping bag synchronized with the latest prices, titles, and photos from Firestore.
  useEffect(() => {
    setCart((prev) => {
      const synced = syncCartWithProducts(prev, catalogWatches);
      return synced.changed ? synced.items : prev;
    });
  }, [catalogWatches]);

  const selectedProduct = useMemo(
    () =>
      catalogWatches.find((p) => p.id === selectedProductId) ||
      catalogWatches[0] ||
      storeConfig.featuredWatches[0],
    [catalogWatches, selectedProductId],
  );

  // Sync browser URL changes (/admin or #/admin) for back/forward navigation.
  useEffect(() => {
    const handleLocationChange = () => {
      setActiveView((prev) => {
        if (isAdminLocation()) {
          return 'admin';
        }
        return prev === 'admin' ? 'home' : prev;
      });
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Initialize Meta Pixel only when a valid numeric ID is provided, and avoid duplicate initial PageView.
  useEffect(() => {
    const pixelId = storeConfig.tracking.metaPixelId;
    const alreadyLoadedInHead = isMetaPixelHeadLoaded(pixelId);
    initMetaPixel(pixelId);
    if (!alreadyLoadedInHead) {
      trackPageView();
    }
  }, []);

  // Persist shopping bag changes in localStorage cleanly.
  useEffect(() => {
    saveCartToStorage(cart);
  }, [cart]);

  const scrollToSection = (sectionId?: string) => {
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleNavigateHome = (sectionId?: string) => {
    if (isAdminLocation()) {
      window.history.pushState(null, '', '/');
    }
    setActiveView('home');
    scrollToSection(sectionId);
  };

  const handleOpenAdmin = () => {
    if (!isAdminLocation()) {
      window.history.pushState(null, '', '#/admin');
    }
    setActiveView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRefreshAuth = async () => {
    if (!auth.currentUser) {
      return;
    }
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setAuthUser(auth.currentUser);
    await verifyUserAdmin(auth.currentUser);
  };

  const handleViewProductDetails = (product: WatchProduct) => {
    setSelectedProductId(product.id);
    setActiveView('product');
    trackViewContent({
      id: product.id,
      name: product.name,
      valueNpr: product.priceNpr,
    });
  };

  const handleAddToCart = (product: WatchProduct, variant: WatchVariant, quantity: number) => {
    if (!product.inStock || !variant.inStock) {
      return;
    }
    const image = product.images[variant.imageIndex] || product.images[0];
    setCart((prev) =>
      addCartItem(prev, {
        productId: product.id,
        productName: product.name,
        variantId: variant.id,
        variantName: variant.name,
        unitPriceNpr: variant.priceNpr,
        quantity,
        imageSrc: image?.src || '',
        imageAlt: image?.alt || product.name,
      }),
    );

    trackAddToCart({
      id: product.id,
      name: product.name,
      variantName: variant.name,
      valueNpr: variant.priceNpr,
      quantity,
    });
  };

  const handleOpenBuyNow = (product: WatchProduct, variant?: WatchVariant, quantity = 1) => {
    const chosenVariant = variant || product.variants[0];
    if (!chosenVariant || !product.inStock || !chosenVariant.inStock) {
      return;
    }
    setCheckoutFromCart(false);
    setOrderSelection({
      productId: product.id,
      variantId: chosenVariant.id,
      quantity,
    });
    setOrderModalOpen(true);

    trackInitiateCheckout(
      [
        {
          id: product.id,
          name: product.name,
          variantName: chosenVariant.name,
          valueNpr: chosenVariant.priceNpr,
          quantity,
        },
      ],
      chosenVariant.priceNpr * quantity,
    );
  };

  const handleProceedFromCart = () => {
    const first = cart[0];
    if (!first) {
      return;
    }
    setCartOpen(false);
    setCheckoutFromCart(true);
    setOrderSelection({
      productId: first.productId,
      variantId: first.variantId,
      quantity: first.quantity,
    });
    setOrderModalOpen(true);

    trackInitiateCheckout(
      cart.map((item) => ({
        id: item.productId,
        name: item.productName,
        variantName: item.variantName,
        valueNpr: item.unitPriceNpr,
        quantity: item.quantity,
      })),
      getCartSubtotal(cart),
    );
  };

  const handleOrderConfirmed = (_result: OrderSubmissionResult, payload: CodOrderPayload) => {
    if (checkoutFromCart) {
      setCart((prev) =>
        prev.filter(
          (item) => !(item.productId === payload.productId && item.variantName === payload.variantName),
        ),
      );
      setCheckoutFromCart(false);
    }
  };

  const totalBagCount = getCartCount(cart);
  const featuredPrimary = catalogWatches[0];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-[#111110]">
      <Header
        storeName={storeSettings.storeName}
        isLoading={!settingsReady}
        cartCount={totalBagCount}
        activeView={activeView === 'admin' ? 'home' : activeView}
        onNavigateHome={handleNavigateHome}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'admin' ? (
          <Suspense
            fallback={
              <div className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-[#5C5A55]">
                Loading Admin Portal…
              </div>
            }
          >
            {authReady && authUser && isAuthorizedAdmin ? (
              <AdminDashboard
                user={authUser}
                storeSettings={storeSettings}
                onBackToStore={() => handleNavigateHome()}
              />
            ) : (
              <AdminLogin
                storeName={storeSettings.storeName}
                user={authUser}
                authReady={authReady}
                isAuthorizedAdmin={isAuthorizedAdmin}
                checkingAdmin={checkingAdmin}
                onRefreshAuth={handleRefreshAuth}
                onBackToStore={() => handleNavigateHome()}
              />
            )}
          </Suspense>
        ) : activeView === 'home' ? (
          <>
            <HeroSection
              settings={storeSettings}
              isLoading={!settingsReady}
              onShopNow={() => {
                const targetWatch = catalogWatches[1] || featuredPrimary;
                if (targetWatch) {
                  handleViewProductDetails(targetWatch);
                }
              }}
              onExploreCollection={() => scrollToSection('collection')}
            />
            <FeaturedCollection
              watches={catalogWatches}
              isLoading={!productsReady}
              onViewDetails={handleViewProductDetails}
              onBuyNow={(product) => handleOpenBuyNow(product)}
            />
            <TrustAndInfoSections settings={storeSettings} />
          </>
        ) : (
          <Suspense
            fallback={
              <div className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-[#5C5A55]">
                Loading watch details…
              </div>
            }
          >
            <ProductDetailsView
              product={selectedProduct}
              settings={storeSettings}
              onBack={() => handleNavigateHome('collection')}
              onAddToCart={handleAddToCart}
              onBuyNow={(product, variant, quantity) => handleOpenBuyNow(product, variant, quantity)}
            />
          </Suspense>
        )}
      </main>

      <Footer
        settings={storeSettings}
        isLoading={!settingsReady}
        onOpenPolicy={(key) => setActivePolicy(key)}
        onNavigateHome={handleNavigateHome}
        onOpenAdmin={handleOpenAdmin}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={(productId, variantId, quantity) =>
          setCart((prev) => updateCartQuantity(prev, productId, variantId, quantity))
        }
        onRemoveItem={(productId, variantId) =>
          setCart((prev) => removeCartItem(prev, productId, variantId))
        }
        onProceedToCheckout={handleProceedFromCart}
      />

      <OrderModal
        open={orderModalOpen}
        watches={catalogWatches}
        settings={storeSettings}
        initialSelection={orderSelection}
        onClose={() => setOrderModalOpen(false)}
        onOrderConfirmed={handleOrderConfirmed}
      />

      <PolicyModal
        policy={activePolicy ? storeConfig.policies[activePolicy] : null}
        onClose={() => setActivePolicy(null)}
      />
    </div>
  );
}
