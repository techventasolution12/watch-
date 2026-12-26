import { type WatchProduct, type WatchSpecification, type WatchVariant } from '../config/storeConfig';
import { mergeStoreSettings, type StoreSettings } from './storeSettingsValidation';

export const STORE_SETTINGS_CACHE_KEY = 'lwz_public_settings_v1';
export const PUBLIC_PRODUCTS_CACHE_KEY = 'lwz_public_products_v1';

const SAFE_URL_REGEX = /^(https:\/\/.+|\/src\/assets\/images\/.+)/;
const SAFE_OPTIONAL_URL_REGEX = /^($|https:\/\/.+|\/src\/assets\/images\/.+)/;
const MAX_CACHED_PRODUCTS = 50;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) {
    return storage;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isSafeMediaUrl(value: unknown, allowEmpty: boolean): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return allowEmpty ? SAFE_OPTIONAL_URL_REGEX.test(trimmed) : SAFE_URL_REGEX.test(trimmed);
}

function sanitizeCachedVariant(raw: unknown): WatchVariant | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' ? item.id.trim() : '';
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  const priceNpr = Number(item.priceNpr);
  if (!id || !name || !Number.isFinite(priceNpr) || priceNpr < 0) {
    return null;
  }
  return {
    id,
    name,
    strapType: typeof item.strapType === 'string' ? item.strapType : '',
    dialColor: typeof item.dialColor === 'string' ? item.dialColor : '',
    caseFinish: typeof item.caseFinish === 'string' ? item.caseFinish : '',
    swatchHex: typeof item.swatchHex === 'string' ? item.swatchHex : '#1F1F1D',
    priceNpr: Math.round(priceNpr),
    inStock: item.inStock === true,
    imageIndex: Number.isInteger(item.imageIndex) && Number(item.imageIndex) >= 0 ? Number(item.imageIndex) : 0,
  };
}

function sanitizeCachedSpec(raw: unknown): WatchSpecification | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const item = raw as Record<string, unknown>;
  const label = typeof item.label === 'string' ? item.label.trim() : '';
  const value = typeof item.value === 'string' ? item.value.trim() : '';
  if (!label) {
    return null;
  }
  return { label, value };
}

function sanitizeCachedProduct(raw: unknown): WatchProduct | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const data = raw as Record<string, unknown>;
  const id = typeof data.id === 'string' ? data.id.trim() : '';
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const priceNpr = Number(data.priceNpr);

  if (!id || !name || data.active !== true || !Number.isFinite(priceNpr) || priceNpr < 0) {
    return null;
  }

  const images = Array.isArray(data.images)
    ? data.images
        .filter((img): img is Record<string, unknown> => Boolean(img && typeof img === 'object'))
        .filter((img) => isSafeMediaUrl(img.src, false))
        .map((img) => ({
          src: (img.src as string).trim(),
          alt: typeof img.alt === 'string' ? img.alt : name,
          caption: typeof img.caption === 'string' ? img.caption : '',
        }))
    : [];

  const variants = Array.isArray(data.variants)
    ? data.variants.map(sanitizeCachedVariant).filter((v): v is WatchVariant => v !== null)
    : [];

  if (variants.length === 0) {
    return null;
  }

  const specifications = Array.isArray(data.specifications)
    ? data.specifications.map(sanitizeCachedSpec).filter((s): s is WatchSpecification => s !== null)
    : [];

  const videoUrl = isSafeMediaUrl(data.videoUrl, true) ? (data.videoUrl as string).trim() : '';

  return {
    id,
    sku: typeof data.sku === 'string' ? data.sku : '',
    name,
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    shortDescription: typeof data.shortDescription === 'string' ? data.shortDescription : '',
    fullDescription: typeof data.fullDescription === 'string' ? data.fullDescription : '',
    priceNpr: Math.round(priceNpr),
    isSampleListing: data.isSampleListing === true,
    inStock: data.inStock === true,
    active: true,
    isFeatured: data.isFeatured === true,
    videoUrl,
    updatedAtMs: typeof data.updatedAtMs === 'number' && Number.isFinite(data.updatedAtMs) ? data.updatedAtMs : 0,
    badgeText: typeof data.badgeText === 'string' ? data.badgeText : '',
    images,
    variants,
    specifications,
    warrantyNote: typeof data.warrantyNote === 'string' ? data.warrantyNote : '',
    deliveryNote: typeof data.deliveryNote === 'string' ? data.deliveryNote : '',
  };
}

/**
 * Loads the last verified public /settings/store snapshot from localStorage so
 * repeat page loads render the live hero photo and store details immediately on Frame 0.
 */
export function loadCachedStoreSettings(storage?: StorageLike): StoreSettings | null {
  const store = getBrowserStorage(storage);
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(STORE_SETTINGS_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return mergeStoreSettings(parsed as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function saveCachedStoreSettings(settings: StoreSettings, storage?: StorageLike): void {
  const store = getBrowserStorage(storage);
  if (!store) {
    return;
  }
  try {
    store.setItem(STORE_SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

/**
 * Loads the last verified public active catalog snapshot from localStorage so
 * repeat page loads render real watches immediately without flashing starter placeholders.
 */
export function loadCachedPublicProducts(storage?: StorageLike): WatchProduct[] | null {
  const store = getBrowserStorage(storage);
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(PUBLIC_PRODUCTS_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return null;
    }
    const cleaned = parsed
      .slice(0, MAX_CACHED_PRODUCTS)
      .map(sanitizeCachedProduct)
      .filter((p): p is WatchProduct => p !== null);

    // If the cached JSON array had entries but none were valid, treat cache as invalid.
    if (parsed.length > 0 && cleaned.length === 0) {
      return null;
    }
    return cleaned;
  } catch {
    return null;
  }
}

export function saveCachedPublicProducts(products: WatchProduct[], storage?: StorageLike): void {
  const store = getBrowserStorage(storage);
  if (!store) {
    return;
  }
  try {
    const activeOnly = products.filter((p) => p.active === true).slice(0, MAX_CACHED_PRODUCTS);
    store.setItem(PUBLIC_PRODUCTS_CACHE_KEY, JSON.stringify(activeOnly));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
