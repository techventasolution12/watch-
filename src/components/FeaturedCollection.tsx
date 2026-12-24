import { ArrowRight } from 'lucide-react';
import { type WatchProduct } from '../config/storeConfig';
import { formatNpr } from '../utils/order';
import { SafeImage } from './SafeImage';

interface FeaturedCollectionProps {
  watches: WatchProduct[];
  onViewDetails: (product: WatchProduct) => void;
  onBuyNow: (product: WatchProduct) => void;
}

export function FeaturedCollection({
  watches,
  onViewDetails,
  onBuyNow,
}: FeaturedCollectionProps) {
  const isSingleShowcase = watches.length === 1;
  const hasSampleListing = watches.some((watch) => watch.isSampleListing);

  return (
    <section
      id="collection"
      aria-labelledby="featured-heading"
      className="border-b border-[#E4E2DC] bg-[#FAFAF9] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-4 border-b border-[#E4E2DC] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              Featured Collection
            </p>
            <h2
              id="featured-heading"
              className="font-display mt-2 text-3xl font-medium tracking-tight text-[#111110] sm:text-4xl"
            >
              {isSingleShowcase ? 'Signature Timepiece' : 'Curated Collection'}
            </h2>
          </div>
          <p className="max-w-sm text-sm text-[#5C5A55]">
            {hasSampleListing
              ? 'Editable sample listing ready to be replaced from the Admin Portal with your verified watch details, pricing, and photographs.'
              : 'All watches shown below are available for Cash on Delivery across Nepal.'}
          </p>
        </div>

        {watches.length === 0 ? (
          <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-12 text-center">
            <p className="font-display text-2xl font-medium text-[#111110]">
              New timepieces arriving soon
            </p>
            <p className="mt-2 text-sm text-[#5C5A55]">
              Our collection is currently being updated. Please check back shortly or message us on
              WhatsApp.
            </p>
          </div>
        ) : isSingleShowcase ? (
          watches.map((watch) => (
            <article
              key={watch.id}
              className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12"
            >
              <div className="lg:col-span-7">
                <button
                  type="button"
                  onClick={() => onViewDetails(watch)}
                  aria-label={`View full details for ${watch.name}`}
                  className="group block w-full cursor-pointer text-left"
                >
                  <SafeImage
                    src={watch.images[0]?.src || ''}
                    alt={watch.images[0]?.alt || watch.name}
                    loading="eager"
                    fetchPriority="high"
                    maxWidth={960}
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    containerClassName="relative aspect-[4/3] w-full overflow-hidden border border-[#E4E2DC] bg-[#F2F1EE]"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                  />
                </button>
              </div>

              <div className="flex flex-col justify-center lg:col-span-5">
                <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
                  <span>{watch.subtitle}</span>
                  {watch.badgeText && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{watch.badgeText}</span>
                    </>
                  )}
                </div>

                <h3 className="font-display mt-3 text-3xl font-medium text-[#111110] sm:text-4xl">
                  {watch.name}
                </h3>

                <p className="mt-4 text-2xl font-semibold tracking-tight text-[#111110] tabular-nums">
                  {formatNpr(watch.priceNpr)}
                </p>
                <p className="mt-1 text-xs text-[#5C5A55]">
                  {watch.isSampleListing ? 'Editable sample price · ' : ''}
                  {watch.inStock ? 'Cash on Delivery within Nepal' : 'Currently Out of Stock'}
                </p>

                <p className="mt-6 text-sm leading-relaxed text-[#4C4A46] sm:text-[15px]">
                  {watch.shortDescription}
                </p>

                <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[#E4E2DC] py-5 text-xs">
                  <div>
                    <dt className="text-[#5C5A55]">Variations</dt>
                    <dd className="mt-1 font-medium text-[#111110]">
                      {watch.variants.length} strap options
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C5A55]">Availability</dt>
                    <dd
                      className={`mt-1 font-medium ${
                        watch.inStock ? 'text-[#111110]' : 'text-[#6F2222]'
                      }`}
                    >
                      {watch.inStock ? 'In Stock (COD)' : 'Out of Stock'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    disabled={!watch.inStock}
                    onClick={() => onBuyNow(watch)}
                    className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap bg-[#111110] px-6 text-sm font-semibold text-[#FAFAF9] transition-colors hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>{watch.inStock ? 'Buy Now' : 'Out of Stock'}</span>
                    {watch.inStock && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewDetails(watch)}
                    className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center whitespace-nowrap border border-[#111110] bg-transparent px-6 text-sm font-medium text-[#111110] transition-colors hover:bg-[#F2F1EE]"
                  >
                    Product Details
                  </button>
                </div>
              </div>
            </article>
          ))
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {watches.map((watch) => (
              <article
                key={watch.id}
                className="flex flex-col border border-[#E4E2DC] bg-[#FFFFFF] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onViewDetails(watch)}
                  className="block w-full cursor-pointer text-left"
                >
                  <SafeImage
                    src={watch.images[0]?.src || ''}
                    alt={watch.images[0]?.alt || watch.name}
                    maxWidth={640}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    containerClassName="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F1EE]"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-xs text-[#5C5A55]">{watch.subtitle}</p>
                  <h3 className="mt-1 text-lg font-semibold text-[#111110]">{watch.name}</h3>
                  <p className="mt-2 text-base font-semibold text-[#111110] tabular-nums">
                    {formatNpr(watch.priceNpr)}
                  </p>
                  {!watch.inStock && (
                    <p className="mt-1 text-xs font-medium text-[#6F2222]">Out of Stock</p>
                  )}
                  <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-[#4C4A46]">
                    {watch.shortDescription}
                  </p>
                  <div className="mt-6 flex gap-3">
                    <button
                      type="button"
                      disabled={!watch.inStock}
                      onClick={() => onBuyNow(watch)}
                      className="min-h-[42px] flex-1 cursor-pointer whitespace-nowrap bg-[#111110] px-4 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {watch.inStock ? 'Buy Now' : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewDetails(watch)}
                      className="min-h-[42px] flex-1 cursor-pointer whitespace-nowrap border border-[#111110] px-4 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
