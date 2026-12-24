import { storeConfig, type CustomerReview, type FaqItem } from '../config/storeConfig';

/**
 * Validation constants mirrored verbatim from firebase-blueprint.json & firestore.rules.
 */
export const SETTINGS_CONSTRAINTS = {
  HTTPS_OR_EMPTY_REGEX: /^$|^https:\/\/.+/,
  HERO_IMAGE_REGEX: /^$|^https:\/\/.+|^\/src\/assets\/images\/.+/,
  DIGITS_ONLY_REGEX: /^[0-9]*$/,
  MAX_STORE_NAME_LENGTH: 80,
  MAX_TAGLINE_LENGTH: 80,
  MAX_HERO_HEADLINE_LENGTH: 120,
  MAX_HERO_SUPPORTING_LENGTH: 240,
  MAX_CTA_LENGTH: 40,
  MAX_HERO_IMAGE_LENGTH: 1000,
  MAX_HERO_ALT_LENGTH: 300,
  MAX_WHATSAPP_LENGTH: 20,
  MAX_DISPLAY_PHONE_LENGTH: 30,
  MAX_EMAIL_LENGTH: 120,
  MAX_SOCIAL_URL_LENGTH: 400,
  MAX_SERVICE_AREA_LENGTH: 60,
  MAX_DELIVERY_FEE_NPR: 100000,
  MAX_REVIEWS: 20,
  MAX_FAQS: 20,
  MAX_REVIEW_NAME_LENGTH: 80,
  MAX_REVIEW_CITY_LENGTH: 60,
  MAX_REVIEW_COMMENT_LENGTH: 600,
  MAX_REVIEW_DATE_LENGTH: 40,
  MAX_REVIEW_PRODUCT_LENGTH: 120,
  MAX_FAQ_QUESTION_LENGTH: 200,
  MAX_FAQ_ANSWER_LENGTH: 1000,
  MAX_ITEM_ID_LENGTH: 80,
} as const;

export interface StoreSettings {
  storeName: string;
  tagline: string;
  heroHeadline: string;
  heroSupportingText: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroImage: string;
  heroImageAlt: string;
  whatsappNumber: string;
  displayPhone: string;
  email: string;
  facebookUrl: string;
  instagramUrl: string;
  serviceArea: string;
  insideValleyFeeNpr: number;
  outsideValleyFeeNpr: number;
  reviews: (CustomerReview & { productName: string })[];
  faqs: FaqItem[];
}

export interface StoreSettingsValidationResult {
  valid: boolean;
  errors: string[];
  normalized?: StoreSettings;
}

export function getDefaultStoreSettings(): StoreSettings {
  const email = storeConfig.contact.email.includes('[') ? '' : storeConfig.contact.email;
  return {
    storeName: storeConfig.storeName,
    tagline: storeConfig.tagline,
    heroHeadline: storeConfig.hero.headline,
    heroSupportingText: storeConfig.hero.supportingText,
    heroPrimaryCta: storeConfig.hero.primaryCta,
    heroSecondaryCta: storeConfig.hero.secondaryCta,
    heroImage: storeConfig.hero.image,
    heroImageAlt: storeConfig.hero.imageAlt,
    whatsappNumber: storeConfig.contact.whatsappNumber.replace(/\D/g, ''),
    displayPhone: storeConfig.contact.displayPhone,
    email,
    facebookUrl: storeConfig.contact.facebookUrl.includes('[') ? '' : storeConfig.contact.facebookUrl,
    instagramUrl: storeConfig.contact.instagramUrl.includes('[') ? '' : storeConfig.contact.instagramUrl,
    serviceArea: storeConfig.contact.serviceArea,
    insideValleyFeeNpr: storeConfig.delivery.insideValleyFeeNpr,
    outsideValleyFeeNpr: storeConfig.delivery.outsideValleyFeeNpr,
    reviews: storeConfig.customerReviews.map((r) => ({
      ...r,
      productName: r.productName || '',
    })),
    faqs: storeConfig.faqs.map((f) => ({ ...f })),
  };
}

function clampString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function sanitizeItemId(raw: unknown, fallback: string): string {
  const cleaned =
    typeof raw === 'string'
      ? raw
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, SETTINGS_CONSTRAINTS.MAX_ITEM_ID_LENGTH)
      : '';
  return cleaned || fallback;
}

export function normalizeWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, SETTINGS_CONSTRAINTS.MAX_WHATSAPP_LENGTH);
}

