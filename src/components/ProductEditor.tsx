import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Film,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { SafeImage } from './SafeImage';
import { uploadSignedMedia } from '../utils/mediaUpload';
import { getCloudinaryVideoPosterUrl, optimizeCloudinaryVideoUrl } from '../utils/mediaOptimize';
import {
  isSafeImageUrl,
  isSafeVideoUrl,
  PRODUCT_CONSTRAINTS,
  slugifyProductId,
  validateProductDraft,
  type ProductDraft,
} from '../utils/productValidation';

interface ProductEditorProps {
  initialDraft: ProductDraft;
  isNew: boolean;
  onSave: (draft: ProductDraft) => Promise<void>;
  onCancel: () => void;
}

export function ProductEditor({ initialDraft, isNew, onSave, onCancel }: ProductEditorProps) {
  const [draft, setDraft] = useState<ProductDraft>(initialDraft);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageAlt, setNewImageAlt] = useState('');
  const [newImageCaption, setNewImageCaption] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imageProgress, setImageProgress] = useState(0);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const updateField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddImageUrl = () => {
    setMediaError(null);
    setMediaNotice(null);
    const trimmed = newImageUrl.trim();
    if (!trimmed) {
      setMediaError('Enter an https:// image URL or upload a photo file.');
      return;
    }
    if (!isSafeImageUrl(trimmed)) {
      setMediaError('Image URL must start with https:// (or /src/assets/images/...).');
      return;
    }
    if (trimmed.includes('console.cloudinary.com')) {
      setMediaError(
        'That looks like a Cloudinary dashboard link, not the photo file URL. In Cloudinary Media Library, click "Copy URL" so the link starts with https://res.cloudinary.com/...',
      );
      return;
    }
    if (draft.images.length >= PRODUCT_CONSTRAINTS.MAX_IMAGES) {
      setMediaError(`Maximum ${PRODUCT_CONSTRAINTS.MAX_IMAGES} images allowed per watch.`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      images: [
        ...prev.images,
        {
          src: trimmed,
          alt: newImageAlt.trim() || prev.name || 'Watch product photo',
          caption: newImageCaption.trim(),
        },
      ],
    }));
    setNewImageUrl('');
    setNewImageAlt('');
    setNewImageCaption('');
    setMediaNotice('Image added to gallery. Remember to save the watch.');
  };

  const handleImageFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setMediaError(null);
    setMediaNotice(null);
    if (draft.images.length >= PRODUCT_CONSTRAINTS.MAX_IMAGES) {
      setMediaError(`Maximum ${PRODUCT_CONSTRAINTS.MAX_IMAGES} images allowed per watch.`);
      return;
    }
    setImageUploading(true);
    setImageProgress(0);
    try {
      const result = await uploadSignedMedia(file, 'image', (pct) => setImageProgress(pct));
      setDraft((prev) => ({
        ...prev,
        images: [
          ...prev.images,
          {
            src: result.secureUrl,
            alt: prev.name || file.name.replace(/\.[^.]+$/, ''),
            caption: '',
          },
        ],
      }));
      setMediaNotice('Photo uploaded securely. Click Save Changes to publish the update.');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setImageUploading(false);
      setImageProgress(0);
    }
  };

  const handleVideoFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setMediaError(null);
    setMediaNotice(null);
    setVideoUploading(true);
    setVideoProgress(0);
    try {
      const result = await uploadSignedMedia(file, 'video', (pct) => setVideoProgress(pct));
      updateField('videoUrl', result.secureUrl);
      setMediaNotice('Video uploaded securely. Click Save Changes to publish it.');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to upload video.');
    } finally {
      setVideoUploading(false);
      setVideoProgress(0);
    }
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.images.length) {
        return prev;
      }
      const next = [...prev.images];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, images: next };
    });
  };

  const removeImage = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleAddVariant = () => {
    if (draft.variants.length >= PRODUCT_CONSTRAINTS.MAX_VARIANTS) {
      return;
    }
    const num = draft.variants.length + 1;
    setDraft((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `var-option-${num}`,
          name: `Option ${num}`,
          strapType: '',
          dialColor: '',
          caseFinish: '',
          swatchHex: '#1F1F1D',
          priceNpr: prev.priceNpr,
          inStock: true,
          imageIndex: 0,
        },
      ],
    }));
  };

  const handleAddSpec = () => {
    if (draft.specifications.length >= PRODUCT_CONSTRAINTS.MAX_SPECS) {
      return;
    }
    setDraft((prev) => ({
      ...prev,
      specifications: [...prev.specifications, { label: '', value: '' }],
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMediaError(null);
    const result = validateProductDraft(draft);
    if (!result.valid || !result.normalized) {
      setErrors(result.errors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErrors([]);
    setSaving(true);
    try {
      await onSave(result.normalized);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Unable to save product to Firestore.']);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E2DC] pb-5 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#5C5A55] hover:text-[#111110]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Catalog List</span>
          </button>
          <h2 className="font-display mt-2 text-3xl font-medium text-[#111110]">
            {isNew ? 'Add New Watch' : `Edit ${draft.name || draft.id}`}
          </h2>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-[44px] cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] px-5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || imageUploading || videoUploading}
            className="min-h-[44px] cursor-pointer bg-[#111110] px-6 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-60"
          >
            {saving ? 'Saving…' : isNew ? 'Publish Watch' : 'Save Changes'}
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

      {/* Core Information */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <h3 className="font-display text-2xl font-medium text-[#111110]">Basic Details</h3>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prod-id" className="block text-xs font-semibold text-[#111110]">
              Product ID (URL-safe)
            </label>
            <input
              id="prod-id"
              type="text"
              disabled={!isNew}
              value={draft.id}
              onChange={(e) => updateField('id', slugifyProductId(e.target.value))}
              maxLength={PRODUCT_CONSTRAINTS.MAX_ID_LENGTH}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110] disabled:bg-[#F2F1EE] disabled:text-[#5C5A55]"
            />
            {!isNew && (
              <p className="mt-1 text-[11px] text-[#5C5A55]">Product ID is locked after creation.</p>
            )}
          </div>

          <div>
            <label htmlFor="prod-sku" className="block text-xs font-semibold text-[#111110]">
              SKU Code
            </label>
            <input
              id="prod-sku"
              type="text"
              value={draft.sku}
              onChange={(e) => updateField('sku', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_SKU_LENGTH}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="prod-name" className="block text-xs font-semibold text-[#111110]">
              Watch Name
            </label>
            <input
              id="prod-name"
              type="text"
              required
              value={draft.name}
              onChange={(e) => updateField('name', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_NAME_LENGTH}
              placeholder="e.g. Obsidian Minimalist 40mm"
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="prod-subtitle" className="block text-xs font-semibold text-[#111110]">
              Subtitle / Collection Label
            </label>
            <input
              id="prod-subtitle"
              type="text"
              value={draft.subtitle}
              onChange={(e) => updateField('subtitle', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_SUBTITLE_LENGTH}
              placeholder="e.g. Quartz Dress Series"
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div>
            <label htmlFor="prod-price" className="block text-xs font-semibold text-[#111110]">
              Base Selling Price (NPR)
            </label>
            <input
              id="prod-price"
              type="number"
              min={0}
              max={PRODUCT_CONSTRAINTS.MAX_PRICE_NPR}
              step={1}
              value={draft.priceNpr}
              onChange={(e) => updateField('priceNpr', Number(e.target.value))}
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110] tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="prod-badge" className="block text-xs font-semibold text-[#111110]">
              Optional Label (e.g. New Arrival)
            </label>
            <input
              id="prod-badge"
              type="text"
              value={draft.badgeText}
              onChange={(e) => updateField('badgeText', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_BADGE_LENGTH}
              placeholder="Leave blank if not needed"
              className="mt-1.5 min-h-[42px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-sm text-[#111110]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-5 sm:pt-6">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111110]">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => updateField('active', e.target.checked)}
                className="h-4 w-4 accent-[#111110]"
              />
              <span>Visible on Storefront</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111110]">
              <input
                type="checkbox"
                checked={draft.inStock}
                onChange={(e) => updateField('inStock', e.target.checked)}
                className="h-4 w-4 accent-[#111110]"
              />
              <span>In Stock</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111110]">
              <input
                type="checkbox"
                checked={draft.isFeatured}
                onChange={(e) => updateField('isFeatured', e.target.checked)}
                className="h-4 w-4 accent-[#111110]"
              />
              <span>Featured</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111110]">
              <input
                type="checkbox"
                checked={draft.isSampleListing}
                onChange={(e) => updateField('isSampleListing', e.target.checked)}
                className="h-4 w-4 accent-[#111110]"
              />
              <span>Mark as Sample Listing</span>
            </label>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="prod-short" className="block text-xs font-semibold text-[#111110]">
              Short Description (Collection Card)
            </label>
            <textarea
              id="prod-short"
              rows={2}
              value={draft.shortDescription}
              onChange={(e) => updateField('shortDescription', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_SHORT_DESC_LENGTH}
              className="mt-1.5 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-3 text-sm text-[#111110]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="prod-full" className="block text-xs font-semibold text-[#111110]">
              Full Description (Product Details Page)
            </label>
            <textarea
              id="prod-full"
              rows={4}
              value={draft.fullDescription}
              onChange={(e) => updateField('fullDescription', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_FULL_DESC_LENGTH}
              className="mt-1.5 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-3 text-sm text-[#111110]"
            />
          </div>
        </div>
      </section>

      {/* Media: Photos & Video */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h3 className="font-display text-2xl font-medium text-[#111110]">
            Product Photographs ({draft.images.length}/{PRODUCT_CONSTRAINTS.MAX_IMAGES})
          </h3>
          <span className="text-xs text-[#5C5A55]">
            Admin-only signed upload (Server API)
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#5C5A55]">
          Uploads are authorized server-side using your verified Firebase admin session and stored on
          Cloudinary (never inside Firestore or using unsigned presets). You can also paste direct{' '}
          <code>https://</code> links.
        </p>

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

        {/* Existing images list */}
        {draft.images.length > 0 && (
          <ul className="mt-5 space-y-3">
            {draft.images.map((img, index) => (
              <li
                key={`${img.src}-${index}`}
                className="flex flex-col gap-4 border border-[#E4E2DC] bg-[#FAFAF9] p-4 sm:flex-row sm:items-start"
              >
                <SafeImage
                  src={img.src}
                  alt={img.alt}
                  maxWidth={280}
                  sizes="128px"
                  containerClassName="relative h-24 w-32 shrink-0 overflow-hidden border border-[#E4E2DC] bg-[#F2F1EE]"
                  className="h-full w-full object-cover"
                />
                <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <p className="truncate text-[11px] text-[#5C5A55]">
                      #{index + 1} · {img.src}
                    </p>
                  </div>
                  <input
                    type="text"
                    placeholder="Alt text (accessibility)"
                    value={img.alt}
                    maxLength={PRODUCT_CONSTRAINTS.MAX_IMAGE_META_LENGTH}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        images: prev.images.map((item, i) =>
                          i === index ? { ...item, alt: val } : item,
                        ),
                      }));
                    }}
                    className="min-h-[38px] border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Caption shown beneath photo"
                    value={img.caption}
                    maxLength={PRODUCT_CONSTRAINTS.MAX_IMAGE_META_LENGTH}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        images: prev.images.map((item, i) =>
                          i === index ? { ...item, caption: val } : item,
                        ),
                      }));
                    }}
                    className="min-h-[38px] border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                  />
                </div>
                <div className="flex gap-1.5 sm:flex-col">
                  <button
                    type="button"
                    aria-label={`Move image ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => moveImage(index, -1)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move image ${index + 1} down`}
                    disabled={index === draft.images.length - 1}
                    onClick={() => moveImage(index, 1)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] hover:bg-[#F2F1EE] disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() => removeImage(index)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] text-[#6F2222] hover:bg-[#FDF4F4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Add photo via upload or URL */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E4E2DC] pt-5 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <input
              type="url"
              placeholder="Paste https:// image URL…"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              className="min-h-[40px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="text"
              placeholder="Short alt text"
              value={newImageAlt}
              onChange={(e) => setNewImageAlt(e.target.value)}
              className="min-h-[40px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs"
            />
          </div>
          <div className="flex gap-2 sm:col-span-4">
            <button
              type="button"
              onClick={handleAddImageUrl}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#111110] px-3 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add URL</span>
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleImageFileUpload}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={imageUploading || draft.images.length >= PRODUCT_CONSTRAINTS.MAX_IMAGES}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 bg-[#111110] px-3 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{imageUploading ? `${imageProgress}%` : 'Upload'}</span>
            </button>
          </div>
        </div>

        {/* Product Video */}
        <div className="mt-8 border-t border-[#E4E2DC] pt-6">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[#111110]" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-[#111110]">Product Video (Optional)</h4>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              type="url"
              placeholder="Paste https:// direct MP4 or WebM video URL (optional)"
              value={draft.videoUrl}
              onChange={(e) => updateField('videoUrl', e.target.value)}
              maxLength={PRODUCT_CONSTRAINTS.MAX_VIDEO_URL_LENGTH}
              className="min-h-[42px] flex-1 border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={handleVideoFileUpload}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={videoUploading}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#111110] px-4 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{videoUploading ? `Uploading ${videoProgress}%` : 'Upload Video'}</span>
            </button>
            {draft.videoUrl && (
              <button
                type="button"
                onClick={() => updateField('videoUrl', '')}
                className="min-h-[42px] cursor-pointer border border-[#D6D3CB] px-3 text-xs text-[#6F2222] hover:bg-[#FDF4F4]"
              >
                Remove
              </button>
            )}
          </div>
          {draft.videoUrl && isSafeVideoUrl(draft.videoUrl) && (
            <div className="mt-4 max-w-md border border-[#E4E2DC] bg-[#111110]">
              <video
                key={draft.videoUrl}
                src={optimizeCloudinaryVideoUrl(draft.videoUrl, 720)}
                poster={getCloudinaryVideoPosterUrl(draft.videoUrl, 720)}
                controls
                playsInline
                preload="metadata"
                onError={(e) => {
                  const videoEl = e.currentTarget;
                  if (draft.videoUrl && videoEl.currentSrc !== draft.videoUrl) {
                    videoEl.src = draft.videoUrl;
                  }
                }}
                className="aspect-video max-h-[65svh] w-full object-contain"
              />
            </div>
          )}
        </div>
      </section>

      {/* Variations */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl font-medium text-[#111110]">
            Variations ({draft.variants.length}/{PRODUCT_CONSTRAINTS.MAX_VARIANTS})
          </h3>
          <button
            type="button"
            onClick={handleAddVariant}
            disabled={draft.variants.length >= PRODUCT_CONSTRAINTS.MAX_VARIANTS}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#111110] px-3 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Variation</span>
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {draft.variants.map((variant, idx) => (
            <div
              key={`${variant.id}-${idx}`}
              className="grid grid-cols-1 gap-3 border border-[#E4E2DC] bg-[#FAFAF9] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-[#5C5A55]">Display Name</label>
                <input
                  type="text"
                  value={variant.name}
                  maxLength={PRODUCT_CONSTRAINTS.MAX_VARIANT_NAME_LENGTH}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      variants: prev.variants.map((v, i) => (i === idx ? { ...v, name: val } : v)),
                    }));
                  }}
                  className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-[#5C5A55]">Price (NPR)</label>
                <input
                  type="number"
                  min={0}
                  max={PRODUCT_CONSTRAINTS.MAX_PRICE_NPR}
                  step={1}
                  value={variant.priceNpr}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      variants: prev.variants.map((v, i) =>
                        i === idx ? { ...v, priceNpr: val } : v,
                      ),
                    }));
                  }}
                  className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2.5 text-xs tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#5C5A55]">Gallery Photo</label>
                <select
                  value={variant.imageIndex}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      variants: prev.variants.map((v, i) =>
                        i === idx ? { ...v, imageIndex: val } : v,
                      ),
                    }));
                  }}
                  className="mt-1 min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] px-2 text-xs"
                >
                  {Math.max(1, draft.images.length) &&
                    Array.from({ length: Math.max(1, draft.images.length) }).map((_, imgIdx) => (
                      <option key={imgIdx} value={imgIdx}>
                        Photo #{imgIdx + 1}
                      </option>
                    ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#5C5A55]">Swatch</label>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(variant.swatchHex) ? variant.swatchHex : '#1F1F1D'}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      variants: prev.variants.map((v, i) =>
                        i === idx ? { ...v, swatchHex: val } : v,
                      ),
                    }));
                  }}
                  className="mt-1 h-[38px] w-full cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] p-1"
                />
              </div>

              <div className="flex items-end justify-between sm:col-span-1">
                <button
                  type="button"
                  disabled={draft.variants.length <= 1}
                  aria-label={`Remove variation ${idx + 1}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      variants: prev.variants.filter((_, i) => i !== idx),
                    }))
                  }
                  className="inline-flex h-[38px] w-full cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] text-[#6F2222] hover:bg-[#FDF4F4] disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:col-span-12">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#111110]">
                  <input
                    type="checkbox"
                    checked={variant.inStock}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        variants: prev.variants.map((v, i) =>
                          i === idx ? { ...v, inStock: val } : v,
                        ),
                      }));
                    }}
                    className="h-3.5 w-3.5 accent-[#111110]"
                  />
                  <span>Variation In Stock</span>
                </label>
                <span className="text-[11px] text-[#5C5A55]">ID: {variant.id}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Specifications & Notes */}
      <section className="border border-[#E4E2DC] bg-[#FFFFFF] p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl font-medium text-[#111110]">
            Specifications ({draft.specifications.length}/{PRODUCT_CONSTRAINTS.MAX_SPECS})
          </h3>
          <button
            type="button"
            onClick={handleAddSpec}
            disabled={draft.specifications.length >= PRODUCT_CONSTRAINTS.MAX_SPECS}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#111110] px-3 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Row</span>
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {draft.specifications.map((spec, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                placeholder="Label (e.g. Case Diameter)"
                value={spec.label}
                maxLength={PRODUCT_CONSTRAINTS.MAX_SPEC_LABEL_LENGTH}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    specifications: prev.specifications.map((s, i) =>
                      i === idx ? { ...s, label: val } : s,
                    ),
                  }));
                }}
                className="min-h-[38px] border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs sm:col-span-4"
              />
              <input
                type="text"
                placeholder="Value (e.g. 40mm Stainless Steel)"
                value={spec.value}
                maxLength={PRODUCT_CONSTRAINTS.MAX_SPEC_VALUE_LENGTH}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    specifications: prev.specifications.map((s, i) =>
                      i === idx ? { ...s, value: val } : s,
                    ),
                  }));
                }}
                className="min-h-[38px] border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs sm:col-span-7"
              />
              <button
                type="button"
                aria-label={`Remove specification ${idx + 1}`}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    specifications: prev.specifications.filter((_, i) => i !== idx),
                  }))
                }
                className="inline-flex h-[38px] cursor-pointer items-center justify-center border border-[#D6D3CB] bg-[#FFFFFF] text-[#6F2222] hover:bg-[#FDF4F4] sm:col-span-1"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E4E2DC] pt-6 sm:grid-cols-2">
          <div>
            <label htmlFor="prod-warranty" className="block text-xs font-semibold text-[#111110]">
              Warranty Information
            </label>
            <textarea
              id="prod-warranty"
              rows={3}
              value={draft.warrantyNote}
              maxLength={PRODUCT_CONSTRAINTS.MAX_NOTE_LENGTH}
              onChange={(e) => updateField('warrantyNote', e.target.value)}
              className="mt-1.5 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-3 text-xs text-[#111110]"
            />
          </div>
          <div>
            <label htmlFor="prod-delivery" className="block text-xs font-semibold text-[#111110]">
              Delivery Note
            </label>
            <textarea
              id="prod-delivery"
              rows={3}
              value={draft.deliveryNote}
              maxLength={PRODUCT_CONSTRAINTS.MAX_NOTE_LENGTH}
              onChange={(e) => updateField('deliveryNote', e.target.value)}
              className="mt-1.5 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-3 text-xs text-[#111110]"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end gap-3 border-t border-[#E4E2DC] pt-6">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-[46px] cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] px-6 text-sm font-medium text-[#111110] hover:bg-[#F2F1EE]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || imageUploading || videoUploading}
          className="min-h-[46px] cursor-pointer bg-[#111110] px-7 text-sm font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-60"
        >
          {saving ? 'Saving…' : isNew ? 'Publish Watch' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
