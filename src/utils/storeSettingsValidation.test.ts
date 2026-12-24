import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultStoreSettings,
  mergeStoreSettings,
  normalizeWhatsAppDigits,
  validateStoreSettings,
} from './storeSettingsValidation';

test('getDefaultStoreSettings returns valid baseline settings', () => {
  const defaults = getDefaultStoreSettings();
  const result = validateStoreSettings(defaults);
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.ok(result.normalized);
  assert.equal(result.normalized.storeName.length > 0, true);
  assert.equal(result.normalized.insideValleyFeeNpr, 100);
  assert.equal(result.normalized.outsideValleyFeeNpr, 150);
});

test('normalizeWhatsAppDigits strips formatting symbols', () => {
  assert.equal(normalizeWhatsAppDigits('+977 971-794-7443'), '9779717947443');
  assert.equal(normalizeWhatsAppDigits(''), '');
});

test('validateStoreSettings rejects unsafe URLs and Cloudinary dashboard links', () => {
  const base = getDefaultStoreSettings();
  const bad = validateStoreSettings({
    ...base,
    heroImage: 'https://console.cloudinary.com/app/c-abc/assets/media_library',
    facebookUrl: 'javascript:alert(1)',
    instagramUrl: 'http://insecure.example.com',
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length >= 3, true);
});

test('validateStoreSettings validates delivery fee bounds and WhatsApp digits', () => {
  const base = getDefaultStoreSettings();
  const bad = validateStoreSettings({
    ...base,
    whatsappNumber: '12345',
    insideValleyFeeNpr: -50,
    outsideValleyFeeNpr: 250000,
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 3);
});

test('validateStoreSettings clamps and accepts valid reviews and FAQs', () => {
  const base = getDefaultStoreSettings();
  const result = validateStoreSettings({
    ...base,
    reviews: [
      {
        id: 'rev 01',
        customerName: '  Aarav Shrestha  ',
        city: 'Kathmandu',
        rating: 5,
        comment: 'Genuine watch, fast COD delivery.',
        verifiedDate: 'Dec 2026',
        productName: 'Obsidian 40mm',
      },
    ],
    faqs: [
      {
        id: 'faq-new',
        question: 'Can I inspect before paying?',
        answer: 'Yes, check packaging before handing cash to the rider.',
      },
    ],
  });
  assert.equal(result.valid, true);
  assert.equal(result.normalized?.reviews.length, 1);
  assert.equal(result.normalized?.reviews[0].id, 'rev-01');
  assert.equal(result.normalized?.reviews[0].customerName, 'Aarav Shrestha');
  assert.equal(result.normalized?.faqs.length, 1);
});

test('mergeStoreSettings safely falls back when remote doc has missing or unsafe fields', () => {
  const merged = mergeStoreSettings({
    storeName: 'Luxury Watch Zone',
    heroImage: 'javascript:alert(1)',
    insideValleyFeeNpr: 120,
    facebookUrl: 'https://www.facebook.com/example',
  });
  assert.equal(merged.storeName, 'Luxury Watch Zone');
  assert.equal(merged.insideValleyFeeNpr, 120);
  assert.equal(merged.facebookUrl, 'https://www.facebook.com/example');
  assert.match(merged.heroImage, /^\/src\/assets\/images\//);
  assert.ok(merged.faqs.length > 0);
});