/**
 * Safely overlays a Firestore /settings/store document onto static defaults so
 * missing or older fields never break the storefront.
 */
export function mergeStoreSettings(raw: Record<string, unknown> | null | undefined): StoreSettings {
  const defaults = getDefaultStoreSettings();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const rawReviews = Array.isArray(raw.reviews) ? raw.reviews : defaults.reviews;
  const reviews = rawReviews
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, SETTINGS_CONSTRAINTS.MAX_REVIEWS)
    .map((item, idx) => ({
      id: sanitizeItemId(item.id, `review-${idx + 1}`),
      customerName: clampString(item.customerName, SETTINGS_CONSTRAINTS.MAX_REVIEW_NAME_LENGTH),
      city: clampString(item.city, SETTINGS_CONSTRAINTS.MAX_REVIEW_CITY_LENGTH),
      rating: Math.max(1, Math.min(5, Math.round(Number(item.rating) || 5))),
      comment: clampString(item.comment, SETTINGS_CONSTRAINTS.MAX_REVIEW_COMMENT_LENGTH),
      verifiedDate: clampString(item.verifiedDate, SETTINGS_CONSTRAINTS.MAX_REVIEW_DATE_LENGTH),
      productName: clampString(item.productName, SETTINGS_CONSTRAINTS.MAX_REVIEW_PRODUCT_LENGTH),
    }))
    .filter((r) => r.customerName.length > 0 && r.comment.length > 0);

  const rawFaqs = Array.isArray(raw.faqs) ? raw.faqs : defaults.faqs;
  const faqs = rawFaqs
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, SETTINGS_CONSTRAINTS.MAX_FAQS)
    .map((item, idx) => ({
      id: sanitizeItemId(item.id, `faq-${idx + 1}`),
      question: clampString(item.question, SETTINGS_CONSTRAINTS.MAX_FAQ_QUESTION_LENGTH),
      answer: clampString(item.answer, SETTINGS_CONSTRAINTS.MAX_FAQ_ANSWER_LENGTH),
    }))
    .filter((f) => f.question.length > 0 && f.answer.length > 0);

  const heroImage =
    typeof raw.heroImage === 'string' &&
    raw.heroImage.length <= SETTINGS_CONSTRAINTS.MAX_HERO_IMAGE_LENGTH &&
    SETTINGS_CONSTRAINTS.HERO_IMAGE_REGEX.test(raw.heroImage.trim())
      ? raw.heroImage.trim()
      : defaults.heroImage;

  const facebookUrl =
    typeof raw.facebookUrl === 'string' &&
    SETTINGS_CONSTRAINTS.HTTPS_OR_EMPTY_REGEX.test(raw.facebookUrl.trim())
      ? raw.facebookUrl.trim().slice(0, SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH)
      : defaults.facebookUrl;

  const instagramUrl =
    typeof raw.instagramUrl === 'string' &&
    SETTINGS_CONSTRAINTS.HTTPS_OR_EMPTY_REGEX.test(raw.instagramUrl.trim())
      ? raw.instagramUrl.trim().slice(0, SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH)
      : defaults.instagramUrl;

  const insideFee = Number(raw.insideValleyFeeNpr);
  const outsideFee = Number(raw.outsideValleyFeeNpr);

  return {
    storeName: clampString(raw.storeName, SETTINGS_CONSTRAINTS.MAX_STORE_NAME_LENGTH) || defaults.storeName,
    tagline:
      typeof raw.tagline === 'string'
        ? clampString(raw.tagline, SETTINGS_CONSTRAINTS.MAX_TAGLINE_LENGTH)
        : defaults.tagline,
    heroHeadline:
      clampString(raw.heroHeadline, SETTINGS_CONSTRAINTS.MAX_HERO_HEADLINE_LENGTH) || defaults.heroHeadline,
    heroSupportingText:
      typeof raw.heroSupportingText === 'string'
        ? clampString(raw.heroSupportingText, SETTINGS_CONSTRAINTS.MAX_HERO_SUPPORTING_LENGTH)
        : defaults.heroSupportingText,
    heroPrimaryCta:
      clampString(raw.heroPrimaryCta, SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH) || defaults.heroPrimaryCta,
    heroSecondaryCta:
      clampString(raw.heroSecondaryCta, SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH) || defaults.heroSecondaryCta,
    heroImage: heroImage || defaults.heroImage,
    heroImageAlt:
      typeof raw.heroImageAlt === 'string'
        ? clampString(raw.heroImageAlt, SETTINGS_CONSTRAINTS.MAX_HERO_ALT_LENGTH)
        : defaults.heroImageAlt,
    whatsappNumber:
      typeof raw.whatsappNumber === 'string'
        ? normalizeWhatsAppDigits(raw.whatsappNumber)
        : defaults.whatsappNumber,
    displayPhone:
      typeof raw.displayPhone === 'string'
        ? clampString(raw.displayPhone, SETTINGS_CONSTRAINTS.MAX_DISPLAY_PHONE_LENGTH)
        : defaults.displayPhone,
    email:
      typeof raw.email === 'string'
        ? clampString(raw.email, SETTINGS_CONSTRAINTS.MAX_EMAIL_LENGTH)
        : defaults.email,
    facebookUrl,
    instagramUrl,
    serviceArea:
      typeof raw.serviceArea === 'string'
        ? clampString(raw.serviceArea, SETTINGS_CONSTRAINTS.MAX_SERVICE_AREA_LENGTH)
        : defaults.serviceArea,
    insideValleyFeeNpr:
      Number.isFinite(insideFee) && insideFee >= 0 && insideFee <= SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR
        ? Math.round(insideFee)
        : defaults.insideValleyFeeNpr,
    outsideValleyFeeNpr:
      Number.isFinite(outsideFee) && outsideFee >= 0 && outsideFee <= SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR
        ? Math.round(outsideFee)
        : defaults.outsideValleyFeeNpr,
    reviews,
    faqs,
  };
}

