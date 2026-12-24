export interface CartItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  unitPriceNpr: number;
  quantity: number;
  imageSrc: string;
  imageAlt: string;
}

const CART_STORAGE_KEY = 'nepal_watch_store_cart_v1';

export function addCartItem(items: CartItem[], incoming: CartItem): CartItem[] {
  const safeQuantity = Math.max(1, Math.min(10, Math.floor(incoming.quantity)));
  const existingIndex = items.findIndex(
    (item) => item.productId === incoming.productId && item.variantId === incoming.variantId,
  );

  if (existingIndex === -1) {
    return [...items, { ...incoming, quantity: safeQuantity }];
  }

  return items.map((item, idx) =>
    idx === existingIndex
      ? { ...item, quantity: Math.min(10, item.quantity + safeQuantity) }
      : item,
  );
}

export function updateCartQuantity(
  items: CartItem[],
  productId: string,
  variantId: string,
  quantity: number,
): CartItem[] {
  if (quantity <= 0) {
    return removeCartItem(items, productId, variantId);
  }
  const bounded = Math.min(10, Math.floor(quantity));
  return items.map((item) =>
    item.productId === productId && item.variantId === variantId
      ? { ...item, quantity: bounded }
      : item,
  );
}

export function removeCartItem(items: CartItem[], productId: string, variantId: string): CartItem[] {
  return items.filter(
    (item) => !(item.productId === productId && item.variantId === variantId),
  );
}

export function getCartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceNpr * item.quantity, 0);
}

export function loadCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is CartItem =>
        typeof item?.productId === 'string' &&
        typeof item?.variantId === 'string' &&
        typeof item?.unitPriceNpr === 'number' &&
        typeof item?.quantity === 'number' &&
        item.quantity > 0,
    );
  } catch {
    return [];
  }
}

export function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy-mode errors cleanly.
  }
}
