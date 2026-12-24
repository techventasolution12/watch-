import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { type CartItem, getCartSubtotal } from '../utils/cart';
import { formatNpr } from '../utils/order';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, variantId: string, quantity: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) {
    return null;
  }

  const subtotal = getCartSubtotal(items);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div
        className="absolute inset-0 bg-[#111110]/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-drawer-in relative flex h-full w-full max-w-md flex-col border-l border-[#E4E2DC] bg-[#FAFAF9] shadow-2xl">
        <div className="flex h-16 items-center justify-between border-b border-[#E4E2DC] px-6">
          <h2 id="cart-drawer-title" className="font-display text-2xl font-medium text-[#111110]">
            Shopping Bag
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 stroke-[1.2] text-[#857863]" aria-hidden="true" />
              <p className="mt-4 font-display text-2xl font-medium text-[#111110]">
                Your bag is empty
              </p>
              <p className="mt-2 max-w-xs text-sm text-[#5C5A55]">
                Explore our featured watch listing to add an item for Cash on Delivery in Nepal.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 min-h-[44px] cursor-pointer border border-[#111110] px-6 text-xs font-semibold text-[#111110] hover:bg-[#111110] hover:text-[#FAFAF9]"
              >
                Continue Browsing
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E2DC]">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variantId}`} className="flex gap-4 py-5 first:pt-0">
                  <SafeImage
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    maxWidth={240}
                    sizes="96px"
                    containerClassName="relative h-24 w-24 shrink-0 overflow-hidden border border-[#E4E2DC] bg-[#F2F1EE]"
                    className="h-full w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#111110]">{item.productName}</p>
                        <p className="mt-0.5 text-xs text-[#5C5A55]">{item.variantName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.variantId)}
                        aria-label={`Remove ${item.productName} (${item.variantName})`}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-[#5C5A55] hover:text-[#111110]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="inline-flex items-center border border-[#D6D3CB] bg-[#FFFFFF]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.productName}`}
                          onClick={() =>
                            onUpdateQuantity(item.productId, item.variantId, item.quantity - 1)
                          }
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.productName}`}
                          onClick={() =>
                            onUpdateQuantity(item.productId, item.variantId, item.quantity + 1)
                          }
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="text-sm font-semibold text-[#111110] tabular-nums">
                        {formatNpr(item.unitPriceNpr * item.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E4E2DC] bg-[#FFFFFF] px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5C5A55]">Subtotal</span>
              <span className="text-base font-semibold text-[#111110] tabular-nums">
                {formatNpr(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5C5A55]">
              Delivery fee is calculated based on your Nepal district at checkout.
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 min-h-[48px] w-full cursor-pointer bg-[#111110] px-6 text-sm font-semibold text-[#FAFAF9] transition-colors hover:bg-[#2A2A27]"
            >
              Proceed to Cash on Delivery Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
