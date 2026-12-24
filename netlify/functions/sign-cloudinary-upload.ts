import crypto from 'node:crypto';
import {
  createSignedUploadPayload,
  decodeBase64UrlJson,
  isSameOriginAllowed,
  isValidResourceType,
  validateFirebaseAdminClaims,
  type FirebaseJwtHeader,
  type FirebaseJwtPayload,
} from './cloudinarySignLib.js';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'disco-skill-rc43l';

interface CachedCerts {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CachedCerts | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (certCache && certCache.expiresAtMs > nowMs) {
    return certCache.certs;
  }

  const response = await fetch(GOOGLE_CERTS_URL, { method: 'GET' });
  if (!response.ok) {
    throw new Error('Unable to load Firebase public verification certificates.');
  }
  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(86400, Math.max(300, Number(maxAgeMatch[1]))) : 3600;

  certCache = {
    certs,
    expiresAtMs: nowMs + maxAgeSec * 1000,
  };
  return certs;
}

function getHeader(
  headers: Record<string, string | undefined>,
  name: string,
): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }
  return undefined;
}

function jsonResponse(statusCode: number, body: Record<string, unknown>) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(body),
  };
}

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}

export async function handler(event: NetlifyEvent) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed. Use POST.' });
  }

  // Enforce same-origin when Origin header is present (no wildcard CORS on authenticated route).
  const origin = getHeader(event.headers, 'origin');
  const host = getHeader(event.headers, 'x-forwarded-host') || getHeader(event.headers, 'host');
  if (!isSameOriginAllowed(origin, host)) {
    return jsonResponse(403, { error: 'Cross-origin requests are not permitted.' });
  }

  // Read strictly server-side environment variables (never exposed with VITE_ prefix).
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim();
  const firebaseProjectId =
    (process.env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();

  if (!cloudName || !apiKey || !apiSecret || !adminEmail) {
    return jsonResponse(503, {
      error:
        'Signed upload service is not configured yet. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, and ADMIN_EMAIL in Netlify environment variables.',
    });
  }

  // Verify Bearer Firebase ID token.
  const authHeader = getHeader(event.headers, 'authorization') || '';
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/);
  if (!match) {
    return jsonResponse(401, { error: 'Authentication required. Please sign in as admin.' });
  }

  const token = match[1];
  const parts = token.split('.');

  let header: FirebaseJwtHeader;
  let payload: FirebaseJwtPayload;
  try {
    header = decodeBase64UrlJson<FirebaseJwtHeader>(parts[0]);
    payload = decodeBase64UrlJson<FirebaseJwtPayload>(parts[1]);
  } catch {
    return jsonResponse(401, { error: 'Malformed authentication token.' });
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return jsonResponse(401, { error: 'Unsupported authentication token algorithm.' });
  }

  let certs: Record<string, string>;
  try {
    certs = await getGooglePublicCerts();
  } catch {
    return jsonResponse(502, { error: 'Unable to verify authentication token right now.' });
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    return jsonResponse(401, { error: 'Unrecognized authentication token key.' });
  }

  const signatureValid = crypto
    .createVerify('RSA-SHA256')
    .update(`${parts[0]}.${parts[1]}`)
    .verify(certPem, Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'));

  if (!signatureValid) {
    return jsonResponse(401, { error: 'Invalid authentication token signature.' });
  }

  const claimCheck = validateFirebaseAdminClaims(payload, firebaseProjectId, adminEmail);
  if (!claimCheck.ok) {
    return jsonResponse(claimCheck.status, { error: claimCheck.reason });
  }

  // Strictly validate request body (only allowlisted resourceType accepted).
  let bodyObj: Record<string, unknown>;
  try {
    bodyObj = event.body ? (JSON.parse(event.body) as Record<string, unknown>) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  if (!isValidResourceType(bodyObj.resourceType)) {
    return jsonResponse(400, { error: 'resourceType must be "image" or "video".' });
  }

  const signed = createSignedUploadPayload({
    cloudName,
    apiKey,
    apiSecret,
    resourceType: bodyObj.resourceType,
  });

  return jsonResponse(200, { ...signed });
}