export function validateStoreSettings(draft: StoreSettings): StoreSettingsValidationResult {
  const errors: string[] = [];

  const storeName = clampString(draft.storeName, SETTINGS_CONSTRAINTS.MAX_STORE_NAME_LENGTH);
  if (!storeName) {
    errors.push('Store name is required.');
  }

  const heroHeadline = clampString(draft.heroHeadline, SETTINGS_CONSTRAINTS.MAX_HERO_HEADLINE_LENGTH);
  if (!heroHeadline) {
    errors.push('Hero headline is required.');
  }

  const heroPrimaryCta = clampString(draft.heroPrimaryCta, SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH);
  if (!heroPrimaryCta) {
    errors.push('Hero primary button label is required.');
  }

  const heroSecondaryCta = clampString(draft.heroSecondaryCta, SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH);
  if (!heroSecondaryCta) {
    errors.push('Hero secondary button label is required.');
  }

  const heroImage = draft.heroImage.trim();
  if (
    heroImage.length > SETTINGS_CONSTRAINTS.MAX_HERO_IMAGE_LENGTH ||
    !SETTINGS_CONSTRAINTS.HERO_IMAGE_REGEX.test(heroImage)
  ) {
    errors.push('Hero banner image must start with https:// (or use a built-in store image path).');
  }
  if (heroImage.includes('console.cloudinary.com')) {
    errors.push(
      'Hero image looks like a Cloudinary dashboard link. Click "Copy URL" in Cloudinary Media Library so it starts with https://res.cloudinary.com/...',
    );
  }

  const whatsappNumber = normalizeWhatsAppDigits(draft.whatsappNumber);
  if (whatsappNumber && (whatsappNumber.length < 10 || whatsappNumber.length > 15)) {
    errors.push('WhatsApp number should be 10–15 digits including country code (e.g. 9779717947443).');
  }

  const facebookUrl = draft.facebookUrl.trim();
  if (
    facebookUrl.length > SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH ||
    !SETTINGS_CONSTRAINTS.HTTPS_OR_EMPTY_REGEX.test(facebookUrl)
  ) {
    errors.push('Facebook URL must start with https:// or be left empty.');
  }

  const instagramUrl = draft.instagramUrl.trim();
  if (
    instagramUrl.length > SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH ||
    !SETTINGS_CONSTRAINTS.HTTPS_OR_EMPTY_REGEX.test(instagramUrl)
  ) {
    errors.push('Instagram URL must start with https:// or be left empty.');
  }

  const insideFee = Math.round(Number(draft.insideValleyFeeNpr));
  if (
    !Number.isFinite(insideFee) ||
    insideFee < 0 ||
    insideFee > SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR
  ) {
    errors.push('Kathmandu Valley delivery fee must be a whole NPR amount between 0 and 100,000.');
  }

  const outsideFee = Math.round(Number(draft.outsideValleyFeeNpr));
  if (
    !Number.isFinite(outsideFee) ||
    outsideFee < 0 ||
    outsideFee > SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR
  ) {
    errors.push('Outside Valley delivery fee must be a whole NPR amount between 0 and 100,000.');
  }

  if (draft.reviews.length > SETTINGS_CONSTRAINTS.MAX_REVIEWS) {
    errors.push(`Maximum ${SETTINGS_CONSTRAINTS.MAX_REVIEWS} customer reviews allowed.`);
  }

  const normalizedReviews = draft.reviews
    .filter((r) => r.customerName.trim() !== '' || r.comment.trim() !== '')
    .slice(0, SETTINGS_CONSTRAINTS.MAX_REVIEWS)
    .map((r, idx) => {
      const customerName = clampString(r.customerName, SETTINGS_CONSTRAINTS.MAX_REVIEW_NAME_LENGTH);
      const comment = clampString(r.comment, SETTINGS_CONSTRAINTS.MAX_REVIEW_COMMENT_LENGTH);
      const rating = Math.round(Number(r.rating));
      if (!customerName) {
        errors.push(`Review #${idx + 1} needs a customer name.`);
      }
      if (!comment) {
        errors.push(`Review #${idx + 1} needs feedback text.`);
      }
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        errors.push(`Review #${idx + 1} rating must be between 1 and 5.`);
      }
      return {
        id: sanitizeItemId(r.id, `review-${idx + 1}`),
        customerName,
        city: clampString(r.city, SETTINGS_CONSTRAINTS.MAX_REVIEW_CITY_LENGTH),
        rating: Math.max(1, Math.min(5, Number.isFinite(rating) ? rating : 5)),
        comment,
        verifiedDate: clampString(r.verifiedDate, SETTINGS_CONSTRAINTS.MAX_REVIEW_DATE_LENGTH),
        productName: clampString(r.productName || '', SETTINGS_CONSTRAINTS.MAX_REVIEW_PRODUCT_LENGTH),
      };
    });

  if (draft.faqs.length > SETTINGS_CONSTRAINTS.MAX_FAQS) {
    errors.push(`Maximum ${SETTINGS_CONSTRAINTS.MAX_FAQS} FAQ items allowed.`);
  }

  const normalizedFaqs = draft.faqs
    .filter((f) => f.question.trim() !== '' || f.answer.trim() !== '')
    .slice(0, SETTINGS_CONSTRAINTS.MAX_FAQS)
    .map((f, idx) => {
      const question = clampString(f.question, SETTINGS_CONSTRAINTS.MAX_FAQ_QUESTION_LENGTH);
      const answer = clampString(f.answer, SETTINGS_CONSTRAINTS.MAX_FAQ_ANSWER_LENGTH);
      if (!question) {
        errors.push(`FAQ #${idx + 1} needs a question.`);
      }
      if (!answer) {
        errors.push(`FAQ #${idx + 1} needs an answer.`);
      }
      return {
        id: sanitizeItemId(f.id, `faq-${idx + 1}`),
        question,
        answer,
      };
    });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      storeName,
      tagline: clampString(draft.tagline, SETTINGS_CONSTRAINTS.MAX_TAGLINE_LENGTH),
      heroHeadline,
      heroSupportingText: clampString(
        draft.heroSupportingText,
        SETTINGS_CONSTRAINTS.MAX_HERO_SUPPORTING_LENGTH,
      ),
      heroPrimaryCta,
      heroSecondaryCta,
      heroImage,
      heroImageAlt: clampString(draft.heroImageAlt, SETTINGS_CONSTRAINTS.MAX_HERO_ALT_LENGTH),
      whatsappNumber,
      displayPhone: clampString(draft.displayPhone, SETTINGS_CONSTRAINTS.MAX_DISPLAY_PHONE_LENGTH),
      email: clampString(draft.email, SETTINGS_CONSTRAINTS.MAX_EMAIL_LENGTH),
      facebookUrl,
      instagramUrl,
      serviceArea: clampString(draft.serviceArea, SETTINGS_CONSTRAINTS.MAX_SERVICE_AREA_LENGTH),
      insideValleyFeeNpr: insideFee,
      outsideValleyFeeNpr: outsideFee,
      reviews: normalizedReviews,
      faqs: normalizedFaqs,
    },
  };
}
