import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import { uploadSignedMedia } from '../utils/mediaUpload';
import {
  normalizeWhatsAppDigits,
  SETTINGS_CONSTRAINTS,
  validateStoreSettings,
  type StoreSettings,
} from '../utils/storeSettingsValidation';
import { SafeImage } from './SafeImage';

interface StoreSettingsEditorProps {
  currentSettings: StoreSettings;
  onSave: (settings: StoreSettings) => Promise<void>;
}

export function StoreSettingsEditor({ currentSettings, onSave }: StoreSettingsEditorProps) {
  const [draft, setDraft] = useState<StoreSettings>(currentSettings);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroProgress, setHeroProgress] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const heroInputRef = useRef<HTMLInputElement | null>(null);

  // Sync incoming Firestore settings only when the admin has no unsaved edits.
  useEffect(() => {
    if (!dirty) {
      setDraft(currentSettings);
    }
  }, [currentSettings, dirty]);

  const updateField = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleHeroUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setMediaError(null);
    setMediaNotice(null);
    setHeroUploading(true);
    setHeroProgress(0);
    try {
      const result = await uploadSignedMedia(file, 'image', (pct) => setHeroProgress(pct));
      updateField('heroImage', result.secureUrl);
      setMediaNotice('Hero banner photo uploaded. Click Save Store Settings to publish it.');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to upload hero photo.');
    } finally {
      setHeroUploading(false);
      setHeroProgress(0);
    }
  };

  const handleAddReview = () => {
    if (draft.reviews.length >= SETTINGS_CONSTRAINTS.MAX_REVIEWS) {
      return;
    }
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      reviews: [
        ...prev.reviews,
        {
          id: `review-${Date.now().toString(36)}`,
          customerName: '',
          city: 'Kathmandu',
          rating: 5,
          comment: '',
          verifiedDate: '',
          productName: '',
        },
      ],
    }));
  };

  const moveReview = (index: number, direction: -1 | 1) => {
    setDirty(true);
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.reviews.length) {
        return prev;
      }
      const next = [...prev.reviews];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, reviews: next };
    });
  };

  const handleAddFaq = () => {
    if (draft.faqs.length >= SETTINGS_CONSTRAINTS.MAX_FAQS) {
      return;
    }
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      faqs: [
        ...prev.faqs,
        {
          id: `faq-${Date.now().toString(36)}`,
          question: '',
          answer: '',
        },
      ],
    }));
  };

  const moveFaq = (index: number, direction: -1 | 1) => {
    setDirty(true);
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.faqs.length) {
        return prev;
      }
      const next = [...prev.faqs];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, faqs: next };
    });
  };

  const handleReset = () => {
    setDraft(currentSettings);
    setErrors([]);
    setMediaError(null);
    setMediaNotice(null);
    setDirty(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMediaError(null);
    const result = validateStoreSettings(draft);
    if (!result.valid || !result.normalized) {
      setErrors(result.errors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErrors([]);
    setSaving(true);
    try {
      await onSave(result.normalized);
      setDraft(result.normalized);
      setDirty(false);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Unable to save store settings.']);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E2DC] pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#111110] sm:text-3xl">
            Store Settings &amp; Content
          </h2>
          <p className="mt-1 text-xs text-[#5C5A55]">
            Changes saved here update the live storefront immediately — no rebuild required.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {dirty && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="min-h-[44px] cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
            >
              Discard Changes
            </button>
          )}
          <button
            type="submit"
            disabled={saving || heroUploading}
            className="min-h-[44px] cursor-pointer bg-[#111110] px-6 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Store Settings'}
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="border border-[#8E3535]/30 bg-[#FDF4F4] px-5 py-4 text-xs text-[#6F2222]"
        >
          <p className="font-semibold">Please fix the following before saving:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Brand & Contact */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <h3 className="font-display text-2xl font-medium text-[#111110]">
          Brand, WhatsApp &amp; Social Links
        </h3>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-store-name" className="block text-xs font-semibold text-[#111110]">
              Store Name
            </label>
            <input
              id="set-store-name"
              type="text"
              required
              maxLength={SETTINGS_CONSTRAINTS.MAX_STORE_NAME_LENGTH}
              value={draft.storeName}
              onChange={(e) => updateField('storeName', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-tagline" className="block text-xs font-semibold text-[#111110]">
              Hero Tagline (small text above headline)
            </label>
            <input
              id="set-tagline"
              type="text"
              maxLength={SETTINGS_CONSTRAINTS.MAX_TAGLINE_LENGTH}
              value={draft.tagline}
              onChange={(e) => updateField('tagline', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-whatsapp" className="block text-xs font-semibold text-[#111110]">
              WhatsApp Number (digits with country code)
            </label>
            <input
              id="set-whatsapp"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 9779717947443"
              maxLength={SETTINGS_CONSTRAINTS.MAX_WHATSAPP_LENGTH}
              value={draft.whatsappNumber}
              onChange={(e) => updateField('whatsappNumber', normalizeWhatsAppDigits(e.target.value))}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110] tabular-nums"
            />
            <p className="mt-1 text-[11px] text-[#5C5A55]">
              Used for WhatsApp order buttons (example: 9779717947443).
            </p>
          </div>

          <div>
            <label htmlFor="set-display-phone" className="block text-xs font-semibold text-[#111110]">
              Display Phone (shown in footer)
            </label>
            <input
              id="set-display-phone"
              type="text"
              placeholder="e.g. +977 9717947443"
              maxLength={SETTINGS_CONSTRAINTS.MAX_DISPLAY_PHONE_LENGTH}
              value={draft.displayPhone}
              onChange={(e) => updateField('displayPhone', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-email" className="block text-xs font-semibold text-[#111110]">
              Store Email (optional)
            </label>
            <input
              id="set-email"
              type="email"
              placeholder="e.g. orders@example.com"
              maxLength={SETTINGS_CONSTRAINTS.MAX_EMAIL_LENGTH}
              value={draft.email}
              onChange={(e) => updateField('email', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-service-area" className="block text-xs font-semibold text-[#111110]">
              Delivery Area Label
            </label>
            <input
              id="set-service-area"
              type="text"
              maxLength={SETTINGS_CONSTRAINTS.MAX_SERVICE_AREA_LENGTH}
              value={draft.serviceArea}
              onChange={(e) => updateField('serviceArea', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-facebook" className="block text-xs font-semibold text-[#111110]">
              Facebook Page URL
            </label>
            <input
              id="set-facebook"
              type="url"
              placeholder="https://www.facebook.com/..."
              maxLength={SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH}
              value={draft.facebookUrl}
              onChange={(e) => updateField('facebookUrl', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-instagram" className="block text-xs font-semibold text-[#111110]">
              Instagram Profile URL
            </label>
            <input
              id="set-instagram"
              type="url"
              placeholder="https://www.instagram.com/..."
              maxLength={SETTINGS_CONSTRAINTS.MAX_SOCIAL_URL_LENGTH}
              value={draft.instagramUrl}
              onChange={(e) => updateField('instagramUrl', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs text-[#111110]"
            />
          </div>
        </div>
      </section>

      {/* Hero Banner */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <h3 className="font-display text-2xl font-medium text-[#111110]">Homepage Hero Banner</h3>

        {mediaError && (
          <div
            role="alert"
            className="mt-4 border border-[#8E3535]/30 bg-[#FDF4F4] px-4 py-3 text-xs text-[#6F2222]"
          >
            {mediaError}
          </div>
        )}
        {mediaNotice && (
          <div
            role="status"
            className="mt-4 border border-[#1E5C3A]/30 bg-[#F3F8F5] px-4 py-3 text-xs text-[#18482E]"
          >
            {mediaNotice}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="set-hero-headline" className="block text-xs font-semibold text-[#111110]">
              Headline
            </label>
            <input
              id="set-hero-headline"
              type="text"
              required
              maxLength={SETTINGS_CONSTRAINTS.MAX_HERO_HEADLINE_LENGTH}
              value={draft.heroHeadline}
              onChange={(e) => updateField('heroHeadline', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-hero-sub" className="block text-xs font-semibold text-[#111110]">
              Supporting Text
            </label>
            <textarea
              id="set-hero-sub"
              rows={2}
              maxLength={SETTINGS_CONSTRAINTS.MAX_HERO_SUPPORTING_LENGTH}
              value={draft.heroSupportingText}
              onChange={(e) => updateField('heroSupportingText', e.target.value)}
              className="mt-1.5 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-hero-cta1" className="block text-xs font-semibold text-[#111110]">
              Primary Button Label
            </label>
            <input
              id="set-hero-cta1"
              type="text"
              required
              maxLength={SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH}
              value={draft.heroPrimaryCta}
              onChange={(e) => updateField('heroPrimaryCta', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="set-hero-cta2" className="block text-xs font-semibold text-[#111110]">
              Secondary Button Label
            </label>
            <input
              id="set-hero-cta2"
              type="text"
              required
              maxLength={SETTINGS_CONSTRAINTS.MAX_CTA_LENGTH}
              value={draft.heroSecondaryCta}
              onChange={(e) => updateField('heroSecondaryCta', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-hero-img" className="block text-xs font-semibold text-[#111110]">
              Hero Banner Photo URL
            </label>
            <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
              <input
                id="set-hero-img"
                type="url"
                placeholder="https://res.cloudinary.com/..."
                maxLength={SETTINGS_CONSTRAINTS.MAX_HERO_IMAGE_LENGTH}
                value={draft.heroImage}
                onChange={(e) => updateField('heroImage', e.target.value)}
                className="min-h-[42px] flex-1 border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs text-[#111110]"
              />
              <input
                ref={heroInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleHeroUpload}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => heroInputRef.current?.click()}
                disabled={heroUploading}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 bg-[#111110] px-4 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{heroUploading ? `${heroProgress}%` : 'Upload Hero Photo'}</span>
              </button>
            </div>
            {draft.heroImage && (
              <div className="mt-3 max-w-md border border-[#E4E2DC] bg-[#111110]">
                <SafeImage
                  src={draft.heroImage}
                  alt={draft.heroImageAlt || 'Hero banner preview'}
                  loading="eager"
                  maxWidth={640}
                  sizes="448px"
                  containerClassName="relative aspect-[16/9] w-full overflow-hidden bg-[#111110]"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-hero-alt" className="block text-xs font-semibold text-[#111110]">
              Hero Photo Alt Text (accessibility)
            </label>
            <input
              id="set-hero-alt"
              type="text"
              maxLength={SETTINGS_CONSTRAINTS.MAX_HERO_ALT_LENGTH}
              value={draft.heroImageAlt}
              onChange={(e) => updateField('heroImageAlt', e.target.value)}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs text-[#111110]"
            />
          </div>
        </div>
      </section>

      {/* Delivery Fees */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <h3 className="font-display text-2xl font-medium text-[#111110]">Delivery Fees (NPR)</h3>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-fee-inside" className="block text-xs font-semibold text-[#111110]">
              Kathmandu Valley Fee (NPR)
            </label>
            <input
              id="set-fee-inside"
              type="number"
              min={0}
              max={SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR}
              step={1}
              value={draft.insideValleyFeeNpr}
              onChange={(e) => updateField('insideValleyFeeNpr', Number(e.target.value))}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="set-fee-outside" className="block text-xs font-semibold text-[#111110]">
              Outside Valley Fee (NPR)
            </label>
            <input
              id="set-fee-outside"
              type="number"
              min={0}
              max={SETTINGS_CONSTRAINTS.MAX_DELIVERY_FEE_NPR}
              step={1}
              value={draft.outsideValleyFeeNpr}
              onChange={(e) => updateField('outsideValleyFeeNpr', Number(e.target.value))}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110] tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-medium text-[#111110]">
              Customer Reviews ({draft.reviews.length}/{SETTINGS_CONSTRAINTS.MAX_REVIEWS})
            </h3>
            <p className="mt-1 text-xs text-[#5C5A55]">
              Add only genuine feedback from delivered orders in Nepal.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddReview}
            disabled={draft.reviews.length >= SETTINGS_CONSTRAINTS.MAX_REVIEWS}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#111110] px-3.5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Review</span>
          </button>
        </div>

        {draft.reviews.length === 0 ? (
          <p className="mt-5 border border-[#E4E2DC] bg-[#FAFAF9] p-5 text-xs text-[#5C5A55]">
            No customer reviews added yet. The storefront keeps an honest empty message until you
            publish real feedback here.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {draft.reviews.map((review, idx) => (
              <div
                key={`${review.id}-${idx}`}
                className="grid grid-cols-1 gap-3 border border-[#E4E2DC] bg-[#FAFAF9] p-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sita Gurung"
                    maxLength={SETTINGS_CONSTRAINTS.MAX_REVIEW_NAME_LENGTH}
                    value={review.customerName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === idx ? { ...r, customerName: val } : r,
                        ),
                      }));
                    }}
                    className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Pokhara"
                    maxLength={SETTINGS_CONSTRAINTS.MAX_REVIEW_CITY_LENGTH}
                    value={review.city}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) => (i === idx ? { ...r, city: val } : r)),
                      }));
                    }}
                    className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">Rating</label>
                  <select
                    value={review.rating}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === idx ? { ...r, rating: val } : r,
                        ),
                      }));
                    }}
                    className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">Date</label>
                  <input
                    type="text"
                    placeholder="e.g. Dec 2026"
                    maxLength={SETTINGS_CONSTRAINTS.MAX_REVIEW_DATE_LENGTH}
                    value={review.verifiedDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === idx ? { ...r, verifiedDate: val } : r,
                        ),
                      }));
                    }}
                    className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-12">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">
                    Watch Purchased (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Classic Minimalist 40"
                    maxLength={SETTINGS_CONSTRAINTS.MAX_REVIEW_PRODUCT_LENGTH}
                    value={review.productName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === idx ? { ...r, productName: val } : r,
                        ),
                      }));
                    }}
                    className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-10">
                  <label className="block text-[11px] font-medium text-[#5C5A55]">Feedback</label>
                  <textarea
                    rows={2}
                    placeholder="Customer feedback message…"
                    maxLength={SETTINGS_CONSTRAINTS.MAX_REVIEW_COMMENT_LENGTH}
                    value={review.comment}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === idx ? { ...r, comment: val } : r,
                        ),
                      }));
                    }}
                    className="mt-1 w-full border border-[#D6D3CB] bg-[#FFFFFF] p-2.5 text-xs"
                  />
                </div>
                <div className="flex items-end gap-1.5 sm:col-span-2">
                  <button
                    type="button"
                    aria-label={`Move review ${idx + 1} up`}
                    disabled={idx === 0}
                    onClick={() => moveReview(idx, -1)}
                    className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move review ${idx + 1} down`}
                    disabled={idx === draft.reviews.length - 1}
                    onClick={() => moveReview(idx, 1)}
                    className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove review ${idx + 1}`}
                    onClick={() => {
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        reviews: prev.reviews.filter((_, i) => i !== idx),
                      }));
                    }}
                    className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] text-[#6F2222] hover:bg-[#FDF4F4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* FAQs */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-medium text-[#111110]">
              Frequently Asked Questions ({draft.faqs.length}/{SETTINGS_CONSTRAINTS.MAX_FAQS})
            </h3>
            <p className="mt-1 text-xs text-[#5C5A55]">
              Update COD, delivery time, warranty, and return answers shown on the homepage.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddFaq}
            disabled={draft.faqs.length >= SETTINGS_CONSTRAINTS.MAX_FAQS}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#111110] px-3.5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add FAQ</span>
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {draft.faqs.map((faq, idx) => (
            <div
              key={`${faq.id}-${idx}`}
              className="grid grid-cols-1 gap-3 border border-[#E4E2DC] bg-[#FAFAF9] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-10">
                <label className="block text-[11px] font-medium text-[#5C5A55]">
                  Question #{idx + 1}
                </label>
                <input
                  type="text"
                  maxLength={SETTINGS_CONSTRAINTS.MAX_FAQ_QUESTION_LENGTH}
                  value={faq.question}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDirty(true);
                    setDraft((prev) => ({
                      ...prev,
                      faqs: prev.faqs.map((f, i) => (i === idx ? { ...f, question: val } : f)),
                    }));
                  }}
                  className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-3 text-xs font-medium"
                />
                <label className="mt-3 block text-[11px] font-medium text-[#5C5A55]">Answer</label>
                <textarea
                  rows={2}
                  maxLength={SETTINGS_CONSTRAINTS.MAX_FAQ_ANSWER_LENGTH}
                  value={faq.answer}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDirty(true);
                    setDraft((prev) => ({
                      ...prev,
                      faqs: prev.faqs.map((f, i) => (i === idx ? { ...f, answer: val } : f)),
                    }));
                  }}
                  className="mt-1 w-full border border-[#D6D3CB] bg-[#FFFFFF] p-2.5 text-xs leading-relaxed"
                />
              </div>
              <div className="flex items-end gap-1.5 sm:col-span-2 sm:flex-col sm:items-stretch">
                <button
                  type="button"
                  aria-label={`Move FAQ ${idx + 1} up`}
                  disabled={idx === 0}
                  onClick={() => moveFaq(idx, -1)}
                  className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40 sm:flex-none"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move FAQ ${idx + 1} down`}
                  disabled={idx === draft.faqs.length - 1}
                  onClick={() => moveFaq(idx, 1)}
                  className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40 sm:flex-none"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove FAQ ${idx + 1}`}
                  onClick={() => {
                    setDirty(true);
                    setDraft((prev) => ({
                      ...prev,
                      faqs: prev.faqs.filter((_, i) => i !== idx),
                    }));
                  }}
                  className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] text-[#6F2222] hover:bg-[#FDF4F4] sm:flex-none"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end gap-3 border-t border-[#E4E2DC] pt-6">
        {dirty && (
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="min-h-[46px] cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] px-6 text-sm font-medium text-[#111110] hover:bg-[#F2F1EE]"
          >
            Discard Changes
          </button>
        )}
        <button
          type="submit"
          disabled={saving || heroUploading}
          className="min-h-[46px] cursor-pointer bg-[#111110] px-7 text-sm font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Store Settings'}
        </button>
      </div>
    </form>
  );
}
