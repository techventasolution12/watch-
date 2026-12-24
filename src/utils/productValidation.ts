import type { WatchProduct, WatchSpecification, WatchVariant } from '../config/storeConfig';
import type { CartItem } from './cart';

/**
 * Validation constants mirrored verbatim from firebase-blueprint.json & firestore.rules.
 */
export const PRODUCT_CONSTRAINTS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  VIDEO_URL_REGEX: /^$|^https:\/\/.+/,
  IMAGE_URL_REGEX: /^(https:\/\/.+|\/src\/assets\/images\/.+)/,
  MAX_ID_LENGTH: 80,
  MAX_SKU_LENGTH: 64,
  MAX_NAME_LENGTH: 120,
  MAX_SUBTITLE_LENGTH: 120,
  MAX_SHORT_DESC_LENGTH: 400,
  MAX_FULL_DESC_LENGTH: 3000,
  MAX_BADGE_LENGTH: 40,
  MAX_VIDEO_URL_LENGTH: 600,
  MAX_IMAGE_URL_LENGTH: 1000,
  MAX_IMAGE_META_LENGTH: 300,
  MAX_NOTE_LENGTH: 600,
  MAX_VARIANT_ID_LENGTH: 80,
  MAX_VARIANT_NAME_LENGTH: 100,
  MAX_SPEC_LABEL_LENGTH: 80,
  MAX_SPEC_VALUE_LENGTH: 240,
  MAX_IMAGES: 10,
  MAX_VARIANTS: 10,
  MAX_SPECS: 20,
  MIN_PRICE_NPR: 0,
  MAX_PRICE_NPR: 50000000,
} as const;

export interface ProductDraft {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  shortDescription: string;
  fullDescription: string;
  priceNpr: number;
  active: boolean;
  inStock: boolean;
  isFeatured: boolean;
  isSampleListing: boolean;
  badgeText: string;
  videoUrl: string;
  images: { src: string; alt: string; caption: string }[];
  variants: WatchVariant[];
  specifications: WatchSpecification[];
  warrantyNote: string;
  deliveryNote: string;
}

export interface ProductValidationResult {
  valid: boolean;
  errors: string[];
  normalized?: ProductDraft;
}

export function slugifyProductId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, PRODUCT_CONSTRAINTS.MAX_ID_LENGTH);
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > PRODUCT_CONSTRAINTS.MAX_IMAGE_URL_LENGTH) {
    return false;
  }
  return PRODUCT_CONSTRAINTS.IMAGE_URL_REGEX.test(trimmed);
}

export function isSafeVideoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') {
    return true;
  }
  if (trimmed.length > PRODUCT_CONSTRAINTS.MAX_VIDEO_URL_LENGTH) {
    return false;
  }
  return PRODUCT_CONSTRAINTS.VIDEO_URL_REGEX.test(trimmed);
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function sanitizeHex(hex: string): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return '#1F1F1D';
}

export function createEmptyProductDraft(): ProductDraft {
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return {
    id: `WATCH-${randomSuffix}`,
    sku: `SKU-${randomSuffix}`,
    name: '',
    subtitle: 'Curated Timepiece',
    shortDescription: '',
    fullDescription: '',
    priceNpr: 4500,
    active: true,
    inStock: true,
    isFeatured: false,
    isSampleListing: false,
    badgeText: '',
    videoUrl: '',
    images: [],
    variants: [
      {
        id: 'var-default',
        name: 'Standard Edition',
        strapType: '',
        dialColor: '',
        caseFinish: '',
        swatchHex: '#1F1F1D',
        priceNpr: 4500,
        inStock: true,
        imageIndex: 0,
      },
    ],
    specifications: [
      { label: 'Movement', value: '' },
      { label: 'Case Diameter', value: '' },
      { label: 'Water Resistance', value: '' },
    ],
    warrantyNote: '',
    deliveryNote:
      'Cash on Delivery available for confirmed orders within Nepal. Delivery charges and dispatch timelines are shared during order confirmation.',
  };
}

