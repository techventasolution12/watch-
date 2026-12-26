export type MetaPixelEventName =
  | 'PageView'
  | 'ViewContent'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'Purchase';

export interface PixelEventPayload {
  event: MetaPixelEventName;
  eventId: string;
  parameters: Record<string, unknown>;
}

export interface PixelProductData {
  id: string;
  name: string;
  valueNpr: number;
  variantName?: string;
  quantity?: number;
}

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
    __metaPixelHeadLoaded?: string;
  }
}

const PURCHASE_DEDUP_STORAGE_KEY = 'meta_pixel_fired_purchases_v1';
const firedPurchasesMemory = new Set<string>();
let activePixelId = '';
let pixelInitialized = false;
let observer: ((event: PixelEventPayload) => void) | null = null;

export function isValidMetaPixelId(pixelId: string): boolean {
  return /^\d{8,20}$/.test(pixelId.trim());
}

export function isMetaPixelHeadLoaded(pixelId: string): boolean {
  const cleaned = pixelId.trim();
  if (!cleaned || typeof window === 'undefined') {
    return false;
  }
  return window.__metaPixelHeadLoaded === cleaned && typeof window.fbq === 'function';
}

export function setPixelObserver(fn: ((event: PixelEventPayload) => void) | null): void {
  observer = fn;
}

export function resetPixelPurchaseCacheForTests(): void {
  firedPurchasesMemory.clear();
  activePixelId = '';
  pixelInitialized = false;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(PURCHASE_DEDUP_STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
}

function generateEventId(prefix: string, uniqueKey?: string): string {
  if (uniqueKey) {
    return `${prefix}_${uniqueKey}`;
  }
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

function loadPersistedPurchaseRefs(): Set<string> {
  if (typeof window === 'undefined') {
    return new Set();
  }
  try {
    const raw = window.sessionStorage.getItem(PURCHASE_DEDUP_STORAGE_KEY);
    if (!raw) {
      return new Set();
    }
    const list = JSON.parse(raw);
    return Array.isArray(list) ? new Set(list.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function persistPurchaseRef(orderReference: string): void {
  firedPurchasesMemory.add(orderReference);
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const existing = loadPersistedPurchaseRefs();
    existing.add(orderReference);
    window.sessionStorage.setItem(PURCHASE_DEDUP_STORAGE_KEY, JSON.stringify(Array.from(existing)));
  } catch {
    // Ignore storage quota errors.
  }
}

export function hasPurchaseFired(orderReference: string): boolean {
  if (!orderReference) {
    return false;
  }
  if (firedPurchasesMemory.has(orderReference)) {
    return true;
  }
  const persisted = loadPersistedPurchaseRefs();
  return persisted.has(orderReference);
}

/**
 * Loads the Meta Pixel browser script ONLY when a real numeric Pixel ID is supplied.
 * Never loads fbevents.js for placeholder/empty IDs so dev consoles remain clean.
 */
export function initMetaPixel(pixelId: string): boolean {
  const cleaned = pixelId.trim();
  if (!isValidMetaPixelId(cleaned)) {
    return false;
  }
  if (pixelInitialized && activePixelId === cleaned) {
    return true;
  }

  activePixelId = cleaned;
  pixelInitialized = true;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return true;
  }

  // index.html <head> already initialized this pixel and fired the initial PageView.
  if (isMetaPixelHeadLoaded(cleaned)) {
    return true;
  }

  if (!window.fbq) {
    const fbqFn: Window['fbq'] = function (...args: unknown[]) {
      if (fbqFn?.callMethod) {
        fbqFn.callMethod(...args);
      } else {
        fbqFn?.queue?.push(args);
      }
    };
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    window.fbq = fbqFn;
    window._fbq = fbqFn;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }

  window.fbq?.('init', cleaned);
  return true;
}

function dispatchPixelEvent(
  event: MetaPixelEventName,
  parameters: Record<string, unknown>,
  uniqueKey?: string,
): PixelEventPayload {
  const eventId = generateEventId(event.toLowerCase(), uniqueKey);
  const payload: PixelEventPayload = { event, eventId, parameters };

  if (typeof window !== 'undefined' && pixelInitialized && typeof window.fbq === 'function') {
    // Passing { eventID } prepares this storefront for future Meta Conversions API deduplication.
    window.fbq('track', event, parameters, { eventID: eventId });
  }

  observer?.(payload);
  return payload;
}

export function trackPageView(): PixelEventPayload {
  return dispatchPixelEvent('PageView', {});
}

export function trackViewContent(product: PixelProductData): PixelEventPayload {
  return dispatchPixelEvent('ViewContent', {
    content_ids: [product.id],
    content_name: product.name,
    content_type: 'product',
    currency: 'NPR',
    value: product.valueNpr,
    ...(product.variantName ? { content_category: product.variantName } : {}),
  });
}

export function trackAddToCart(product: PixelProductData): PixelEventPayload {
  const qty = Math.max(1, product.quantity ?? 1);
  return dispatchPixelEvent('AddToCart', {
    content_ids: [product.id],
    content_name: product.name,
    content_type: 'product',
    currency: 'NPR',
    value: product.valueNpr * qty,
    num_items: qty,
  });
}

export function trackInitiateCheckout(items: PixelProductData[], totalValueNpr: number): PixelEventPayload {
  const numItems = items.reduce((sum, item) => sum + Math.max(1, item.quantity ?? 1), 0);
  return dispatchPixelEvent('InitiateCheckout', {
    content_ids: items.map((item) => item.id),
    content_type: 'product',
    currency: 'NPR',
    value: totalValueNpr,
    num_items: numItems,
  });
}

/**
 * Fires Purchase ONLY after confirmed backend submission (success === true)
 * and strictly deduplicates by orderReference across memory and sessionStorage.
 */
export function trackConfirmedPurchase(
  orderReference: string,
  items: PixelProductData[],
  orderTotalNpr: number,
  submissionConfirmed: boolean,
): PixelEventPayload | null {
  if (!submissionConfirmed || !orderReference.trim()) {
    return null;
  }
  if (hasPurchaseFired(orderReference)) {
    return null;
  }
  persistPurchaseRef(orderReference);

  const numItems = items.reduce((sum, item) => sum + Math.max(1, item.quantity ?? 1), 0);
  return dispatchPixelEvent(
    'Purchase',
    {
      content_ids: items.map((item) => item.id),
      content_type: 'product',
      currency: 'NPR',
      value: orderTotalNpr,
      num_items: numItems,
      order_id: orderReference,
    },
    orderReference,
  );
}
