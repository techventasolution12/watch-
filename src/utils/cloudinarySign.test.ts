import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  buildCloudinarySignature,
  createSignedUploadPayload,
  isSameOriginAllowed,
  isValidResourceType,
  validateFirebaseAdminClaims,
} from '../../netlify/functions/cloudinarySignLib.ts';

test('buildCloudinarySignature matches official alphabetical SHA-1 formula', () => {
  const secret = 'test_api_secret_value';
  const expected = crypto
    .createHash('sha1')
    .update(`allowed_formats=jpg,jpeg,png,webp,avif&folder=nepal-luxury-watch/images&timestamp=1700000000${secret}`)
    .digest('hex');

  const actual = buildCloudinarySignature(
    {
      folder: 'nepal-luxury-watch/images',
      timestamp: 1700000000,
      allowed_formats: 'jpg,jpeg,png,webp,avif',
    },
    secret,
  );

  assert.equal(actual, expected);
});

test('createSignedUploadPayload enforces allowed folder, formats, and strict Cloudinary URL', () => {
  const signed = createSignedUploadPayload({
    cloudName: 'my-watch-cloud',
    apiKey: '1234567890',
    apiSecret: 'super-secret',
    resourceType: 'video',
    timestampSec: 1700000123,
  });

  assert.equal(signed.folder, 'nepal-luxury-watch/videos');
  assert.equal(signed.allowedFormats, 'mp4,webm,mov');
  assert.equal(signed.uploadUrl, 'https://api.cloudinary.com/v1_1/my-watch-cloud/video/upload');
  assert.equal('apiSecret' in signed, false);
});

test('isValidResourceType only permits image or video', () => {
  assert.equal(isValidResourceType('image'), true);
  assert.equal(isValidResourceType('video'), true);
  assert.equal(isValidResourceType('raw'), false);
  assert.equal(isValidResourceType('auto'), false);
  assert.equal(isValidResourceType(undefined), false);
});

test('validateFirebaseAdminClaims strictly enforces project, expiration, email_verified, and admin email', () => {
  const now = 1700000000;
  const project = 'disco-skill-rc43l';
  const adminEmail = 'techventasolution12@gmail.com';

  const valid = validateFirebaseAdminClaims(
    {
      aud: project,
      iss: `https://securetoken.google.com/${project}`,
      exp: now + 600,
      iat: now - 60,
      sub: 'uid-admin-1',
      email: adminEmail,
      email_verified: true,
    },
    project,
    adminEmail,
    now,
  );
  assert.equal(valid.ok, true);

  const unverified = validateFirebaseAdminClaims(
    {
      aud: project,
      iss: `https://securetoken.google.com/${project}`,
      exp: now + 600,
      iat: now - 60,
      sub: 'uid-admin-1',
      email: adminEmail,
      email_verified: false,
    },
    project,
    adminEmail,
    now,
  );
  assert.equal(unverified.ok, false);
  if (!unverified.ok) assert.equal(unverified.status, 403);

  const wrongEmail = validateFirebaseAdminClaims(
    {
      aud: project,
      iss: `https://securetoken.google.com/${project}`,
      exp: now + 600,
      iat: now - 60,
      sub: 'uid-other',
      email: 'stranger@example.com',
      email_verified: true,
    },
    project,
    adminEmail,
    now,
  );
  assert.equal(wrongEmail.ok, false);
  if (!wrongEmail.ok) assert.equal(wrongEmail.status, 403);

  const expired = validateFirebaseAdminClaims(
    {
      aud: project,
      iss: `https://securetoken.google.com/${project}`,
      exp: now - 10,
      iat: now - 600,
      sub: 'uid-admin-1',
      email: adminEmail,
      email_verified: true,
    },
    project,
    adminEmail,
    now,
  );
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.status, 401);
});

test('isSameOriginAllowed rejects cross-origin browser requests', () => {
  assert.equal(isSameOriginAllowed(undefined, 'my-store.netlify.app'), true);
  assert.equal(isSameOriginAllowed('https://my-store.netlify.app', 'my-store.netlify.app'), true);
  assert.equal(isSameOriginAllowed('https://evil.example.com', 'my-store.netlify.app'), false);
  assert.equal(isSameOriginAllowed('not-a-url', 'my-store.netlify.app'), false);
});
