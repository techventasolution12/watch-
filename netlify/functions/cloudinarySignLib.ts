import crypto from 'node:crypto';

export type SignedResourceType = 'image' | 'video';

export const ALLOWED_FORMATS_BY_TYPE: Record<SignedResourceType, string> = {
  image: 'jpg,jpeg,png,webp,avif',
  video: 'mp4,webm,mov',
};

export const FOLDER_BY_TYPE: Record<SignedResourceType, string> = {
  image: 'nepal-luxury-watch/images',
  video: 'nepal-luxury-watch/videos',
};

export interface CloudinarySignParams {
  folder: string;
  allowed_formats: string;
  timestamp: number;
}

export interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  allowedFormats: string;
  resourceType: SignedResourceType;
  uploadUrl: string;
}

export function isValidResourceType(value: unknown): value is SignedResourceType {
  return value === 'image' || value === 'video';
}

/**
 * Generates a Cloudinary API signature per official Cloudinary docs:
 * sort signed parameters alphabetically, join as key=value with '&',
 * append API secret directly (no '&'), then SHA-1 hex digest.
 */
export function buildCloudinarySignature(
  params: CloudinarySignParams,
  apiSecret: string,
): string {
  const canonicalString = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && String(value) !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${canonicalString}${apiSecret}`)
    .digest('hex');
}

export function createSignedUploadPayload(options: {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  resourceType: SignedResourceType;
  timestampSec?: number;
}): SignedUploadPayload {
  const timestamp = options.timestampSec ?? Math.floor(Date.now() / 1000);
  const folder = FOLDER_BY_TYPE[options.resourceType];
  const allowedFormats = ALLOWED_FORMATS_BY_TYPE[options.resourceType];

  const signature = buildCloudinarySignature(
    {
      allowed_formats: allowedFormats,
      folder,
      timestamp,
    },
    options.apiSecret,
  );

  return {
    cloudName: options.cloudName,
    apiKey: options.apiKey,
    timestamp,
    signature,
    folder,
    allowedFormats,
    resourceType: options.resourceType,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(options.cloudName)}/${options.resourceType}/upload`,
  };
}

export interface FirebaseJwtHeader {
  alg?: unknown;
  kid?: unknown;
}

export interface FirebaseJwtPayload {
  aud?: unknown;
  iss?: unknown;
  exp?: unknown;
  iat?: unknown;
  sub?: unknown;
  email?: unknown;
  email_verified?: unknown;
}

export interface VerifiedAdminClaims {
  uid: string;
  email: string;
}

export function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

/**
 * Validates decoded Firebase ID token claims against project ID and allowed admin email.
 * Cryptographic signature verification happens in the Netlify Function before calling this helper.
 */
export function validateFirebaseAdminClaims(
  payload: FirebaseJwtPayload,
  expectedProjectId: string,
  allowedAdminEmail: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): { ok: true; claims: VerifiedAdminClaims } | { ok: false; status: number; reason: string } {
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;

  if (payload.aud !== expectedProjectId || payload.iss !== expectedIssuer) {
    return { ok: false, status: 401, reason: 'Invalid authentication token audience or issuer.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, status: 401, reason: 'Authentication token has expired. Please sign in again.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    return { ok: false, status: 401, reason: 'Authentication token issue time is invalid.' };
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return { ok: false, status: 401, reason: 'Authentication token subject is missing.' };
  }
  if (payload.email_verified !== true) {
    return { ok: false, status: 403, reason: 'Admin email address must be verified before uploading media.' };
  }
  if (
    typeof payload.email !== 'string' ||
    payload.email.trim().toLowerCase() !== allowedAdminEmail.trim().toLowerCase()
  ) {
    return { ok: false, status: 403, reason: 'This account is not authorized to upload store media.' };
  }

  return {
    ok: true,
    claims: {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase(),
    },
  };
}

export function isSameOriginAllowed(
  originHeader: string | undefined,
  hostHeader: string | undefined,
): boolean {
  if (!originHeader) {
    // Non-CORS / same-origin fetch requests may omit Origin.
    return true;
  }
  if (!hostHeader) {
    return false;
  }
  try {
    const parsedOrigin = new URL(originHeader);
    return parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}
