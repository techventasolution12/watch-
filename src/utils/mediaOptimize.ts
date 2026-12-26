const CLOUDINARY_HOST = 'res.cloudinary.com';

function isCloudinaryUrl(url: string, resourceType: 'image' | 'video'): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === CLOUDINARY_HOST &&
      parsed.pathname.includes(`/${resourceType}/upload/`)
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether a Cloudinary upload URL already contains a transformation segment
 * right after `/upload/` (so we never double-inject transformations).
 */
function hasExistingTransform(afterUpload: string): boolean {
  const firstSegment = afterUpload.split('/')[0] || '';
  if (!firstSegment) {
    return false;
  }
  // Version segments look like `v1735000000`; everything else with commas or transform keys is a transform.
  if (/^v\d+$/.test(firstSegment)) {
    return false;
  }
  return /(^|,)(f_|q_|w_|h_|c_|dpr_|vc_|so_|br_|ac_)/.test(firstSegment);
}

/**
 * Optimizes a Cloudinary image URL using automatic WebP/AVIF format, quality, and width cap.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function optimizeCloudinaryImageUrl(url: string, maxWidth = 900): string {
  const trimmed = url.trim();
  if (!trimmed || !isCloudinaryUrl(trimmed, 'image')) {
    return trimmed;
  }
  const marker = '/image/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) {
    return trimmed;
  }
  const prefix = trimmed.slice(0, idx + marker.length);
  const rest = trimmed.slice(idx + marker.length);
  if (hasExistingTransform(rest)) {
    return trimmed;
  }
  const safeWidth = Math.max(120, Math.min(2000, Math.round(maxWidth)));
  return `${prefix}f_auto,q_auto,c_limit,w_${safeWidth}/${rest}`;
}

/**
 * Generates a responsive srcSet string for Cloudinary images so mobile phones download
 * small images (~480px) while laptops download sharper assets (~1080px).
 */
export function buildCloudinarySrcSet(url: string, widths: number[] = [480, 800, 1200]): string | undefined {
  const trimmed = url.trim();
  if (!trimmed || !isCloudinaryUrl(trimmed, 'image')) {
    return undefined;
  }
  const marker = '/image/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) {
    return undefined;
  }
  const rest = trimmed.slice(idx + marker.length);
  if (hasExistingTransform(rest)) {
    return undefined;
  }
  return widths
    .map((w) => `${optimizeCloudinaryImageUrl(trimmed, w)} ${w}w`)
    .join(', ');
}

/**
 * Optimizes a Cloudinary video URL for fast progressive streaming on mobile & desktop:
 * forces widely-cached MP4 (`f_mp4`), smart compression (`q_auto:eco`), and responsive max width
 * so phones start playing immediately without slow codec negotiation or transcoding stalls.
 */
export function optimizeCloudinaryVideoUrl(url: string, maxWidth = 720): string {
  const trimmed = url.trim();
  if (!trimmed || !isCloudinaryUrl(trimmed, 'video')) {
    return trimmed;
  }
  const marker = '/video/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) {
    return trimmed;
  }
  const prefix = trimmed.slice(0, idx + marker.length);
  const rest = trimmed.slice(idx + marker.length);
  if (hasExistingTransform(rest)) {
    return trimmed;
  }
  const safeWidth = Math.max(360, Math.min(1280, Math.round(maxWidth)));
  return `${prefix}f_mp4,q_auto:eco,c_limit,w_${safeWidth}/${rest}`;
}

/**
 * Derives a fast JPEG poster thumbnail from frame 0 of a Cloudinary video URL
 * so the page shows a crisp preview instantaneously without downloading the video.
 */
export function getCloudinaryVideoPosterUrl(url: string, maxWidth = 720): string | undefined {
  const trimmed = url.trim();
  if (!trimmed || !isCloudinaryUrl(trimmed, 'video')) {
    return undefined;
  }
  const marker = '/video/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) {
    return undefined;
  }
  const prefix = trimmed.slice(0, idx + marker.length);
  const rest = trimmed.slice(idx + marker.length);
  const safeWidth = Math.max(360, Math.min(1280, Math.round(maxWidth)));

  // Strip query string/hash safely before swapping video extension to .jpg.
  const withoutHash = rest.split('#')[0];
  const [pathPart] = withoutHash.split('?');
  const jpgPath = /\.(mp4|webm|mov|m4v|ogv)$/i.test(pathPart)
    ? pathPart.replace(/\.(mp4|webm|mov|m4v|ogv)$/i, '.jpg')
    : `${pathPart}.jpg`;

  return `${prefix}so_0,f_auto,q_auto,c_limit,w_${safeWidth}/${jpgPath}`;
}