export function productToDraft(product: WatchProduct): ProductDraft {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    subtitle: product.subtitle,
    shortDescription: product.shortDescription,
    fullDescription: product.fullDescription,
    priceNpr: Math.round(product.priceNpr),
    active: product.active !== false,
    inStock: product.inStock,
    isFeatured: Boolean(product.isFeatured),
    isSampleListing: Boolean(product.isSampleListing),
    badgeText: product.badgeText || '',
    videoUrl: product.videoUrl || '',
    images: product.images.map((img) => ({
      src: img.src,
      alt: img.alt,
      caption: img.caption,
    })),
    variants: product.variants.map((v) => ({ ...v })),
    specifications: product.specifications.map((s) => ({ ...s })),
    warrantyNote: product.warrantyNote,
    deliveryNote: product.deliveryNote,
  };
}

export function validateProductDraft(draft: ProductDraft): ProductValidationResult {
  const errors: string[] = [];

  const id = draft.id.trim();
  if (!id || id.length > PRODUCT_CONSTRAINTS.MAX_ID_LENGTH || !PRODUCT_CONSTRAINTS.ID_REGEX.test(id)) {
    errors.push(
      'Product ID is required and may only contain letters, numbers, hyphens, and underscores (max 80 characters).',
    );
  }

  const sku = clampString(draft.sku, PRODUCT_CONSTRAINTS.MAX_SKU_LENGTH);
  if (!sku) {
    errors.push('SKU is required.');
  }

  const name = clampString(draft.name, PRODUCT_CONSTRAINTS.MAX_NAME_LENGTH);
  if (!name) {
    errors.push('Product name is required.');
  }

  const basePrice = Math.round(Number(draft.priceNpr));
  if (
    !Number.isFinite(basePrice) ||
    basePrice < PRODUCT_CONSTRAINTS.MIN_PRICE_NPR ||
    basePrice > PRODUCT_CONSTRAINTS.MAX_PRICE_NPR
  ) {
    errors.push('Base selling price must be a whole NPR amount between 0 and 50,000,000.');
  }

  const videoUrl = draft.videoUrl.trim();
  if (!isSafeVideoUrl(videoUrl)) {
    errors.push('Product video URL must start with https:// (max 600 characters) or be left empty.');
  }

  if (draft.images.length > PRODUCT_CONSTRAINTS.MAX_IMAGES) {
    errors.push(`A product may have at most ${PRODUCT_CONSTRAINTS.MAX_IMAGES} images.`);
  }

  const normalizedImages = draft.images.map((img) => ({
    src: img.src.trim(),
    alt: clampString(img.alt || name || 'Watch photograph', PRODUCT_CONSTRAINTS.MAX_IMAGE_META_LENGTH),
    caption: clampString(img.caption || '', PRODUCT_CONSTRAINTS.MAX_IMAGE_META_LENGTH),
  }));

  normalizedImages.forEach((img, index) => {
    if (!isSafeImageUrl(img.src)) {
      errors.push(`Image ${index + 1} must be a valid https:// URL or bundled store image path.`);
    }
  });

  if (draft.variants.length < 1 || draft.variants.length > PRODUCT_CONSTRAINTS.MAX_VARIANTS) {
    errors.push(`Provide between 1 and ${PRODUCT_CONSTRAINTS.MAX_VARIANTS} product variations.`);
  }

  const maxImgIdx = Math.max(0, normalizedImages.length - 1);
  const normalizedVariants: WatchVariant[] = draft.variants.map((variant, idx) => {
    const vId = slugifyProductId(variant.id || `var-${idx + 1}`).slice(
      0,
      PRODUCT_CONSTRAINTS.MAX_VARIANT_ID_LENGTH,
    );
    const vName = clampString(variant.name, PRODUCT_CONSTRAINTS.MAX_VARIANT_NAME_LENGTH);
    const vPrice = Math.round(Number(variant.priceNpr));
    if (!vId) {
      errors.push(`Variation ${idx + 1} needs a valid ID.`);
    }
    if (!vName) {
      errors.push(`Variation ${idx + 1} needs a display name.`);
    }
    if (
      !Number.isFinite(vPrice) ||
      vPrice < PRODUCT_CONSTRAINTS.MIN_PRICE_NPR ||
      vPrice > PRODUCT_CONSTRAINTS.MAX_PRICE_NPR
    ) {
      errors.push(`Variation ${idx + 1} price must be a whole NPR amount between 0 and 50,000,000.`);
    }
    const rawIdx = Math.round(Number(variant.imageIndex));
    const boundedIdx = Number.isFinite(rawIdx) ? Math.max(0, Math.min(9, Math.min(rawIdx, maxImgIdx))) : 0;

    return {
      id: vId || `var-${idx + 1}`,
      name: vName,
      strapType: clampString(variant.strapType || '', 80),
      dialColor: clampString(variant.dialColor || '', 80),
      caseFinish: clampString(variant.caseFinish || '', 80),
      swatchHex: sanitizeHex(variant.swatchHex || '#1F1F1D'),
      priceNpr: Number.isFinite(vPrice) ? vPrice : 0,
      inStock: Boolean(variant.inStock),
      imageIndex: boundedIdx,
    };
  });

  const normalizedSpecs: WatchSpecification[] = draft.specifications
    .filter((spec) => spec.label.trim() !== '' || spec.value.trim() !== '')
    .slice(0, PRODUCT_CONSTRAINTS.MAX_SPECS)
    .map((spec) => ({
      label: clampString(spec.label, PRODUCT_CONSTRAINTS.MAX_SPEC_LABEL_LENGTH),
      value: clampString(spec.value, PRODUCT_CONSTRAINTS.MAX_SPEC_VALUE_LENGTH),
    }));

  if (draft.specifications.filter((s) => s.label.trim() || s.value.trim()).length > PRODUCT_CONSTRAINTS.MAX_SPECS) {
    errors.push(`At most ${PRODUCT_CONSTRAINTS.MAX_SPECS} specification rows are allowed.`);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      id,
      sku,
      name,
      subtitle: clampString(draft.subtitle, PRODUCT_CONSTRAINTS.MAX_SUBTITLE_LENGTH),
      shortDescription: clampString(draft.shortDescription, PRODUCT_CONSTRAINTS.MAX_SHORT_DESC_LENGTH),
      fullDescription: clampString(draft.fullDescription, PRODUCT_CONSTRAINTS.MAX_FULL_DESC_LENGTH),
      priceNpr: basePrice,
      active: Boolean(draft.active),
      inStock: Boolean(draft.inStock),
      isFeatured: Boolean(draft.isFeatured),
      isSampleListing: Boolean(draft.isSampleListing),
      badgeText: clampString(draft.badgeText, PRODUCT_CONSTRAINTS.MAX_BADGE_LENGTH),
      videoUrl,
      images: normalizedImages,
      variants: normalizedVariants,
      specifications: normalizedSpecs,
      warrantyNote: clampString(draft.warrantyNote, PRODUCT_CONSTRAINTS.MAX_NOTE_LENGTH),
      deliveryNote: clampString(draft.deliveryNote, PRODUCT_CONSTRAINTS.MAX_NOTE_LENGTH),
    },
  };
}

