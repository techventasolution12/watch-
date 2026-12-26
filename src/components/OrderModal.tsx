import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { NEPAL_DISTRICTS, storeConfig, type WatchProduct } from '../config/storeConfig';
import {
  buildWhatsAppOrderUrl,
  calculateOrderTotals,
  formatNpr,
  generateOrderReference,
  getDeliveryFeeNpr,
  isKathmanduValley,
  submitCodOrder,
  validateOrderInput,
  type CodOrderPayload,
  type OrderSubmissionResult,
  type OrderValidationErrors,
} from '../utils/order';
import { trackConfirmedPurchase } from '../utils/metaPixel';
import { submitFirestoreOrder } from '../utils/orderService';
import { type StoreSettings } from '../utils/storeSettingsValidation';

export interface OrderInitialSelection {
  productId: string;
  variantId: string;
  quantity: number;
}

interface OrderModalProps {
  open: boolean;
  watches: WatchProduct[];
  settings?: StoreSettings;
  initialSelection: OrderInitialSelection;
  onClose: () => void;
  onOrderConfirmed: (result: OrderSubmissionResult, payload: CodOrderPayload) => void;
}

export function OrderModal({
  open,
  watches,
  settings,
  initialSelection,
  onClose,
  onOrderConfirmed,
}: OrderModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [cityDistrict, setCityDistrict] = useState('Kathmandu');
  const [productId, setProductId] = useState(initialSelection.productId);
  const [variantId, setVariantId] = useState(initialSelection.variantId);
  const [quantity, setQuantity] = useState(initialSelection.quantity);
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState<OrderValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<OrderSubmissionResult | null>(null);
  const [lastPayload, setLastPayload] = useState<CodOrderPayload | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setProductId(initialSelection.productId || watches[0]?.id || '');
      const selectedWatch =
        watches.find((w) => w.id === initialSelection.productId) || watches[0];
      setVariantId(initialSelection.variantId || selectedWatch?.variants[0]?.id || '');
      setQuantity(Math.max(1, Math.min(10, initialSelection.quantity || 1)));
      setErrors({});
      setResult(null);
      setLastPayload(null);
      setCopied(false);
    }
  }, [open, initialSelection, watches]);

  if (!open) {
    return null;
  }

  const selectedProduct = watches.find((w) => w.id === productId) || watches[0];
  const selectedVariant =
    selectedProduct?.variants.find((v) => v.id === variantId) || selectedProduct?.variants[0];

  const activeStoreName = settings?.storeName || storeConfig.storeName;
  const activeWhatsApp = settings?.whatsappNumber ?? storeConfig.contact.whatsappNumber;
  const deliveryFeeNpr = getDeliveryFeeNpr(
    cityDistrict,
    settings
      ? {
          insideValleyFeeNpr: settings.insideValleyFeeNpr,
          outsideValleyFeeNpr: settings.outsideValleyFeeNpr,
        }
      : undefined,
  );
  const totals = calculateOrderTotals(
    selectedVariant?.priceNpr ?? selectedProduct?.priceNpr ?? 0,
    quantity,
    deliveryFeeNpr,
  );

  const handleProductChange = (nextId: string) => {
    setProductId(nextId);
    const nextProduct = watches.find((w) => w.id === nextId);
    if (nextProduct?.variants[0]) {
      setVariantId(nextProduct.variants[0].id);
    }
  };

  const buildSummaryText = (payload: CodOrderPayload) =>
    [
      `Order Ref: ${payload.orderReference}`,
      `Store: ${activeStoreName}`,
      `Product: ${payload.productSummary}`,
      `Subtotal: ${formatNpr(payload.unitPriceNpr * payload.quantity)}`,
      `Delivery (${isKathmanduValley(payload.cityDistrict) ? 'Valley' : 'Outside Valley'}): ${formatNpr(payload.deliveryFeeNpr)}`,
      `Order Total: ${formatNpr(payload.orderTotalNpr)}`,
      `Payment: Cash on Delivery (Nepal Only)`,
      `Name: ${payload.customerName}`,
      `Phone: ${payload.phone}`,
      `City/District: ${payload.cityDistrict}`,
      `Address: ${payload.address}`,
      payload.notes ? `Note: ${payload.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopySummary = async () => {
    if (!lastPayload) {
      return;
    }
    try {
      await navigator.clipboard.writeText(buildSummaryText(lastPayload));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard unavailability.
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProduct || !selectedVariant) {
      return;
    }

    const validation = validateOrderInput({
      customerName,
      phone,
      address,
      cityDistrict,
      productId: selectedProduct.id,
      variantId: selectedVariant.id,
      quantity,
      notes,
    });

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    setResult(null);

    const orderReference = generateOrderReference();
    const payload: CodOrderPayload = {
      orderReference,
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      cityDistrict: cityDistrict.trim(),
      productSummary: `${selectedProduct.name} — ${selectedVariant.name} (x${totals.quantity})`,
      productId: selectedProduct.id,
      variantName: selectedVariant.name,
      quantity: totals.quantity,
      unitPriceNpr: totals.unitPriceNpr,
      deliveryFeeNpr: totals.deliveryFeeNpr,
      orderTotalNpr: totals.orderTotalNpr,
      paymentMethod: 'Cash on Delivery (Nepal Only)',
      notes: notes.trim(),
      submittedAt: new Date().toISOString(),
      sourcePage: typeof window !== 'undefined' ? window.location.href : '',
    };

    setLastPayload(payload);
    const submission = storeConfig.orderBackend.customEndpoint
      ? await submitCodOrder(payload)
      : await submitFirestoreOrder(payload);
    setIsSubmitting(false);
    setResult(submission);

    if (submission.success) {
      // Strictly fire Purchase ONLY after verified successful submission.
      trackConfirmedPurchase(
        submission.orderReference,
        [
          {
            id: selectedProduct.id,
            name: selectedProduct.name,
            variantName: selectedVariant.name,
            valueNpr: totals.unitPriceNpr,
            quantity: totals.quantity,
          },
        ],
        totals.orderTotalNpr,
        true,
      );
      onOrderConfirmed(submission, payload);
    }
  };

  const liveWhatsAppPayload: Partial<CodOrderPayload> = lastPayload ?? {
    productSummary:
      selectedProduct && selectedVariant
        ? `${selectedProduct.name} — ${selectedVariant.name} (x${totals.quantity})`
        : selectedProduct?.name,
    productId: selectedProduct?.id,
    variantName: selectedVariant?.name,
    quantity: totals.quantity,
    unitPriceNpr: totals.unitPriceNpr,
    deliveryFeeNpr: totals.deliveryFeeNpr,
    orderTotalNpr: totals.orderTotalNpr,
    paymentMethod: 'Cash on Delivery (Nepal Only)',
    customerName: customerName.trim(),
    phone: phone.trim(),
    cityDistrict: cityDistrict.trim(),
    address: address.trim(),
    notes: notes.trim(),
  };

  const whatsappFallbackUrl = buildWhatsAppOrderUrl(
    activeWhatsApp,
    liveWhatsAppPayload,
    activeStoreName,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111110]/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
    >
      <div className="animate-modal-in relative flex max-h-[90vh] w-full max-w-2xl flex-col border border-[#E4E2DC] bg-[#FAFAF9] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[#E4E2DC] px-6 py-4">
          <div>
            <h2 id="order-modal-title" className="font-display text-2xl font-medium text-[#111110]">
              {result?.success ? 'Order Confirmed' : 'Cash on Delivery Order'}
            </h2>
            <p className="text-xs text-[#5C5A55]">Nepal delivery only · No online payment required</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order form"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* CONFIRMED STATE (shown ONLY after real submission succeeded) */}
        {result?.success && lastPayload ? (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8">
            <div className="flex items-start gap-3 border border-[#D3D1C9] bg-[#FFFFFF] p-5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#111110]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#111110]">
                  Order Reference:{' '}
                  <span className="font-mono tabular-nums">{result.orderReference}</span>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#4C4A46]">{result.message}</p>
              </div>
            </div>

            <dl className="mt-6 divide-y divide-[#E4E2DC] border-y border-[#E4E2DC] text-sm">
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#5C5A55]">Customer</dt>
                <dd className="text-right font-medium text-[#111110]">{lastPayload.customerName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#5C5A55]">Phone</dt>
                <dd className="text-right font-medium text-[#111110] tabular-nums">
                  {lastPayload.phone}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#5C5A55]">Delivery Location</dt>
                <dd className="text-right font-medium text-[#111110]">
                  {lastPayload.address}, {lastPayload.cityDistrict}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#5C5A55]">Item</dt>
                <dd className="text-right font-medium text-[#111110]">{lastPayload.productSummary}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#5C5A55]">Total Payable on Delivery</dt>
                <dd className="text-right text-base font-semibold text-[#111110] tabular-nums">
                  {formatNpr(lastPayload.orderTotalNpr)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {whatsappFallbackUrl ? (
                <a
                  href={whatsappFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 bg-[#111110] px-5 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm Faster on WhatsApp</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 bg-[#111110] px-5 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Order Reference Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Order Summary</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] flex-1 cursor-pointer border border-[#111110] px-5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
              >
                Return to Store
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-6 sm:p-8">
            {/* Honest Failure Alert if submission failed or backend unavailable */}
            {result && !result.success && lastPayload && (
              <div
                role="alert"
                className="mb-6 border border-[#7F2929] bg-[#FDF4F4] p-4 text-sm text-[#4B1717]"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#7F2929]" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-semibold">Order was not confirmed automatically</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5F2222]">{result.message}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {whatsappFallbackUrl ? (
                        <a
                          href={whatsappFallbackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1.5 bg-[#111110] px-4 text-xs font-semibold text-[#FAFAF9]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send Order via WhatsApp</span>
                        </a>
                      ) : (
                        <span className="inline-flex min-h-[38px] items-center border border-[#C9A3A3] bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#4B1717]">
                          WhatsApp: {activeWhatsApp}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#4B1717] bg-[#FFFFFF] px-4 text-xs font-medium text-[#4B1717]"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Order Details</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Customer Name */}
              <div>
                <label
                  htmlFor="order-customer-name"
                  className="block text-xs font-semibold text-[#111110]"
                >
                  Full Name *
                </label>
                <input
                  id="order-customer-name"
                  name="customerName"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Sita Sharma"
                  aria-invalid={Boolean(errors.customerName)}
                  className={`mt-1.5 min-h-[44px] w-full border bg-[#FFFFFF] px-3.5 text-sm text-[#111110] ${
                    errors.customerName ? 'border-[#7F2929]' : 'border-[#D6D3CB]'
                  }`}
                />
                {errors.customerName && (
                  <p role="alert" className="mt-1 text-xs text-[#7F2929]">
                    {errors.customerName}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="order-phone" className="block text-xs font-semibold text-[#111110]">
                  Phone Number (Nepal) *
                </label>
                <input
                  id="order-phone"
                  name="phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 98XXXXXXXX"
                  aria-invalid={Boolean(errors.phone)}
                  className={`mt-1.5 min-h-[44px] w-full border bg-[#FFFFFF] px-3.5 text-sm text-[#111110] tabular-nums ${
                    errors.phone ? 'border-[#7F2929]' : 'border-[#D6D3CB]'
                  }`}
                />
                {errors.phone && (
                  <p role="alert" className="mt-1 text-xs text-[#7F2929]">
                    {errors.phone}
                  </p>
                )}
              </div>

              {/* City / District (Nepal only) */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="order-city-district"
                  className="block text-xs font-semibold text-[#111110]"
                >
                  City / District (Nepal Only) *
                </label>
                <select
                  id="order-city-district"
                  name="cityDistrict"
                  required
                  value={cityDistrict}
                  onChange={(e) => setCityDistrict(e.target.value)}
                  aria-invalid={Boolean(errors.cityDistrict)}
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-3.5 text-sm text-[#111110]"
                >
                  {NEPAL_DISTRICTS.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
                {errors.cityDistrict && (
                  <p role="alert" className="mt-1 text-xs text-[#7F2929]">
                    {errors.cityDistrict}
                  </p>
                )}
              </div>

              {/* Full Delivery Address */}
              <div className="sm:col-span-2">
                <label htmlFor="order-address" className="block text-xs font-semibold text-[#111110]">
                  Full Delivery Address *
                </label>
                <textarea
                  id="order-address"
                  name="address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Tole / Street, Ward Number, and nearest landmark"
                  aria-invalid={Boolean(errors.address)}
                  className={`mt-1.5 w-full border bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111110] ${
                    errors.address ? 'border-[#7F2929]' : 'border-[#D6D3CB]'
                  }`}
                />
                {errors.address && (
                  <p role="alert" className="mt-1 text-xs text-[#7F2929]">
                    {errors.address}
                  </p>
                )}
              </div>

              {/* Product Selection */}
              <div className="sm:col-span-2">
                <label htmlFor="order-product" className="block text-xs font-semibold text-[#111110]">
                  Product *
                </label>
                <select
                  id="order-product"
                  name="productId"
                  value={productId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-3.5 pr-8 text-sm text-[#111110]"
                >
                  {watches.map((watch) => (
                    <option key={watch.id} value={watch.id}>
                      {watch.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Variant Selection */}
              <div className="sm:col-span-2">
                <label htmlFor="order-variant" className="block text-xs font-semibold text-[#111110]">
                  Color / Strap Variation
                </label>
                <select
                  id="order-variant"
                  name="variantId"
                  value={variantId}
                  onChange={(e) => setVariantId(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-3 pr-7 text-[13px] text-[#111110] sm:px-3.5 sm:pr-8 sm:text-sm"
                >
                  {(selectedProduct?.variants || []).map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.name} ({formatNpr(variant.priceNpr)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity */}
              <div>
                <label
                  htmlFor="order-quantity"
                  className="block text-xs font-semibold text-[#111110]"
                >
                  Quantity *
                </label>
                <div className="mt-1.5 inline-flex items-center border border-[#D6D3CB] bg-[#FFFFFF]">
                  <button
                    type="button"
                    aria-label="Decrease order quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="inline-flex h-[42px] w-11 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <input
                    id="order-quantity"
                    name="quantity"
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
                    className="h-[42px] w-14 border-x border-[#E4E2DC] text-center text-sm font-semibold tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase order quantity"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    className="inline-flex h-[42px] w-11 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Optional note */}
              <div>
                <label htmlFor="order-notes" className="block text-xs font-semibold text-[#111110]">
                  Delivery Note (Optional)
                </label>
                <input
                  id="order-notes"
                  name="notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred call time, etc."
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-3.5 text-sm text-[#111110]"
                />
              </div>
            </div>

            {/* Order Total Breakdown */}
            <div className="mt-6 border border-[#E4E2DC] bg-[#FFFFFF] p-5 text-sm">
              <div className="flex justify-between py-1">
                <span className="text-[#5C5A55]">
                  Item Subtotal ({totals.quantity} × {formatNpr(totals.unitPriceNpr)})
                </span>
                <span className="font-medium text-[#111110] tabular-nums">
                  {formatNpr(totals.subtotalNpr)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#5C5A55]">
                  Delivery ({isKathmanduValley(cityDistrict) ? 'Kathmandu Valley' : 'Outside Valley'}
                  , editable)
                </span>
                <span className="font-medium text-[#111110] tabular-nums">
                  {formatNpr(totals.deliveryFeeNpr)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-[#E4E2DC] pt-3">
                <span className="font-semibold text-[#111110]">Order Total (Pay on Delivery)</span>
                <span className="text-lg font-semibold text-[#111110] tabular-nums">
                  {formatNpr(totals.orderTotalNpr)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 bg-[#111110] px-6 text-sm font-semibold text-[#FAFAF9] transition-colors hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Submitting Order…</span>
                  </>
                ) : (
                  <span>Confirm Order</span>
                )}
              </button>

              {whatsappFallbackUrl && (
                <a
                  href={whatsappFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 border border-[#111110] px-5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>WhatsApp Help</span>
                </a>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
