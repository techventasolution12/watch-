import { KATHMANDU_VALLEY_DISTRICTS, storeConfig } from '../config/storeConfig';

export interface OrderFormValues {
  customerName: string;
  phone: string;
  address: string;
  cityDistrict: string;
  productId: string;
  variantId: string;
  quantity: number;
  notes: string;
}

export interface OrderValidationErrors {
  customerName?: string;
  phone?: string;
  address?: string;
  cityDistrict?: string;
  productId?: string;
  quantity?: string;
}

export interface OrderLineItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  unitPriceNpr: number;
  quantity: number;
}

export interface CodOrderPayload {
  orderReference: string;
  customerName: string;
  phone: string;
  address: string;
  cityDistrict: string;
  productSummary: string;
  productId: string;
  variantName: string;
  quantity: number;
  unitPriceNpr: number;
  deliveryFeeNpr: number;
  orderTotalNpr: number;
  paymentMethod: 'Cash on Delivery (Nepal Only)';
  notes: string;
  submittedAt: string;
  sourcePage: string;
}

export interface OrderSubmissionResult {
  success: boolean;
  orderReference: string;
  submittedAt: string;
  mode: 'firestore' | 'netlify-forms' | 'custom-endpoint' | 'none';
  reason?: 'preview_backend_unavailable' | 'network_error' | 'server_rejected';
  message: string;
}

export function formatNpr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `NPR ${safe.toLocaleString('en-US')}`;
}

export function isKathmanduValley(cityDistrict: string): boolean {
  return KATHMANDU_VALLEY_DISTRICTS.some(
    (district) => district.toLowerCase() === cityDistrict.trim().toLowerCase(),
  );
}

export function getDeliveryFeeNpr(
  cityDistrict: string,
  fees?: { insideValleyFeeNpr: number; outsideValleyFeeNpr: number },
): number {
  const inside = fees ? fees.insideValleyFeeNpr : storeConfig.delivery.insideValleyFeeNpr;
  const outside = fees ? fees.outsideValleyFeeNpr : storeConfig.delivery.outsideValleyFeeNpr;
  if (!cityDistrict.trim()) {
    return inside;
  }
  return isKathmanduValley(cityDistrict) ? inside : outside;
}

export function calculateOrderTotals(unitPriceNpr: number, quantity: number, deliveryFeeNpr: number) {
  const safePrice = Math.max(0, Math.round(unitPriceNpr));
  const safeQty = Math.max(1, Math.min(10, Math.floor(quantity || 1)));
  const safeDelivery = Math.max(0, Math.round(deliveryFeeNpr));
  const subtotalNpr = safePrice * safeQty;
  const orderTotalNpr = subtotalNpr + safeDelivery;
  return {
    unitPriceNpr: safePrice,
    quantity: safeQty,
    subtotalNpr,
    deliveryFeeNpr: safeDelivery,
    orderTotalNpr,
  };
}

export function generateOrderReference(now: Date = new Date(), randomToken?: string): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';

  if (randomToken && randomToken.length >= 4) {
    suffix = randomToken.slice(0, 4).toUpperCase();
  } else {
    for (let i = 0; i < 4; i += 1) {
      const idx = Math.floor(Math.random() * chars.length);
      suffix += chars[idx];
    }
  }

  return `NP-${yy}${mm}${dd}-${suffix}`;
}

export function normalizeNepalPhone(raw: string): string {
  const stripped = raw.replace(/[\s\-()]/g, '');
  if (stripped.startsWith('+977')) {
    return stripped.slice(4);
  }
  if (stripped.startsWith('00977')) {
    return stripped.slice(5);
  }
  if (stripped.startsWith('977') && stripped.length === 13) {
    return stripped.slice(3);
  }
  return stripped;
}