export interface CartSyncResult {
  items: CartItem[];
  changed: boolean;
}

/**
 * Synchronizes shopping bag items against the latest catalog records so price, title,
 * variant name, and image changes made in the Admin Dashboard reflect immediately in the cart.
 */
export function syncCartWithProducts(cart: CartItem[], products: WatchProduct[]): CartSyncResult {
  if (cart.length === 0 || products.length === 0) {
    return { items: cart, changed: false };
  }

  let changed = false;
  const updated = cart.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) {
      return item;
    }
    const variant =
      product.variants.find((v) => v.id === item.variantId) || product.variants[0];
    if (!variant) {
      return item;
    }
    const image = product.images[variant.imageIndex] || product.images[0];
    const nextPrice = variant.priceNpr;
    const nextImageSrc = image?.src || '';
    const nextImageAlt = image?.alt || product.name;

    if (
      item.productName !== product.name ||
      item.variantName !== variant.name ||
      item.unitPriceNpr !== nextPrice ||
      item.imageSrc !== nextImageSrc ||
      item.imageAlt !== nextImageAlt
    ) {
      changed = true;
      return {
        ...item,
        productName: product.name,
        variantName: variant.name,
        unitPriceNpr: nextPrice,
        imageSrc: nextImageSrc,
        imageAlt: nextImageAlt,
      };
    }
    return item;
  });

  return { items: updated, changed };
}
