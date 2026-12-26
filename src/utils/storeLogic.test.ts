import test from 'node:test';
import assert from 'node:assert/strict';
import { addCartItem, getCartCount, getCartSubtotal, removeCartItem, updateCartQuantity } from './cart';
import {
  buildWhatsAppOrderUrl,
  calculateOrderTotals,
  encodeFormUrlEncoded,
  formatNpr,
  generateOrderReference,
  getDeliveryFeeNpr,
  isValidConfiguredUrl,
  submitCodOrder,
  validateOrderInput,
  type CodOrderPayload,
} from './order';
import {
  hasPurchaseFired,
  initMetaPixel,
  isMetaPixelHeadLoaded,
  isValidMetaPixelId,
  resetPixelPurchaseCacheForTests,
  trackConfirmedPurchase,
  trackViewContent,
} from './metaPixel';

const samplePayload: CodOrderPayload = {
  orderReference: 'NP-261224-ABCD',
  customerName: 'Sita Sharma',
  phone: '9841234567',
  address: 'New Road, Ward 22, Near Pipal Bot',
  cityDistrict: 'Kathmandu',
  productSummary: 'Sample Classic Minimalist 40 — Matte Black / Leather Strap (x2)',
  productId: 'WATCH-SAMPLE-001',
  variantName: 'Matte Black / Leather Strap',
  quantity: 2,
  unitPriceNpr: 4500,
  deliveryFeeNpr: 100,
  orderTotalNpr: 9100,
  paymentMethod: 'Cash on Delivery (Nepal Only)',
  notes: '',
  submittedAt: '2026-12-24T10:00:00.000Z',
  sourcePage: 'https://example.netlify.app/',
};

test('cart helpers add, increment, update, remove, and compute NPR totals', () => {
  let cart = addCartItem([], {
    productId: 'W1',
    productName: 'Watch One',
    variantId: 'V1',
    variantName: 'Black Leather',
    unitPriceNpr: 4500,
    quantity: 1,
    imageSrc: '/a.jpg',
    imageAlt: 'Watch One',
  });
  cart = addCartItem(cart, {
    productId: 'W1',
    productName: 'Watch One',
    variantId: 'V1',
    variantName: 'Black Leather',
    unitPriceNpr: 4500,
    quantity: 2,
    imageSrc: '/a.jpg',
    imageAlt: 'Watch One',
  });
  assert.equal(cart.length, 1);
  assert.equal(getCartCount(cart), 3);
  assert.equal(getCartSubtotal(cart), 13500);

  cart = updateCartQuantity(cart, 'W1', 'V1', 2);
  assert.equal(getCartCount(cart), 2);
  assert.equal(getCartSubtotal(cart), 9000);

  cart = removeCartItem(cart, 'W1', 'V1');
  assert.equal(cart.length, 0);
  assert.equal(getCartSubtotal(cart), 0);
});

test('validateOrderInput enforces Nepal-only phone and delivery rules', () => {
  const emptyErrors = validateOrderInput({
    customerName: '',
    phone: '',
    address: '',
    cityDistrict: '',
    productId: '',
    variantId: '',
    quantity: 0,
    notes: '',
  });
  assert.ok(emptyErrors.customerName);
  assert.ok(emptyErrors.phone);
  assert.ok(emptyErrors.address);
  assert.ok(emptyErrors.cityDistrict);
  assert.ok(emptyErrors.productId);
  assert.ok(emptyErrors.quantity);

  const indiaErrors = validateOrderInput({
    customerName: 'Rahul Verma',
    phone: '+919876543210',
    address: 'MG Road, Delhi, India',
    cityDistrict: 'Kathmandu',
    productId: 'W1',
    variantId: 'V1',
    quantity: 1,
    notes: '',
  });
  assert.match(indiaErrors.phone || '', /Nepal/i);
  assert.match(indiaErrors.address || '', /Nepal/i);

  const validErrors = validateOrderInput({
    customerName: 'Sita Sharma',
    phone: '+977 9841234567',
    address: 'Patan Durbar Square, Lalitpur Ward 11',
    cityDistrict: 'Lalitpur',
    productId: 'W1',
    variantId: 'V1',
    quantity: 1,
    notes: 'Call before delivery',
  });
  assert.deepEqual(validErrors, {});
});

