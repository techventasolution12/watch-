import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Film, Loader2, Minus, Play, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { storeConfig, type WatchProduct, type WatchVariant } from '../config/storeConfig';
import { formatNpr } from '../utils/order';
import { isSafeVideoUrl } from '../utils/productValidation';
import { getCloudinaryVideoPosterUrl, optimizeCloudinaryVideoUrl } from '../utils/mediaOptimize';
import { type StoreSettings } from '../utils/storeSettingsValidation';
import { SafeImage } from './SafeImage';

interface ProductDetailsViewProps {
  product: WatchProduct;
  settings?: StoreSettings;
  onBack: () => void;
  onAddToCart: (product: WatchProduct, variant: WatchVariant, quantity: number) => void;
  onBuyNow: (product: WatchProduct, variant: WatchVariant, quantity: number) => void;
}

export function ProductDetailsView({
  product,
  settings,
  onBack,
  onAddToCart,
  onBuyNow,
}: ProductDetailsViewProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>(product.variants[0]?.id || '');
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [videoActivated, setVideoActivated] = useState<boolean>(false);
  const [videoBuffering, setVideoBuffering] = useState<boolean>(false);
  const [useRawVideoFallback, setUseRawVideoFallback] = useState<boolean>(false);
  const [videoMaxWidth, setVideoMaxWidth] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 480 : 720,
  );

  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) || product.variants[0];
  const isAvailable = product.inStock && Boolean(selectedVariant?.inStock);
  const hasVideo = Boolean(product.videoUrl && isSafeVideoUrl(product.videoUrl));
  const optimizedVideoUrl =
    hasVideo && product.videoUrl ? optimizeCloudinaryVideoUrl(product.videoUrl, videoMaxWidth) : '';
  const activeVideoUrl = useRawVideoFallback && product.videoUrl ? product.videoUrl : optimizedVideoUrl;
  const videoPosterUrl =
    hasVideo && product.videoUrl ? getCloudinaryVideoPosterUrl(product.videoUrl, videoMaxWidth) : undefined;

  useEffect(() => {
    const updateWidth = () => {
      setVideoMaxWidth(window.innerWidth < 640 ? 480 : 720);
    };
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    setSelectedVariantId(product.variants[0]?.id || '');
    setActiveImageIndex(0);
    setQuantity(1);
    setVideoActivated(false);
    setVideoBuffering(false);
    setUseRawVideoFallback(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Only reset selection when navigating to a different watch ID so live price refreshes stay seamless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const handleVariantSelect = (variant: WatchVariant) => {
    setSelectedVariantId(variant.id);
    if (variant.imageIndex >= 0 && variant.imageIndex < product.images.length) {
      setActiveImageIndex(variant.imageIndex);
    }
  };

  const handleAdd = () => {
    if (!selectedVariant) {
      return;
    }
    onAddToCart(product, selectedVariant, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const activeImage = product.images[activeImageIndex] || product.images[0];

  return (
    <div className="bg-[#FAFAF9] pb-24 lg:pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium tracking-wide text-[#5C5A55] transition-colors hover:text-[#111110]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Collection</span>
        </button>

        <div className="mt-8 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left sticky gallery */}
          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <SafeImage
              src={activeImage?.src || ''}
              alt={activeImage?.alt || product.name}
              loading="eager"
              fetchPriority="high"
              maxWidth={1080}
              sizes="(max-width: 1024px) 100vw, 58vw"
              fitMode="smart"
              aspectHint={0.9}
              containerClassName="relative aspect-[4/5] max-h-[75svh] w-full overflow-hidden border border-[#E4E2DC] bg-[#F4F3EF] sm:aspect-square"
              className="h-full w-full object-cover"
            />
            {activeImage?.caption && (
              <p className="mt-3 text-xs text-[#5C5A55]">{activeImage.caption}</p>
            )}

            <div
              role="group"
              aria-label="Product gallery thumbnails"
              className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3"
            >
              {product.images.map((image, idx) => {
                const isActive = idx === activeImageIndex;
                return (
                  <button
                    key={image.src}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-label={`View gallery image ${idx + 1}: ${image.caption}`}
                    aria-pressed={isActive}
                    className={`cursor-pointer overflow-hidden border transition-colors ${
                      isActive ? 'border-[#111110]' : 'border-[#E4E2DC] hover:border-[#857863]'
                    }`}
                  >
                    <SafeImage
                      src={image.src}
                      alt={image.alt}
                      maxWidth={280}
                      sizes="140px"
                      fitMode="smart"
                      aspectHint={1}
                      containerClassName="relative aspect-square w-full overflow-hidden bg-[#F4F3EF]"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            {hasVideo && (
              <div className="mt-6 border border-[#E4E2DC] bg-[#FFFFFF] p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-[#111110]">
                  <span className="flex items-center gap-2">
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Product Video</span>
                  </span>
                  {!videoActivated && (
                    <span className="text-[11px] font-normal text-[#5C5A55]">Tap to play</span>
                  )}
                </div>
                {videoActivated ? (
                  <div className="relative aspect-video max-h-[70svh] w-full overflow-hidden bg-[#111110]">
                    <video
                      key={activeVideoUrl}
                      src={activeVideoUrl}
                      poster={videoPosterUrl}
                      controls
                      autoPlay
                      playsInline
                      preload="auto"
                      onLoadStart={() => setVideoBuffering(true)}
                      onWaiting={() => setVideoBuffering(true)}
                      onCanPlay={() => setVideoBuffering(false)}
                      onPlaying={() => setVideoBuffering(false)}
                      onError={() => {
                        if (!useRawVideoFallback && product.videoUrl && activeVideoUrl !== product.videoUrl) {
                          setUseRawVideoFallback(true);
                          setVideoBuffering(true);
                        } else {
                          setVideoBuffering(false);
                        }
                      }}
                      className="h-full w-full object-contain"
                    />
                    {videoBuffering && (
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111110]/55 text-[#FAFAF9]">
                        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                        <span className="text-xs font-medium tracking-wide">Loading video…</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoBuffering(true);
                      setVideoActivated(true);
                    }}
                    aria-label={`Play product video for ${product.name}`}
                    className="group relative flex aspect-video max-h-[70svh] w-full cursor-pointer items-center justify-center overflow-hidden bg-[#111110]"
                  >
                    {videoPosterUrl && (
                      <img
                        src={videoPosterUrl}
                        alt={`${product.name} video preview`}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-contain opacity-85 transition-opacity duration-200 group-hover:opacity-100"
                      />
                    )}
                    <span className="relative z-10 inline-flex h-14 w-14 items-center justify-center border border-[#FAFAF9]/80 bg-[#111110]/70 text-[#FAFAF9] transition-transform duration-200 group-hover:scale-105">
                      <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right contiguous purchase module */}
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
              <span>{product.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>SKU: {product.sku}</span>
            </div>

            <h1 className="font-display mt-3 text-3xl font-medium tracking-tight text-[#111110] sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-4 flex items-baseline gap-3">
              <p className="text-2xl font-semibold text-[#111110] tabular-nums">
                {formatNpr(selectedVariant?.priceNpr ?? product.priceNpr)}
              </p>
              <span className="text-xs text-[#5C5A55]">NPR · Cash on Delivery</span>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#4C4A46] sm:text-[15px]">
              {product.fullDescription}
            </p>

            {/* Variants */}
            <div className="mt-8 border-t border-[#E4E2DC] pt-6">
              <fieldset>
                <legend className="text-xs font-semibold tracking-wide text-[#111110]">
                  Select Variation
                </legend>
                <p className="mt-1 text-xs text-[#5C5A55]">{selectedVariant?.name}</p>
                <div className="mt-3 flex flex-col gap-2.5">
                  {product.variants.map((variant) => {
                    const active = variant.id === selectedVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleVariantSelect(variant)}
                        aria-pressed={active}
                        className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between border px-4 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#111110] bg-[#FFFFFF]'
                            : 'border-[#E4E2DC] bg-transparent hover:border-[#857863]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 border border-[#D4D0C7]"
                            style={{ backgroundColor: variant.swatchHex }}
                          />
                          <span className="text-xs font-medium text-[#111110] sm:text-sm">
                            {variant.name}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-[#111110] tabular-nums">
                          {formatNpr(variant.priceNpr)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            {/* Quantity selector */}
            <div className="mt-6 flex items-center justify-between border-t border-[#E4E2DC] pt-6">
              <label htmlFor="pdp-quantity" className="text-xs font-semibold text-[#111110]">
                Quantity
              </label>
              <div className="inline-flex items-center border border-[#D6D3CB] bg-[#FFFFFF]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  id="pdp-quantity"
                  type="number"
                  min={1}
                  max={10}
                  value={quantity}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(parsed)) {
                      setQuantity(Math.max(1, Math.min(10, parsed)));
                    }
                  }}
                  className="h-10 w-12 border-x border-[#E4E2DC] text-center text-sm font-semibold text-[#111110] tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Primary purchase buttons */}
            <div className="mt-6 flex flex-col gap-3">
              {!isAvailable && (
                <p className="border border-[#8E3535]/25 bg-[#FDF4F4] px-4 py-2.5 text-xs font-medium text-[#6F2222]">
                  {product.inStock
                    ? 'The selected variation is currently out of stock. Choose another option above.'
                    : 'This timepiece is currently out of stock. Check back soon or contact us on WhatsApp.'}
                </p>
              )}
              <button
                type="button"
                disabled={!isAvailable}
                onClick={() => selectedVariant && onBuyNow(product, selectedVariant, quantity)}
                className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center bg-[#111110] px-6 text-sm font-semibold text-[#FAFAF9] transition-colors hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAvailable ? 'Buy Now — Cash on Delivery' : 'Out of Stock'}
              </button>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleAdd}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 border border-[#111110] bg-transparent px-6 text-sm font-medium text-[#111110] transition-colors hover:bg-[#F2F1EE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
            </div>

            {/* Delivery & warranty honest notes */}
            <div className="mt-8 space-y-4 border-t border-[#E4E2DC] pt-6 text-xs leading-relaxed text-[#4C4A46]">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#111110]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#111110]">Delivery & Cash on Delivery</p>
                  <p className="mt-1">{product.deliveryNote}</p>
                  <p className="mt-1 text-[#5C5A55]">
                    Delivery rates:{' '}
                    {formatNpr(settings?.insideValleyFeeNpr ?? storeConfig.delivery.insideValleyFeeNpr)}{' '}
                    (Kathmandu Valley) ·{' '}
                    {formatNpr(settings?.outsideValleyFeeNpr ?? storeConfig.delivery.outsideValleyFeeNpr)}{' '}
                    (Outside Valley).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#111110]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-[#111110]">Warranty Information</p>
                  <p className="mt-1">{product.warrantyNote}</p>
                </div>
              </div>
            </div>

            {/* Specifications table */}
            <div className="mt-10 border-t border-[#E4E2DC] pt-8">
              <h2 className="font-display text-2xl font-medium text-[#111110]">Specifications</h2>
              <dl className="mt-4 divide-y divide-[#E4E2DC] border-y border-[#E4E2DC] text-xs sm:text-sm">
                {product.specifications.map((spec) => (
                  <div
                    key={spec.label}
                    className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-12 sm:gap-4"
                  >
                    <dt className="font-medium text-[#5C5A55] sm:col-span-5">{spec.label}</dt>
                    <dd className="text-[#111110] sm:col-span-7">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Slim mobile sticky purchase bar (<= 56px tall so header + bar stays < 15% of 844px viewport) */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-between gap-3 border-t border-[#E4E2DC] bg-[#FAFAF9]/95 px-4 backdrop-blur-md lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-[11px] text-[#5C5A55]">{product.name}</p>
          <p className="text-sm font-semibold text-[#111110] tabular-nums">
            {formatNpr((selectedVariant?.priceNpr ?? product.priceNpr) * quantity)}
          </p>
        </div>
        <button
          type="button"
          disabled={!isAvailable}
          onClick={() => selectedVariant && onBuyNow(product, selectedVariant, quantity)}
          className="min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap bg-[#111110] px-5 text-xs font-semibold text-[#FAFAF9] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAvailable ? 'Buy Now' : 'Out of Stock'}
        </button>
      </div>
    </div>
  );
}
