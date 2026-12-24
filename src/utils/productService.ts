import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { storeConfig, type WatchProduct } from '../config/storeConfig';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { productToDraft, validateProductDraft, type ProductDraft } from './productValidation';

const PRODUCTS_COLLECTION = 'products';

function sortProducts(list: WatchProduct[]): WatchProduct[] {
  return [...list].sort((a, b) => {
    const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
    if (featDiff !== 0) {
      return featDiff;
    }
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });
}

function mapDocToWatchProduct(docId: string, data: DocumentData): WatchProduct {
  const updatedAt = data.updatedAt as Timestamp | undefined;
  const updatedAtMs = updatedAt && typeof updatedAt.toMillis === 'function' ? updatedAt.toMillis() : 0;

  return {
    id: typeof data.id === 'string' ? data.id : docId,
    sku: typeof data.sku === 'string' ? data.sku : '',
    name: typeof data.name === 'string' ? data.name : '',
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    shortDescription: typeof data.shortDescription === 'string' ? data.shortDescription : '',
    fullDescription: typeof data.fullDescription === 'string' ? data.fullDescription : '',
    priceNpr: typeof data.priceNpr === 'number' ? data.priceNpr : 0,
    active: data.active === true,
    inStock: data.inStock === true,
    isFeatured: data.isFeatured === true,
    isSampleListing: data.isSampleListing === true,
    badgeText: typeof data.badgeText === 'string' ? data.badgeText : '',
    videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : '',
    images: Array.isArray(data.images) ? data.images : [],
    variants: Array.isArray(data.variants) ? data.variants : [],
    specifications: Array.isArray(data.specifications) ? data.specifications : [],
    warrantyNote: typeof data.warrantyNote === 'string' ? data.warrantyNote : '',
    deliveryNote: typeof data.deliveryNote === 'string' ? data.deliveryNote : '',
    updatedAtMs,
  };
}

/**
 * Public storefront listener — strictly filters active == true to match firestore.rules.
 */
export function subscribePublicProducts(
  onData: (products: WatchProduct[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, PRODUCTS_COLLECTION),
    where('active', '==', true),
    limit(50),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((snap) => mapDocToWatchProduct(snap.id, snap.data()));
      onData(sortProducts(rows));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

/**
 * Admin dashboard listener — fetches both active watches and hidden drafts.
 * Caller MUST gate this subscription on verified admin authentication.
 */
export function subscribeAdminProducts(
  onData: (products: WatchProduct[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, PRODUCTS_COLLECTION), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((snap) => mapDocToWatchProduct(snap.id, snap.data()));
      onData(sortProducts(rows));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function createProductRecord(draft: ProductDraft, uid: string): Promise<void> {
  const validation = validateProductDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.errors[0] || 'Please fix validation errors before saving.');
  }
  const clean = validation.normalized;
  const path = `${PRODUCTS_COLLECTION}/${clean.id}`;

  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, clean.id), {
      id: clean.id,
      sku: clean.sku,
      name: clean.name,
      subtitle: clean.subtitle,
      shortDescription: clean.shortDescription,
      fullDescription: clean.fullDescription,
      priceNpr: clean.priceNpr,
      active: clean.active,
      inStock: clean.inStock,
      isFeatured: clean.isFeatured,
      isSampleListing: clean.isSampleListing,
      badgeText: clean.badgeText,
      videoUrl: clean.videoUrl,
      images: clean.images,
      variants: clean.variants,
      specifications: clean.specifications,
      warrantyNote: clean.warrantyNote,
      deliveryNote: clean.deliveryNote,
      updatedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductRecord(draft: ProductDraft, uid: string): Promise<void> {
  const validation = validateProductDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.errors[0] || 'Please fix validation errors before saving.');
  }
  const clean = validation.normalized;
  const path = `${PRODUCTS_COLLECTION}/${clean.id}`;

  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, clean.id), {
      sku: clean.sku,
      name: clean.name,
      subtitle: clean.subtitle,
      shortDescription: clean.shortDescription,
      fullDescription: clean.fullDescription,
      priceNpr: clean.priceNpr,
      active: clean.active,
      inStock: clean.inStock,
      isFeatured: clean.isFeatured,
      isSampleListing: clean.isSampleListing,
      badgeText: clean.badgeText,
      videoUrl: clean.videoUrl,
      images: clean.images,
      variants: clean.variants,
      specifications: clean.specifications,
      warrantyNote: clean.warrantyNote,
      deliveryNote: clean.deliveryNote,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleProductFlags(
  productId: string,
  patch: Partial<Pick<ProductDraft, 'active' | 'inStock' | 'isFeatured'>>,
  uid: string,
): Promise<void> {
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), {
      ...patch,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductRecord(productId: string): Promise<void> {
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit one-click action triggered strictly by a verified admin to copy the
 * starter sample watch listing into Cloud Firestore.
 */
export async function importStarterWatch(uid: string): Promise<void> {
  const starter = storeConfig.featuredWatches[0];
  const draft = productToDraft(starter);
  draft.active = true;
  draft.isFeatured = true;
  draft.videoUrl = '';
  await createProductRecord(draft, uid);
}
