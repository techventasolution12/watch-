import { useMemo, useState } from 'react';
import { Check, MessageCircle, Phone, Search } from 'lucide-react';
import { formatNpr } from '../utils/order';
import {
  ORDER_CONSTRAINTS,
  ORDER_STATUSES,
  type OrderStatus,
  type StoredCodOrder,
} from '../utils/orderService';

interface AdminOrdersViewProps {
  orders: StoredCodOrder[];
  loading: boolean;
  error: string | null;
  onUpdateOrder: (orderReference: string, status: OrderStatus, notes: string) => Promise<void>;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const STATUS_TEXT_CLASS: Record<OrderStatus, string> = {
  pending: 'text-[#7A591B]',
  confirmed: 'text-[#1D4E89]',
  dispatched: 'text-[#4B3B78]',
  delivered: 'text-[#18482E]',
  cancelled: 'text-[#6F2222]',
};

function formatOrderDate(ms: number): string {
  if (!ms) {
    return 'Just now';
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

function buildCustomerWhatsAppUrl(order: StoredCodOrder): string | null {
  const digits = order.phone.replace(/\D/g, '');
  if (digits.length < 7) {
    return null;
  }
  const normalized = digits.length === 10 && /^(97|98)/.test(digits) ? `977${digits}` : digits;
  const text = encodeURIComponent(
    `Hello ${order.customerName}, regarding your Cash on Delivery order ${order.orderReference} (${order.productSummary} — ${order.variantName}, Qty ${order.quantity}, Total ${formatNpr(order.orderTotalNpr)}). We are calling to confirm availability and delivery to ${order.cityDistrict}.`,
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

interface OrderRowProps {
  order: StoredCodOrder;
  onUpdateOrder: (orderReference: string, status: OrderStatus, notes: string) => Promise<void>;
}

function OrderRow({ order, onUpdateOrder }: OrderRowProps) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [notes, setNotes] = useState<string>(order.notes);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  const isDirty = status !== order.status || notes.trim() !== order.notes.trim();
  const waUrl = buildCustomerWhatsAppUrl(order);
  const telDigits = order.phone.replace(/[^\d+]/g, '');

  const handleSave = async () => {
    setSaving(true);
    setRowError(null);
    setSavedNotice(false);
    try {
      await onUpdateOrder(order.orderReference, status, notes);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setRowError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Order & Customer Details */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5A55]">
            <span className="font-mono font-semibold text-[#111110]">{order.orderReference}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold uppercase tracking-wide ${STATUS_TEXT_CLASS[order.status]}`}>
              {STATUS_LABELS[order.status]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatOrderDate(order.createdAtMs)}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-[#5C5A55] uppercase">
                Customer
              </p>
              <p className="mt-1 text-sm font-semibold text-[#111110]">{order.customerName}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                {telDigits ? (
                  <a
                    href={`tel:${telDigits}`}
                    className="inline-flex items-center gap-1 font-medium text-[#111110] underline underline-offset-4 hover:text-[#5C5A55]"
                  >
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    <span className="tabular-nums">{order.phone}</span>
                  </a>
                ) : (
                  <span className="text-[#111110] tabular-nums">{order.phone}</span>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#18482E] underline underline-offset-4 hover:opacity-80"
                  >
                    <MessageCircle className="h-3 w-3" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4C4A46]">
                {order.address}
                {order.cityDistrict ? ` · ${order.cityDistrict}` : ''}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium tracking-wide text-[#5C5A55] uppercase">
                Timepiece &amp; Value
              </p>
              <p className="mt-1 text-sm font-semibold text-[#111110]">{order.productSummary}</p>
              <p className="mt-0.5 text-xs text-[#4C4A46]">
                Variant: {order.variantName} · Qty: <strong className="tabular-nums">{order.quantity}</strong>
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#111110] tabular-nums">
                {formatNpr(order.orderTotalNpr)}{' '}
                <span className="text-xs font-normal text-[#5C5A55]">
                  ({formatNpr(order.unitPriceNpr)} × {order.quantity}
                  {order.deliveryFeeNpr > 0 ? ` + ${formatNpr(order.deliveryFeeNpr)} delivery` : ' · Free delivery'})
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#5C5A55]">{order.paymentMethod}</p>
            </div>
          </div>
        </div>

        {/* Status & Notes Controls */}
        <div className="w-full shrink-0 border-t border-[#E4E2DC] pt-4 lg:w-80 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
          <div className="space-y-3">
            <div>
              <label
                htmlFor={`order-status-${order.orderReference}`}
                className="block text-[11px] font-semibold tracking-wide text-[#111110] uppercase"
              >
                Order Status
              </label>
              <select
                id={`order-status-${order.orderReference}`}
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                disabled={saving}
                className="mt-1 min-h-[40px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3 text-xs font-medium text-[#111110] focus:border-[#111110] focus:outline-none disabled:opacity-60"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`order-notes-${order.orderReference}`}
                className="block text-[11px] font-semibold tracking-wide text-[#111110] uppercase"
              >
                Delivery / Internal Note
              </label>
              <textarea
                id={`order-notes-${order.orderReference}`}
                rows={2}
                value={notes}
                maxLength={ORDER_CONSTRAINTS.MAX_NOTES_LENGTH}
                onChange={(e) => setNotes(e.target.value)}
                disabled={saving}
                placeholder="Landmark, call outcome, courier tracking…"
                className="mt-1 w-full border border-[#D6D3CB] bg-[#FAFAF9] p-2.5 text-xs text-[#111110] placeholder:text-[#8E8A80] focus:border-[#111110] focus:outline-none disabled:opacity-60"
              />
            </div>

            {rowError && (
              <p role="alert" className="text-[11px] text-[#6F2222]">
                {rowError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !isDirty}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 bg-[#111110] px-4 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? 'Saving…' : 'Save Update'}
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#18482E]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export function AdminOrdersView({
  orders,
  loading,
  error,
  onUpdateOrder,
}: AdminOrdersViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => {
    const result: Record<'all' | OrderStatus, number> = {
      all: orders.length,
      pending: 0,
      confirmed: 0,
      dispatched: 0,
      delivered: 0,
      cancelled: 0,
    };
    let activeValueNpr = 0;
    for (const order of orders) {
      result[order.status] += 1;
      if (order.status !== 'cancelled') {
        activeValueNpr += order.orderTotalNpr;
      }
    }
    return { ...result, activeValueNpr };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (filterStatus !== 'all' && order.status !== filterStatus) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        order.orderReference.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.cityDistrict.toLowerCase().includes(q) ||
        order.address.toLowerCase().includes(q) ||
        order.productSummary.toLowerCase().includes(q) ||
        order.variantName.toLowerCase().includes(q)
      );
    });
  }, [orders, filterStatus, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Compact Metrics */}
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
          <dt className="text-[11px] font-medium text-[#5C5A55]">Total Orders</dt>
          <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">{counts.all}</dd>
        </div>
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
          <dt className="text-[11px] font-medium text-[#5C5A55]">Pending Calls</dt>
          <dd className="mt-1 text-2xl font-semibold text-[#7A591B] tabular-nums">
            {counts.pending}
          </dd>
        </div>
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
          <dt className="text-[11px] font-medium text-[#5C5A55]">Confirmed / On Way</dt>
          <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">
            {counts.confirmed + counts.dispatched}
          </dd>
        </div>
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
          <dt className="text-[11px] font-medium text-[#5C5A55]">Active COD Value</dt>
          <dd className="mt-1 text-xl font-semibold text-[#111110] tabular-nums sm:text-2xl">
            {formatNpr(counts.activeValueNpr)}
          </dd>
        </div>
      </dl>

      {/* Verification Reminder */}
      <div className="border border-[#E4E2DC] bg-[#F5F4F0] px-5 py-3.5 text-xs leading-relaxed text-[#4C4A46]">
        <strong className="font-semibold text-[#111110]">Before dispatching:</strong> Confirm the
        real catalog price, strap variant, stock, and delivery landmark with the customer by phone
        or WhatsApp. Orders are private to verified administrators and cannot be deleted from this
        dashboard (mark cancelled orders as <em>Cancelled</em> to preserve records).
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter orders by status">
          {(['all', ...ORDER_STATUSES] as const).map((statusKey) => {
            const active = filterStatus === statusKey;
            const label = statusKey === 'all' ? 'All' : STATUS_LABELS[statusKey];
            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => setFilterStatus(statusKey)}
                className={`min-h-[38px] cursor-pointer border px-3 text-xs font-medium transition-colors tabular-nums ${
                  active
                    ? 'border-[#111110] bg-[#111110] text-[#FAFAF9]'
                    : 'border-[#D6D3CB] bg-[#FFFFFF] text-[#111110] hover:bg-[#F2F1EE]'
                }`}
              >
                {label} ({counts[statusKey]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8A80]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, phone, ref…"
            aria-label="Search orders"
            className="min-h-[38px] w-full border border-[#D6D3CB] bg-[#FFFFFF] pr-3 pl-9 text-xs text-[#111110] placeholder:text-[#8E8A80] focus:border-[#111110] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[#8E3535]/30 bg-[#FDF4F4] px-5 py-4 text-xs text-[#6F2222]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-12 text-center text-sm text-[#5C5A55]">
          Loading customer COD orders from Firestore…
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-12 text-center">
          <h3 className="font-display text-2xl font-medium text-[#111110]">
            {orders.length === 0 ? 'No COD orders yet' : 'No matching orders'}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5C5A55]">
            {orders.length === 0
              ? 'When customers submit the Cash on Delivery order form on your storefront, orders will appear here privately in real time.'
              : 'Try clearing your search text or selecting a different order status filter.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E4E2DC] border border-[#E4E2DC] bg-[#FFFFFF]">
          {filteredOrders.map((order) => (
            <OrderRow
              key={`${order.orderReference}-${order.status}-${order.notes}`}
              order={order}
              onUpdateOrder={onUpdateOrder}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
