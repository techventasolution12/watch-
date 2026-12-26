import test from 'node:test';
import assert from 'node:assert/strict';
import { type WatchProduct } from '../config/storeConfig';
import {
  loadCachedPublicProducts,
  loadCachedStoreSettings,
  PUBLIC_PRODUCTS_CACHE_KEY,
  saveCachedPublicProducts,
  saveCachedStoreSettings,
  STORE_SETTINGS_CACHE_KEY,
  type StorageLike,
} from './storeCache';
import { getDefaultStoreSettings } from './storeSettingsValidation';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const sampleWatch: WatchProduct = {
  id: 'tissot-1843',
  sku: 'TS-1843',
  name: 'Tissot 1843',
  subtitle: 'Classic Dress Watch',
  shortDescription: 'Clean dial and leather strap.',
  fullDescription: 'Full description here.',
  priceNpr: 3399,
  isSampleListing: false,
  inStock: true,
  active: true,
  isFeatured: true,
  videoUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp4',
  updatedAtMs: 1700000000000,
  badgeText: 'New',
  images: [
    {
      src: 'https://res.cloudinary.com/demo/image/upload/watch.jpg',
      alt: 'Tissot 1843 front',
      caption: 'Front',
    },
  ],
  variants: [
    {
      id: 'var-black',
      name: 'Black Dial',
      strapType: 'Leather',
      dialColor: 'Black',
      caseFinish: 'Steel',
      swatchHex: '#111111',
      priceNpr: 3399,
      inStock: true,
      imageIndex: 0,
    },
  ],
  specifications: [{ label: 'Movement', value: 'Quartz' }],
  warrantyNote: '6 months',
  deliveryNote: 'COD available',
};

test('store settings cache saves, loads, sanitizes, and handles corrupt JSON', () => {
  const storage = createMemoryStorage();
  assert.equal(loadCachedStoreSettings(storage), null);

  const settings = {
    ...getDefaultStoreSettings(),
    storeName: 'Luxury Watch Zone',
    heroImage: 'https://res.cloudinary.com/demo/image/upload/hero.jpg',
    whatsappNumber: '9779717047443',
  };
  saveCachedStoreSettings(settings, storage);

  const loaded = loadCachedStoreSettings(storage);
  assert.ok(loaded);
  assert.equal(loaded.storeName, 'Luxury Watch Zone');
  assert.equal(loaded.heroImage, 'https://res.cloudinary.com/demo/image/upload/hero.jpg');
  assert.equal(loaded.whatsappNumber, '9779717047443');

  storage.setItem(STORE_SETTINGS_CACHE_KEY, '{not-valid-json');
  assert.equal(loadCachedStoreSettings(storage), null);

  storage.setItem(
    STORE_SETTINGS_CACHE_KEY,
    JSON.stringify({ storeName: 'Safe Store', heroImage: 'javascript:alert(1)' }),
  );
  const sanitized = loadCachedStoreSettings(storage);
  assert.ok(sanitized);
  assert.equal(sanitized.storeName, 'Safe Store');
  assert.ok(sanitized.heroImage.startsWith('/src/assets/images/'));
});

test('public products cache filters unsafe media URLs and inactive items cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(loadCachedPublicProducts(storage), null);

  const hiddenWatch: WatchProduct = { ...sampleWatch, id: 'hidden-1', active: false };
  const unsafeWatch: WatchProduct = {
    ...sampleWatch,
    id: 'unsafe-1',
    videoUrl: 'javascript:alert(1)',
    images: [
      { src: 'https://res.cloudinary.com/demo/image/upload/ok.jpg', alt: 'ok', caption: '' },
      { src: 'data:text/html,xss', alt: 'bad', caption: '' },
    ],
  };

  saveCachedPublicProducts([sampleWatch, hiddenWatch, unsafeWatch], storage);
  const loaded = loadCachedPublicProducts(storage);
  assert.ok(loaded);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].id, 'tissot-1843');
  assert.equal(loaded[1].id, 'unsafe-1');
  assert.equal(loaded[1].videoUrl, '');
  assert.equal(loaded[1].images.length, 1);

  // Empty array stays a valid cached state (prevents starter flash)
  saveCachedPublicProducts([], storage);
  assert.deepEqual(loadCachedPublicProducts(storage), []);

  // Corrupt JSON returns null
  storage.setItem(PUBLIC_PRODUCTS_CACHE_KEY, 'corrupt');
  assert.equal(loadCachedPublicProducts(storage), null);
});
