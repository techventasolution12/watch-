import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSafeImageUrl,
  isSafeVideoUrl,
  slugifyProductId,
  syncCartWithProducts,
  validateProductDraft,
  type ProductDraft,
} from './productValidation.ts';
import type { WatchProduct } from '../config/storeConfig.ts';
import type { CartItem } from './cart.ts';

function buildValidDraft(): ProductDraft {
  return {
    id: 'WATCH-TEST-001',
    sku: 'SKU-TEST-001',
    name: 'Heritage Steel 40',
    subtitle: 'Minimalist Series',
    shortDescription: 'Brushed steel minimalist watch.',
    fullDescription: 'Detailed product description.',
    priceNpr: 6500,
    active: true,
    inStock: true,
    isFeatured: true,
    isSampleListing: false,
    badgeText: 'New',
    videoUrl: 'https://res.cloudinary.com/demo/video/upload/watch.mp4',
    images: [
      {
        src: 'https://res.cloudinary.com/demo/image/upload/watch.jpg',
        alt: 'Front view',
        caption: 'Studio photo',
      },
    ],
    variants: [
      {
        id: 'var-black',
        name: 'Black Leather',
        strapType: 'Leather',
        dialColor: 'Black',
        caseFinish: 'Steel',
        swatchHex: '#1F1F1D',
        priceNpr: 6500,
        inStock: true,
        imageIndex: 0,
      },
    ],
    specifications: [{ label: 'Case Size', value: '40mm' }],
    warrantyNote: '1 year supplier warranty',
    deliveryNote: 'COD available across Nepal.',
  };
}

test('accepts valid watch draft matching firestore blueprint bounds', () => {
  const result = validateProductDraft(buildValidDraft());
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.normalized?.priceNpr, 6500);
});

test('blocks javascript: and data: URLs in images and videos', () => {
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/png;base64,abc'), false);
  assert.equal(isSafeImageUrl('http://insecure.example.com/a.jpg'), false);
  assert.equal(isSafeImageUrl('https://cdn.example.com/a.jpg'), true);
  assert.equal(isSafeImageUrl('/src/assets/images/watch_featured_front_1798108273016.jpg'), true);

  assert.equal(isSafeVideoUrl('javascript:alert(1)'), false);
  assert.equal(isSafeVideoUrl('http://insecure.example.com/v.mp4'), false);
  assert.equal(isSafeVideoUrl(''), true);
  assert.equal(isSafeVideoUrl('https://cdn.example.com/v.mp4'), true);

  const badDraft = buildValidDraft();
  badDraft.videoUrl = 'javascript:alert(1)';
  const result = validateProductDraft(badDraft);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.toLowerCase().includes('video')));
});

test('rejects invalid product IDs, negative prices, and empty variants', () => {
  const badId = buildValidDraft();
  badId.id = '../../hack';
  assert.equal(validateProductDraft(badId).valid, false);

  const badPrice = buildValidDraft();
  badPrice.priceNpr = -100;
  assert.equal(validateProductDraft(badPrice).valid, false);

  const noVariants = buildValidDraft();
  noVariants.variants = [];
  assert.equal(validateProductDraft(noVariants).valid, false);
});

test('slugifyProductId strips unsafe characters and respects length cap', () => {
  assert.equal(slugifyProductId('  Watch #1 / Steel! '), 'Watch-1-Steel');
  assert.equal(slugifyProductId('a'.repeat(120)).length, 80);
});

test('syncCartWithProducts updates price, title, and image when admin edits watch', () => {
  const cart: CartItem[] = [
    {
      productId: 'WATCH-TEST-001',
      productName: 'Old Watch Title',
      variantId: 'var-black',
      variantName: 'Old Strap',
      unitPriceNpr: 4500,
      quantity: 2,
      imageSrc: 'https://old.example.com/old.jpg',
      imageAlt: 'Old alt',
    },
  ];
  const latestProducts: WatchProduct[] = [
    {
      ...buildValidDraft(),
      name: 'Updated Heritage 40',
      images: [
        {
          src: 'https://res.cloudinary.com/demo/image/upload/new.jpg',
          alt: 'Updated front',
          caption: '',
        },
      ],
      variants: [
        {
          ...buildValidDraft().variants[0],
          name: 'Matte Black Leather',
          priceNpr: 7200,
        },
      ],
    },
  ];

  const synced = syncCartWithProducts(cart, latestProducts);
  assert.equal(synced.changed, true);
  assert.equal(synced.items[0].productName, 'Updated Heritage 40');
  assert.equal(synced.items[0].variantName, 'Matte Black Leather');
  assert.equal(synced.items[0].unitPriceNpr, 7200);
  assert.equal(synced.items[0].quantity, 2);
  assert.equal(synced.items[0].imageSrc, 'https://res.cloudinary.com/demo/image/upload/new.jpg');
});
