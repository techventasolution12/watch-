import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderDocumentData, ORDER_STATUSES } from './orderService';

test('buildOrderDocumentData computes exact orderTotalNpr and forces pending status', () => {
  const doc = buildOrderDocumentData({
    orderReference: 'NP-261225-ABCD',
    customerName: '  Aarav Shrestha  ',
    phone: '9801234567',
    address: 'Baneshwor Ward 10, Kathmandu',
    cityDistrict: 'Kathmandu',
    productSummary: 'Classic Minimalist 40 — Matte Black (x2)',
    productId: 'WATCH-001',
    variantName: 'Matte Black / Leather',
    quantity: 2,
    unitPriceNpr: 4500,
    deliveryFeeNpr: 100,
    orderTotalNpr: 1, // deliberately tampered input must be recalculated
    paymentMethod: 'Cash on Delivery (Nepal Only)',
    notes: '  Call after 4pm  ',
    submittedAt: '2026-12-25T10:00:00.000Z',
    sourcePage: 'https://example.run.app/',
  });

  assert.equal(doc.orderTotalNpr, 9100);
  assert.equal(doc.status, 'pending');
  assert.equal(doc.customerName, 'Aarav Shrestha');
  assert.equal(doc.notes, 'Call after 4pm');
  assert.equal(doc.paymentMethod, 'Cash on Delivery (Nepal Only)');
});

test('buildOrderDocumentData clamps oversized strings and quantity bounds', () => {
  const doc = buildOrderDocumentData({
    orderReference: 'NP-261225-WXYZ',
    customerName: 'A'.repeat(200),
    phone: '9801234567',
    address: 'B'.repeat(700),
    cityDistrict: 'Pokhara',
    productSummary: 'Watch',
    productId: 'WATCH-001',
    variantName: 'Steel Mesh',
    quantity: 99,
    unitPriceNpr: 5000,
    deliveryFeeNpr: 150,
    orderTotalNpr: 0,
    paymentMethod: 'Cash on Delivery (Nepal Only)',
    notes: 'N'.repeat(900),
    submittedAt: '2026-12-25T10:00:00.000Z',
    sourcePage: 'https://example.run.app/',
  });

  assert.equal(doc.customerName.length, 100);
  assert.equal(doc.address.length, 400);
  assert.equal(doc.notes.length, 500);
  assert.equal(doc.quantity, 10);
  assert.equal(doc.orderTotalNpr, 50150);
  assert.ok(ORDER_STATUSES.includes('cancelled'));
});
