import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getDefaultStoreSettings,
  mergeStoreSettings,
  validateStoreSettings,
  type StoreSettings,
} from './storeSettingsValidation';

const SETTINGS_COLLECTION = 'settings';
const SETTINGS_DOC_ID = 'store';
const SETTINGS_PATH = `${SETTINGS_COLLECTION}/${SETTINGS_DOC_ID}`;

/**
 * Public real-time listener for the singleton /settings/store document.
 * Falls back cleanly to static defaults when the document has not been created yet.
 */
export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(getDefaultStoreSettings());
        return;
      }
      onData(mergeStoreSettings(snapshot.data()));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, SETTINGS_PATH);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function saveStoreSettings(draft: StoreSettings, uid: string): Promise<StoreSettings> {
  const validation = validateStoreSettings(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.errors[0] || 'Please fix validation errors before saving settings.');
  }
  const clean = validation.normalized;

  try {
    await setDoc(doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID), {
      storeName: clean.storeName,
      tagline: clean.tagline,
      heroHeadline: clean.heroHeadline,
      heroSupportingText: clean.heroSupportingText,
      heroPrimaryCta: clean.heroPrimaryCta,
      heroSecondaryCta: clean.heroSecondaryCta,
      heroImage: clean.heroImage,
      heroImageAlt: clean.heroImageAlt,
      whatsappNumber: clean.whatsappNumber,
      displayPhone: clean.displayPhone,
      email: clean.email,
      facebookUrl: clean.facebookUrl,
      instagramUrl: clean.instagramUrl,
      serviceArea: clean.serviceArea,
      insideValleyFeeNpr: clean.insideValleyFeeNpr,
      outsideValleyFeeNpr: clean.outsideValleyFeeNpr,
      reviews: clean.reviews,
      faqs: clean.faqs,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SETTINGS_PATH);
  }
}