export function validateOrderInput(input: OrderFormValues): OrderValidationErrors {
  const errors: OrderValidationErrors = {};
  const trimmedName = input.customerName.trim();
  const trimmedAddress = input.address.trim();
  const trimmedDistrict = input.cityDistrict.trim();
  const rawPhone = input.phone.trim();

  if (trimmedName.length < 2) {
    errors.customerName = 'Please enter your full name.';
  }

  if (!rawPhone) {
    errors.phone = 'Please enter a reachable Nepal phone number.';
  } else if (rawPhone.replace(/\s+/g, '').startsWith('+91')) {
    errors.phone = 'We currently deliver within Nepal only. Please enter a Nepal phone number.';
  } else {
    const normalized = normalizeNepalPhone(rawPhone);
    const isNepalMobile = /^(96|97|98)\d{8}$/.test(normalized);
    const isNepalLandline = /^0[1-9]\d{6,7}$/.test(normalized);
    if (!isNepalMobile && !isNepalLandline) {
      errors.phone = 'Enter a valid 10-digit Nepal mobile number (starting with 98, 97, or 96).';
    }
  }

  if (trimmedAddress.length < 8) {
    errors.address = 'Please enter your complete street/tole, ward number, or nearby landmark.';
  } else if (/\bindia\b|\bmumbai\b|\bdelhi\b|\bbangalore\b|\bkolkata\b/i.test(trimmedAddress)) {
    errors.address = 'Delivery is available strictly within Nepal. We cannot ship to India.';
  }

  if (!trimmedDistrict) {
    errors.cityDistrict = 'Please select your city or district in Nepal.';
  }

  if (!input.productId.trim()) {
    errors.productId = 'Please select a watch product.';
  }

  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 10) {
    errors.quantity = 'Quantity must be between 1 and 10.';
  }

  return errors;
}

