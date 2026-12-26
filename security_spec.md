# Security Specification — Luxury Watch Product Management

## 1. Data Invariants
- Customer COD orders containing PII (`customerName`, `phone`, `address`) are stored in `/orders/{orderId}` as **write-only for public customers** (strict schema + mathematical total check `orderTotalNpr == (unitPriceNpr * quantity) + deliveryFeeNpr`); `get`, `list`, and status-only `update` are restricted strictly to verified admins; `delete` is denied for audit safety.
- Public visitors may `get` or `list` `/products/{productId}` **only** when `resource.data.active == true`. Hidden drafts (`active == false`) are strictly restricted to verified admins.
- Only verified admins (`request.auth.token.email_verified == true` AND either `email == 'techventasolution12@gmail.com'` or an existing `/admins/{uid}` document) may create, update, delete, or list inactive products.
- Every product ID matches `^[a-zA-Z0-9_\-]+$` (max 80 chars) and equals `request.resource.data.id`.
- `createdAt` equals `request.time` on creation and is immutable on update. `updatedAt` equals `request.time` on both create and update. `updatedBy` must equal `request.auth.uid`.
- No client (even an admin) may write to `/admins/{adminUid}` or escalate roles from the browser.
- Every array (`images`, `variants`, `specifications`) is bounded by `.size()` limits and checked for element type on index `0`.
- `/settings/store` is publicly readable via `get` only (`list` and `delete` are denied); only verified admins may `create` or `update` with exact keys, HTTPS/asset-path hero URLs, digits-only WhatsApp number, bounded delivery fees (`0..100000`), and bounded `reviews` (<= 20) & `faqs` (<= 20) lists.

## 2. Adversarial "Dirty Dozen" Test Payloads
1. Anonymous visitor attempts `create` on `/products/WATCH-HACK` → **DENIED**
2. Authenticated non-admin (`other@example.com`) attempts `update` on `/products/WATCH-001` → **DENIED**
3. Unverified email spoof (`email: techventasolution12@gmail.com`, `email_verified: false`) attempts `create` → **DENIED**
4. Anonymous visitor attempts `list` on `/products` without `where('active', '==', true)` → **DENIED**
5. Anonymous visitor attempts `get` on inactive draft product (`active: false`) → **DENIED**
6. Admin injects unknown ghost field `{ isVerified: true }` on `create` ("Shadow Update") → **DENIED**
7. Admin attempts to mutate immutable `createdAt` or `id` on `update` → **DENIED**
8. Admin supplies mismatched `updatedBy: 'another-uid'` → **DENIED**
9. Admin writes negative price `priceNpr: -500` or string `"4500"` ("Value Poisoning") → **DENIED**
10. Admin supplies `videoUrl: "javascript:alert(1)"` → **DENIED**
11. Admin supplies oversized junk path ID (`> 80` chars or invalid chars `../../x`) → **DENIED**
12. Authenticated non-admin attempts `create` on `/admins/{theirUid}` to self-grant admin → **DENIED**
13. Anonymous visitor attempts `list` on `/settings` or `update`/`delete` on `/settings/store` → **DENIED**
14. Admin writes `heroImage: "javascript:alert(1)"`, `facebookUrl: "http://bad"`, or negative delivery fee on `/settings/store` → **DENIED**
15. Anonymous visitor or non-admin attempts `get` or `list` on `/orders` → **DENIED**
16. Customer attempts to create `/orders/NP-HACK` with `status: "confirmed"` or tampered `orderTotalNpr != (unitPriceNpr * quantity) + deliveryFeeNpr` → **DENIED**
17. Admin attempts to `delete` an order or overwrite `customerName`/`orderTotalNpr` on `update` → **DENIED**
