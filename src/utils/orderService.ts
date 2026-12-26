import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, parseFirestoreErrorMessage } from '../lib/firebase';
import type { CodOrderPayload, OrderSubmissionResult } from './order';

export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'dispatched',
  'delivered',
  'cancelled',
] as const;

export const ORDER_CONSTRAINTS = {
  MAX_ID_LENGTH: 80,
  MAX_NAME_LENGTH: 100,
  MAX_PHONE_LENGTH: 25,
  MAX_ADDRESS_LENGTH: 400,
  MAX_DISTRICT_LENGTH: 80,
  MAX_PRODUCT_ID_LENGTH: 80,
  MAX_PRODUCT_SUMMARY_LENGTH: 240,
  MAX_VARIANT_LENGTH: 120,
  MAX_NOTES_LENGTH: 500,
  MAX_SOURCE_PAGE_LENGTH: 500,
  MIN_QUANTITY: 1,
  MAX_QUANTITY: 10,
  MAX_UNIT_PRICE_NPR: 50000000,
  MAX_DELIVERY_FEE_NPR: 100000,
} as const;

export interface StoredCodOrder {
  orderReference: string;
  customerName: string;
  phone: string;
  address: string;
  cityDistrict: string;
  productId: string;
  productSummary: string;
  variantName: string;
  quantity: number;
  unitPriceNpr: number;
  deliveryFeeNpr: number;
  orderTotalNpr: number;
  paymentMethod: 'Cash on Delivery (Nepal Only)';
  notes: string;
  status: OrderStatus;
  sourcePage: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const ORDERS_COLLECTION = 'orders';

function clamp(raw: string, max: number): string {
  return raw.trim().slice(0, max);
}

/**
 * Normalizes a COD order payload to strictly satisfy firebase-blueprint.json & firestore.rules.
 */
export function buildOrderDocumentData(payload: CodOrderPayload) {
  const quantity = Math.max(
    ORDER_CONSTRAINTS.MIN_QUANTITY,
    Math.min(ORDER_CONSTRAINTS.MAX_QUANTITY, Math.round(Number(payload.quantity) || 1)),
  );
  const unitPriceNpr = Math.max(
    0,
    Math.min(ORDER_CONSTRAINTS.MAX_UNIT_PRICE_NPR, Math.round(Number(payload.unitPriceNpr) || 0)),
  );
  const deliveryFeeNpr = Math.max(
    0,
    Math.min(ORDER_CONSTRAINTS.MAX_DELIVERY_FEE_NPR, Math.round(Number(payload.deliveryFeeNpr) || 0)),
  );
  const orderTotalNpr = unitPriceNpr * quantity + deliveryFeeNpr;

  return {
    orderReference: clamp(payload.orderReference, ORDER_CONSTRAINTS.MAX_ID_LENGTH),
    customerName: clamp(payload.customerName, ORDER_CONSTRAINTS.MAX_NAME_LENGTH),
    phone: clamp(payload.phone, ORDER_CONSTRAINTS.MAX_PHONE_LENGTH),
    address: clamp(payload.address, ORDER_CONSTRAINTS.MAX_ADDRESS_LENGTH),
    cityDistrict: clamp(payload.cityDistrict, ORDER_CONSTRAINTS.MAX_DISTRICT_LENGTH),
    productId: clamp(payload.productId, ORDER_CONSTRAINTS.MAX_PRODUCT_ID_LENGTH),
    productSummary: clamp(payload.productSummary, ORDER_CONSTRAINTS.MAX_PRODUCT_SUMMARY_LENGTH),
    variantName: clamp(payload.variantName, ORDER_CONSTRAINTS.MAX_VARIANT_LENGTH),
    quantity,
    unitPriceNpr,
    deliveryFeeNpr,
    orderTotalNpr,
    paymentMethod: 'Cash on Delivery (Nepal Only)' as const,
    notes: clamp(payload.notes || '', ORDER_CONSTRAINTS.MAX_NOTES_LENGTH),
    status: 'pending' as const,
    sourcePage: clamp(payload.sourcePage || '', ORDER_CONSTRAINTS.MAX_SOURCE_PAGE_LENGTH),
  };
}

function mapDocToOrder(docId: string, data: DocumentData): StoredCodOrder {
  const createdAt = data.createdAt as Timestamp | undefined;
  const updatedAt = data.updatedAt as Timestamp | undefined;
  const rawStatus = typeof data.status === 'string' ? data.status : 'pending';
  const status: OrderStatus = (ORDER_STATUSES as readonly string[]).includes(rawStatus)
    ? (rawStatus as OrderStatus)
    : 'pending';

  return {
    orderReference: typeof data.orderReference === 'string' ? data.orderReference : docId,
    customerName: typeof data.customerName === 'string' ? data.customerName : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    address: typeof data.address === 'string' ? data.address : '',
    cityDistrict: typeof data.cityDistrict === 'string' ? data.cityDistrict : '',
    productId: typeof data.productId === 'string' ? data.productId : '',
    productSummary: typeof data.productSummary === 'string' ? data.productSummary : '',
    variantName: typeof data.variantName === 'string' ? data.variantName : '',
    quantity: typeof data.quantity === 'number' ? data.quantity : 1,
    unitPriceNpr: typeof data.unitPriceNpr === 'number' ? data.unitPriceNpr : 0,
    deliveryFeeNpr: typeof data.deliveryFeeNpr === 'number' ? data.deliveryFeeNpr : 0,
    orderTotalNpr: typeof data.orderTotalNpr === 'number' ? data.orderTotalNpr : 0,
    paymentMethod: 'Cash on Delivery (Nepal Only)',
    notes: typeof data.notes === 'string' ? data.notes : '',
    status,
    sourcePage: typeof data.sourcePage === 'string' ? data.sourcePage : '',
    createdAtMs: createdAt && typeof createdAt.toMillis === 'function' ? createdAt.toMillis() : 0,
    updatedAtMs: updatedAt && typeof updatedAt.toMillis === 'function' ? updatedAt.toMillis() : 0,
  };
}

/**
 * Saves a customer Cash on Delivery order directly into Cloud Firestore (/orders/{orderReference}).
 * Write-only for public customers; only verified admins may read or update order status.
 */
export async function submitFirestoreOrder(payload: CodOrderPayload): Promise<OrderSubmissionResult> {
  const data = buildOrderDocumentData(payload);
  const path = `${ORDERS_COLLECTION}/${data.orderReference}`;

  try {
    await setDoc(doc(db, ORDERS_COLLECTION, data.orderReference), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      success: true,
      orderReference: data.orderReference,
      submittedAt: payload.submittedAt,
      mode: 'firestore',
      message:
        'Your Cash on Delivery order has been saved. Our team will confirm availability and delivery by phone or WhatsApp before dispatch.',
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, path);
    } catch (wrapped) {
      return {
        success: false,
        orderReference: data.orderReference,
        submittedAt: payload.submittedAt,
        mode: 'firestore',
        reason: 'server_rejected',
        message: `${parseFirestoreErrorMessage(wrapped)} Please try again or send your order directly on WhatsApp below.`,
      };
    }
  }
}

/**
 * Real-time order inbox for the authenticated Admin Dashboard.
 * Bounded to the 100 most recent orders for quota efficiency.
 */
export function subscribeAdminOrders(
  onData: (orders: StoredCodOrder[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((snap) => mapDocToOrder(snap.id, snap.data())));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

/**
 * Updates only the status and internal notes of an order (other order fields remain immutable).
 */
export async function updateOrderStatus(
  orderReference: string,
  status: OrderStatus,
  notes: string,
): Promise<void> {
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) {
    throw new Error('Invalid order status.');
  }
  const path = `${ORDERS_COLLECTION}/${orderReference}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderReference), {
      status,
      notes: clamp(notes, ORDER_CONSTRAINTS.MAX_NOTES_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