test('pricing, formatting, order reference, and delivery fee helpers work accurately', () => {
  assert.equal(formatNpr(4500), 'NPR 4,500');
  assert.equal(generateOrderReference(new Date('2026-12-24T00:00:00Z'), 'ab12'), 'NP-261224-AB12');
  const valleyFee = getDeliveryFeeNpr('Kathmandu');
  const outsideFee = getDeliveryFeeNpr('Kaski (Pokhara)');
  assert.ok(outsideFee >= valleyFee);
  assert.deepEqual(calculateOrderTotals(4500, 2, 100), {
    unitPriceNpr: 4500,
    quantity: 2,
    subtotalNpr: 9000,
    deliveryFeeNpr: 100,
    orderTotalNpr: 9100,
  });
});

test('placeholder contact helpers safely reject bracketed placeholders and build complete WhatsApp handoff', () => {
  assert.equal(buildWhatsAppOrderUrl('[WHATSAPP NUMBER]', samplePayload), null);
  assert.equal(isValidConfiguredUrl('[FACEBOOK PAGE URL]'), false);
  const realUrl = buildWhatsAppOrderUrl('9779717947443', samplePayload);
  assert.ok(realUrl?.startsWith('https://wa.me/9779717947443?text='));
  const decoded = decodeURIComponent(realUrl!.split('?text=')[1]);
  assert.ok(decoded.includes('NP-261224-ABCD'));
  assert.ok(decoded.includes('Sample Classic Minimalist 40'));
  assert.ok(decoded.includes('Quantity: 2'));
  assert.ok(decoded.includes('Unit Price: NPR 4,500'));
  assert.ok(decoded.includes('Subtotal: NPR 9,000'));
  assert.ok(decoded.includes('Delivery Fee (Kathmandu Valley): NPR 100'));
  assert.ok(decoded.includes('Total (COD): NPR 9,100'));
  assert.ok(decoded.includes('Sita Sharma'));
  assert.ok(decoded.includes('9841234567'));
  assert.ok(decoded.includes('Kathmandu'));
  assert.ok(decoded.includes('New Road, Ward 22, Near Pipal Bot'));
  assert.equal(isValidConfiguredUrl('https://facebook.com/example'), true);
});

test('encodeFormUrlEncoded properly encodes Netlify Forms payload', () => {
  const encoded = encodeFormUrlEncoded({ 'form-name': 'cod-order', customerName: 'Sita & Ram' });
  assert.equal(encoded, 'form-name=cod-order&customerName=Sita%20%26%20Ram');
});

