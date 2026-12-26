import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  createSignedUploadPayload,
  decodeBase64UrlJson,
  isSameOriginAllowed,
  isValidResourceType,
  validateFirebaseAdminClaims,
} from './server/cloudinarySignLib.ts';
import type { FirebaseJwtHeader, FirebaseJwtPayload } from './server/cloudinarySignLib.ts';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'disco-skill-rc43l';
const PRIMARY_ADMIN_EMAIL = 'techventasolution12@gmail.com';

function cleanServerEnv(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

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

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  app.use('/api', express.json({ limit: '16kb' }));

  // Lightweight Cloud Run health check
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // Server-side signed Cloudinary upload authorization endpoint (admin-only)
  app.post('/api/sign-cloudinary-upload', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : undefined;
    const host =
      forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host : undefined);

    if (!isSameOriginAllowed(origin, host)) {
      res.status(403).json({ error: 'Cross-origin requests are not permitted.' });
      return;
    }

    const cloudName = cleanServerEnv(process.env.CLOUDINARY_CLOUD_NAME);
    const apiKey = cleanServerEnv(process.env.CLOUDINARY_API_KEY);
    const apiSecret = cleanServerEnv(process.env.CLOUDINARY_API_SECRET);
    const adminEmail = cleanServerEnv(process.env.ADMIN_EMAIL);
    const firebaseProjectId =
      cleanServerEnv(process.env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID;

    if (!cloudName || !apiKey || !apiSecret || !adminEmail) {
      res.status(503).json({
        error:
          'Signed upload service is not configured yet. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, and ADMIN_EMAIL in server environment variables.',
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const match = authHeader.match(
      /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/,
    );
    if (!match) {
      res.status(401).json({ error: 'Authentication required. Please sign in as admin.' });
      return;
    }

    const token = match[1];
    const parts = token.split('.');

    let header: FirebaseJwtHeader;
    let payload: FirebaseJwtPayload;
    try {
      header = decodeBase64UrlJson<FirebaseJwtHeader>(parts[0]);
      payload = decodeBase64UrlJson<FirebaseJwtPayload>(parts[1]);
    } catch {
      res.status(401).json({ error: 'Malformed authentication token.' });
      return;
    }

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      res.status(401).json({ error: 'Unsupported authentication token algorithm.' });
      return;
    }

    let certs: Record<string, string>;
    try {
      certs = await getGooglePublicCerts();
    } catch {
      res.status(502).json({ error: 'Unable to verify authentication token right now.' });
      return;
    }

    const certPem = certs[header.kid];
    if (!certPem) {
      res.status(401).json({ error: 'Unrecognized authentication token key.' });
      return;
    }

    const signatureValid = crypto
      .createVerify('RSA-SHA256')
      .update(`${parts[0]}.${parts[1]}`)
      .verify(certPem, Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'));

    if (!signatureValid) {
      res.status(401).json({ error: 'Invalid authentication token signature.' });
      return;
    }

    let claimCheck = validateFirebaseAdminClaims(payload, firebaseProjectId, adminEmail);
    // Keep server media upload authorization in parity with firestore.rules primary owner check.
    if (
      !claimCheck.ok &&
      claimCheck.status === 403 &&
      claimCheck.reason === 'This account is not authorized to upload store media.'
    ) {
      claimCheck = validateFirebaseAdminClaims(payload, firebaseProjectId, PRIMARY_ADMIN_EMAIL);
    }
    if (!claimCheck.ok) {
      console.warn(`Upload authorization rejected (${claimCheck.status}): ${claimCheck.reason}`);
      res.status(claimCheck.status).json({ error: claimCheck.reason });
      return;
    }

    const bodyObj =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    if (!isValidResourceType(bodyObj.resourceType)) {
      res.status(400).json({ error: 'resourceType must be "image" or "video".' });
      return;
    }

    const signed = createSignedUploadPayload({
      cloudName,
      apiKey,
      apiSecret,
      resourceType: bodyObj.resourceType,
    });

    res.status(200).json(signed);
  });

  // Reject unknown API endpoints cleanly with JSON 404
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(rootDir, 'dist');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(
      '/src/assets/images',
      express.static(path.join(distDir, 'src/assets/images'), {
        immutable: true,
        maxAge: '365d',
      }),
    );
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        immutable: true,
        maxAge: '365d',
      }),
    );
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('*', (_req, res) => {
      res.status(503).send('Production build not found. Run npm run build first.');
    });
  }

  return app;
}

const port = Number(process.env.PORT) || 3000;

createApp()
  .then((app) => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`Server listening on http://0.0.0.0:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