export function encodeFormUrlEncoded(data: Record<string, string | number>): string {
  return Object.entries(data)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

export function isValidConfiguredWhatsApp(raw: string): boolean {
  if (!raw || raw.includes('[') || raw.includes(']')) {
    return false;
  }
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function buildWhatsAppOrderUrl(
  whatsappNumber: string,
  payload?: Partial<CodOrderPayload>,
  storeNameOverride?: string,
): string | null {
  if (!isValidConfiguredWhatsApp(whatsappNumber)) {
    return null;
  }
  const activeStoreName = storeNameOverride?.trim() || storeConfig.storeName;
  const digits = whatsappNumber.replace(/\D/g, '');
  const subtotal =
    payload && payload.unitPriceNpr && payload.quantity
      ? payload.unitPriceNpr * payload.quantity
      : undefined;

  const lines = payload
    ? [
        `Hello ${activeStoreName}, I would like to place / confirm a Cash on Delivery watch order in Nepal.`,
        payload.orderReference ? `Order Ref: ${payload.orderReference}` : null,
        payload.productSummary ? `Product: ${payload.productSummary}` : null,
        payload.variantName && !payload.productSummary?.includes(payload.variantName)
          ? `Variation: ${payload.variantName}`
          : null,
        payload.quantity ? `Quantity: ${payload.quantity}` : null,
        payload.unitPriceNpr ? `Unit Price: ${formatNpr(payload.unitPriceNpr)}` : null,
        subtotal ? `Subtotal: ${formatNpr(subtotal)}` : null,
        typeof payload.deliveryFeeNpr === 'number'
          ? `Delivery Fee (${isKathmanduValley(payload.cityDistrict || '') ? 'Kathmandu Valley' : 'Outside Valley'}): ${formatNpr(payload.deliveryFeeNpr)}`
          : null,
        payload.orderTotalNpr ? `Total (COD): ${formatNpr(payload.orderTotalNpr)}` : null,
        `Payment: Cash on Delivery (Nepal Only)`,
        payload.customerName ? `Name: ${payload.customerName}` : null,
        payload.phone ? `Phone: ${payload.phone}` : null,
        payload.cityDistrict ? `City / District: ${payload.cityDistrict}` : null,
        payload.address ? `Delivery Address: ${payload.address}` : null,
        payload.notes ? `Note: ${payload.notes}` : null,
      ].filter(Boolean)
    : [`Hello ${activeStoreName}, I have a question about a watch order in Nepal.`];

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function isValidConfiguredUrl(raw: string): boolean {
  if (!raw || raw.includes('[') || raw.includes(']')) {
    return false;
  }
  return /^https?:\/\/.+/i.test(raw.trim());
}

export async function submitCodOrder(
  payload: CodOrderPayload,
  options?: {
    customEndpoint?: string;
    formName?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<OrderSubmissionResult> {
  const fetchFn = options?.fetchImpl || fetch;
  const customEndpoint = (options?.customEndpoint ?? storeConfig.orderBackend.customEndpoint).trim();
  const formName = options?.formName || storeConfig.orderBackend.netlifyFormName;

  if (customEndpoint) {
    try {
      const response = await fetchFn(customEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return {
          success: false,
          orderReference: payload.orderReference,
          submittedAt: payload.submittedAt,
          mode: 'custom-endpoint',
          reason: 'server_rejected',
          message: `The order server returned an error (HTTP ${response.status}). Your order was not confirmed yet. Please try again or contact us on WhatsApp.`,
        };
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const body = await response.json().catch(() => ({}));
        if (body && (body.ok === false || body.success === false)) {
          return {
            success: false,
            orderReference: payload.orderReference,
            submittedAt: payload.submittedAt,
            mode: 'custom-endpoint',
            reason: 'server_rejected',
            message:
              typeof body.message === 'string'
                ? body.message
                : 'The order server declined this submission. Please verify your details and try again.',
          };
        }
      }

      return {
        success: true,
        orderReference: payload.orderReference,
        submittedAt: payload.submittedAt,
        mode: 'custom-endpoint',
        message: 'Your Cash on Delivery order has been received.',
      };
    } catch {
      return {
        success: false,
        orderReference: payload.orderReference,
        submittedAt: payload.submittedAt,
        mode: 'custom-endpoint',
        reason: 'network_error',
        message:
          'Unable to reach the order server right now. Your order was not saved yet. Please check your connection or message us on WhatsApp.',
      };
    }
  }

  // Primary free-tier backend: Netlify Forms ("cod-order")
  try {
    const encoded = encodeFormUrlEncoded({
      'form-name': formName,
      'bot-field': '',
      ...payload,
    });

    const response = await fetchFn('/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: encoded,
    });

    if (response.status === 404 || response.status === 405) {
      return {
        success: false,
        orderReference: payload.orderReference,
        submittedAt: payload.submittedAt,
        mode: 'netlify-forms',
        reason: 'preview_backend_unavailable',
        message:
          'Automated order saving (Netlify Forms) is not active in this local preview environment. Deploy to Netlify to capture orders automatically, or send your order details via WhatsApp below.',
      };
    }

    if (!response.ok) {
      return {
        success: false,
        orderReference: payload.orderReference,
        submittedAt: payload.submittedAt,
        mode: 'netlify-forms',
        reason: 'server_rejected',
        message: `Order submission failed (HTTP ${response.status}). Please try again or contact us on WhatsApp.`,
      };
    }

    const netlifyRequestId = response.headers.get('x-nf-request-id');
    const contentType = response.headers.get('content-type') || '';

    // Distinguish genuine Netlify Forms acceptance from a local Vite SPA server
    // echoing index.html back for POST /.
    if (!netlifyRequestId && contentType.includes('text/html')) {
      const text = await response.text().catch(() => '');
      const looksLikeSpaShell = text.includes('id="root"') || text.includes('/src/main.tsx');
      if (looksLikeSpaShell) {
        return {
          success: false,
          orderReference: payload.orderReference,
          submittedAt: payload.submittedAt,
          mode: 'netlify-forms',
          reason: 'preview_backend_unavailable',
          message:
            'Automated order saving (Netlify Forms) is not active in this preview environment. Once deployed to Netlify, orders will be saved directly to your Netlify Forms dashboard.',
        };
      }
    }

    return {
      success: true,
      orderReference: payload.orderReference,
      submittedAt: payload.submittedAt,
      mode: 'netlify-forms',
      message: 'Your Cash on Delivery order has been saved and is awaiting confirmation.',
    };
  } catch {
    return {
      success: false,
      orderReference: payload.orderReference,
      submittedAt: payload.submittedAt,
      mode: 'netlify-forms',
      reason: 'network_error',
      message:
        'Could not submit your order due to a network error. Please verify your internet connection or send your order directly via WhatsApp.',
    };
  }
}