test('submitCodOrder confirms real Netlify Forms acceptance and rejects SPA shell fallback', async () => {
  // Real Netlify response (has x-nf-request-id or non-SPA HTML)
  const netlifyOkFetch = async () =>
    new Response('<html><body>Thank you</body></html>', {
      status: 200,
      headers: {
        'content-type': 'text/html',
        'x-nf-request-id': 'nf-req-123',
      },
    });
  const okResult = await submitCodOrder(samplePayload, {
    customEndpoint: '',
    fetchImpl: netlifyOkFetch as typeof fetch,
  });
  assert.equal(okResult.success, true);
  assert.equal(okResult.mode, 'netlify-forms');

  // Local Vite dev server returning SPA index.html
  const viteShellFetch = async () =>
    new Response('<!doctype html><html><body><div id="root"></div></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  const shellResult = await submitCodOrder(samplePayload, {
    customEndpoint: '',
    fetchImpl: viteShellFetch as typeof fetch,
  });
  assert.equal(shellResult.success, false);
  assert.equal(shellResult.reason, 'preview_backend_unavailable');

  // Network error
  const errorFetch = async () => {
    throw new Error('offline');
  };
  const errResult = await submitCodOrder(samplePayload, {
    customEndpoint: '',
    fetchImpl: errorFetch as typeof fetch,
  });
  assert.equal(errResult.success, false);
  assert.equal(errResult.reason, 'network_error');

  // Custom webhook JSON rejection
  const webhookRejectFetch = async () =>
    new Response(JSON.stringify({ ok: false, message: 'Invalid request' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  const rejectResult = await submitCodOrder(samplePayload, {
    customEndpoint: 'https://hooks.example.com/order',
    fetchImpl: webhookRejectFetch as typeof fetch,
  });
  assert.equal(rejectResult.success, false);
  assert.equal(rejectResult.reason, 'server_rejected');
});

test('metaPixel validates IDs, passes NPR value, and strictly deduplicates Purchase', () => {
  resetPixelPurchaseCacheForTests();
  assert.equal(isValidMetaPixelId('[META PIXEL ID]'), false);
  assert.equal(isValidMetaPixelId('123456789012345'), true);

  const view = trackViewContent({
    id: 'WATCH-SAMPLE-001',
    name: 'Sample Classic Minimalist 40',
    valueNpr: 4500,
  });
  assert.equal(view.event, 'ViewContent');
  assert.equal(view.parameters.currency, 'NPR');
  assert.equal(view.parameters.value, 4500);
  assert.deepEqual(view.parameters.content_ids, ['WATCH-SAMPLE-001']);

  // Must NOT fire when submission is unconfirmed
  const blocked = trackConfirmedPurchase(
    'NP-261224-ABCD',
    [{ id: 'WATCH-SAMPLE-001', name: 'Watch', valueNpr: 4500, quantity: 2 }],
    9100,
    false,
  );
  assert.equal(blocked, null);
  assert.equal(hasPurchaseFired('NP-261224-ABCD'), false);

  // Fires once when confirmed
  const firstPurchase = trackConfirmedPurchase(
    'NP-261224-ABCD',
    [{ id: 'WATCH-SAMPLE-001', name: 'Watch', valueNpr: 4500, quantity: 2 }],
    9100,
    true,
  );
  assert.ok(firstPurchase);
  assert.equal(firstPurchase?.event, 'Purchase');
  assert.equal(firstPurchase?.parameters.currency, 'NPR');
  assert.equal(firstPurchase?.parameters.value, 9100);
  assert.equal(hasPurchaseFired('NP-261224-ABCD'), true);

  // Duplicate attempt with same orderReference must be ignored
  const duplicatePurchase = trackConfirmedPurchase(
    'NP-261224-ABCD',
    [{ id: 'WATCH-SAMPLE-001', name: 'Watch', valueNpr: 4500, quantity: 2 }],
    9100,
    true,
  );
  assert.equal(duplicatePurchase, null);
});

test('initMetaPixel skips duplicate init when pixel was already loaded in <head>', () => {
  resetPixelPurchaseCacheForTests();
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const calls: unknown[][] = [];

  try {
    const fakeFbq = Object.assign(
      (...args: unknown[]) => {
        calls.push(args);
      },
      { queue: [] as unknown[], loaded: true, version: '2.0' },
    );

    (globalThis as { window?: unknown }).window = {
      fbq: fakeFbq,
      __metaPixelHeadLoaded: '2415870979175630',
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
    };
    (globalThis as { document?: unknown }).document = {};

    assert.equal(isMetaPixelHeadLoaded('2415870979175630'), true);
    assert.equal(initMetaPixel('2415870979175630'), true);
    assert.equal(calls.length, 0);

    // Subsequent commerce events should still dispatch cleanly via window.fbq
    const view = trackViewContent({
      id: 'WATCH-1',
      name: 'Tissot 1843',
      valueNpr: 3399,
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'track');
    assert.equal(calls[0][1], 'ViewContent');
    assert.deepEqual(calls[0][3], { eventID: view.eventId });
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
    if (prevDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  }
});
