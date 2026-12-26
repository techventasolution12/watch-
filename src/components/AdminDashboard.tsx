import { useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import {
  Download,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { type WatchProduct } from '../config/storeConfig';
import {
  auth,
  buildFirestoreQuotaUrl,
  isQuotaExceededError,
  parseFirestoreErrorMessage,
} from '../lib/firebase';
import { formatNpr } from '../utils/order';
import {
  createProductRecord,
  deleteProductRecord,
  importStarterWatch,
  subscribeAdminProducts,
  toggleProductFlags,
  updateProductRecord,
} from '../utils/productService';
import {
  createEmptyProductDraft,
  productToDraft,
  type ProductDraft,
} from '../utils/productValidation';
import {
  subscribeAdminOrders,
  updateOrderStatus,
  type OrderStatus,
  type StoredCodOrder,
} from '../utils/orderService';
import { saveStoreSettings } from '../utils/storeSettingsService';
import { type StoreSettings } from '../utils/storeSettingsValidation';
import { AdminOrdersView } from './AdminOrdersView';
import { ProductEditor } from './ProductEditor';
import { SafeImage } from './SafeImage';
import { StoreSettingsEditor } from './StoreSettingsEditor';

interface AdminDashboardProps {
  user: User;
  storeSettings: StoreSettings;
  onBackToStore: () => void;
}

type AdminTab = 'watches' | 'orders' | 'settings';

export function AdminDashboard({ user, storeSettings, onBackToStore }: AdminDashboardProps) {
  const [products, setProducts] = useState<WatchProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('watches');
  const [orders, setOrders] = useState<StoredCodOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<ProductDraft | null>(null);
  const [editingIsNew, setEditingIsNew] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importingStarter, setImportingStarter] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setIsQuotaError(false);

    const unsubscribe = subscribeAdminProducts(
      (list) => {
        setProducts(list);
        setLoading(false);
      },
      (err) => {
        setIsQuotaError(isQuotaExceededError(err));
        setError(parseFirestoreErrorMessage(err));
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [user.uid]);

  useEffect(() => {
    setOrdersLoading(true);
    setOrdersError(null);

    const unsubscribe = subscribeAdminOrders(
      (list) => {
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        setOrdersError(parseFirestoreErrorMessage(err));
        setOrdersLoading(false);
      },
    );

    return unsubscribe;
  }, [user.uid]);

  const showTransientNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 4000);
  };

  const handleSave = async (draft: ProductDraft) => {
    setError(null);
    if (editingIsNew) {
      await createProductRecord(draft, user.uid);
      showTransientNotice(`Added "${draft.name}" to your watch catalog.`);
    } else {
      await updateProductRecord(draft, user.uid);
      showTransientNotice(`Saved changes to "${draft.name}". Live storefront updated.`);
    }
    setEditingDraft(null);
  };

  const handleSaveSettings = async (nextSettings: StoreSettings) => {
    setError(null);
    setIsQuotaError(false);
    try {
      await saveStoreSettings(nextSettings, user.uid);
      showTransientNotice('Store settings saved. Your live storefront has been updated.');
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      setError(parseFirestoreErrorMessage(err));
      throw err;
    }
  };

  const handleUpdateOrder = async (orderReference: string, status: OrderStatus, notes: string) => {
    setError(null);
    setIsQuotaError(false);
    try {
      await updateOrderStatus(orderReference, status, notes);
      showTransientNotice(`Order ${orderReference} updated to ${status}.`);
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      const msg = parseFirestoreErrorMessage(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const handleToggleActive = async (product: WatchProduct) => {
    setBusyId(product.id);
    setError(null);
    try {
      const next = !(product.active !== false);
      await toggleProductFlags(product.id, { active: next }, user.uid);
      showTransientNotice(
        next
          ? `"${product.name}" is now visible on the storefront.`
          : `"${product.name}" is now hidden from visitors.`,
      );
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStock = async (product: WatchProduct) => {
    setBusyId(product.id);
    setError(null);
    try {
      const next = !product.inStock;
      await toggleProductFlags(product.id, { inStock: next }, user.uid);
      showTransientNotice(
        next ? `"${product.name}" marked In Stock.` : `"${product.name}" marked Out of Stock.`,
      );
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product: WatchProduct) => {
    setBusyId(product.id);
    setError(null);
    try {
      await deleteProductRecord(product.id);
      setConfirmDeleteId(null);
      showTransientNotice(`Deleted "${product.name}" from your catalog.`);
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleImportStarter = async () => {
    setImportingStarter(true);
    setError(null);
    try {
      await importStarterWatch(user.uid);
      showTransientNotice('Starter sample watch imported into Firestore. You can edit it now.');
    } catch (err) {
      setIsQuotaError(isQuotaExceededError(err));
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setImportingStarter(false);
    }
  };

  const liveCount = products.filter((p) => p.active !== false).length;
  const hiddenCount = products.filter((p) => p.active === false).length;
  const outOfStockCount = products.filter((p) => !p.inStock).length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Top Admin Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E2DC] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
            Product Management Dashboard
          </p>
          <h1 className="font-display mt-1 text-3xl font-medium text-[#111110] sm:text-4xl">
            Watch Catalog Admin
          </h1>
          <p className="mt-1 text-xs text-[#5C5A55]">Signed in as {user.email}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#D6D3CB] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Live Store</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#111110] bg-transparent px-4 text-xs font-medium text-[#111110] hover:bg-[#111110] hover:text-[#FAFAF9]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 border border-[#8E3535]/30 bg-[#FDF4F4] px-5 py-4 text-xs leading-relaxed text-[#6F2222]"
        >
          <p>{error}</p>
          {isQuotaError && (
            <p className="mt-2">
              View usage:{' '}
              <a
                href={buildFirestoreQuotaUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Open Firebase Database Usage
              </a>
            </p>
          )}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-6 border border-[#1E5C3A]/30 bg-[#F3F8F5] px-5 py-3.5 text-xs font-medium text-[#18482E]"
        >
          {notice}
        </div>
      )}

      {/* Section Tabs: Watches, Orders, Store Settings */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-b border-[#E4E2DC]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'watches'}
          onClick={() => setActiveTab('watches')}
          className={`min-h-[44px] cursor-pointer border-b-2 pb-2 text-sm font-medium transition-colors ${
            activeTab === 'watches'
              ? 'border-[#111110] text-[#111110]'
              : 'border-transparent text-[#5C5A55] hover:text-[#111110]'
          }`}
        >
          Watches ({products.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders'}
          onClick={() => {
            setEditingDraft(null);
            setActiveTab('orders');
          }}
          className={`min-h-[44px] cursor-pointer border-b-2 pb-2 text-sm font-medium transition-colors tabular-nums ${
            activeTab === 'orders'
              ? 'border-[#111110] text-[#111110]'
              : 'border-transparent text-[#5C5A55] hover:text-[#111110]'
          }`}
        >
          Orders ({orders.length}
          {pendingOrdersCount > 0 ? ` · ${pendingOrdersCount} new` : ''})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => {
            setEditingDraft(null);
            setActiveTab('settings');
          }}
          className={`min-h-[44px] cursor-pointer border-b-2 pb-2 text-sm font-medium transition-colors ${
            activeTab === 'settings'
              ? 'border-[#111110] text-[#111110]'
              : 'border-transparent text-[#5C5A55] hover:text-[#111110]'
          }`}
        >
          Store Settings &amp; Content
        </button>
      </div>

      {activeTab === 'orders' ? (
        <div className="mt-8">
          <AdminOrdersView
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onUpdateOrder={handleUpdateOrder}
          />
        </div>
      ) : activeTab === 'settings' ? (
        <div className="mt-8">
          <StoreSettingsEditor currentSettings={storeSettings} onSave={handleSaveSettings} />
        </div>
      ) : editingDraft ? (
        <div className="mt-8">
          <ProductEditor
            initialDraft={editingDraft}
            isNew={editingIsNew}
            onSave={handleSave}
            onCancel={() => setEditingDraft(null)}
          />
        </div>
      ) : (
        <>
          {/* Compact Metrics */}
          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
              <dt className="text-[11px] font-medium text-[#5C5A55]">Total Watches</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">
                {products.length}
              </dd>
            </div>
            <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
              <dt className="text-[11px] font-medium text-[#5C5A55]">Live on Store</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">
                {liveCount}
              </dd>
            </div>
            <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
              <dt className="text-[11px] font-medium text-[#5C5A55]">Hidden Drafts</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">
                {hiddenCount}
              </dd>
            </div>
            <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-4">
              <dt className="text-[11px] font-medium text-[#5C5A55]">Out of Stock</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#111110] tabular-nums">
                {outOfStockCount}
              </dd>
            </div>
          </dl>

          {/* COD Orders Privacy Note */}
          <div className="mt-6 border border-[#E4E2DC] bg-[#F5F4F0] px-5 py-4 text-xs leading-relaxed text-[#4C4A46]">
            <strong className="font-semibold text-[#111110]">Customer COD Orders:</strong> Submitted
            orders are saved privately in Firestore under the{' '}
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className="cursor-pointer font-semibold text-[#111110] underline underline-offset-4 hover:text-[#5C5A55]"
            >
              Orders tab ({orders.length})
            </button>
            . Only verified administrator accounts can view customer names, phone numbers, and
            delivery addresses.
          </div>

          {/* Action Toolbar */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-medium text-[#111110]">Your Watches</h2>
            <div className="flex flex-wrap gap-2.5">
              {products.length === 0 && !loading && (
                <button
                  type="button"
                  onClick={handleImportStarter}
                  disabled={importingStarter}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#111110] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{importingStarter ? 'Importing…' : 'Import Starter Watch'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingDraft(createEmptyProductDraft());
                  setEditingIsNew(true);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 bg-[#111110] px-5 text-xs font-semibold text-[#FAFAF9] hover:bg-[#2A2A27]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add New Watch</span>
              </button>
            </div>
          </div>

          {/* Catalog List */}
          {loading ? (
            <div className="mt-6 border border-[#E4E2DC] bg-[#FFFFFF] p-12 text-center text-sm text-[#5C5A55]">
              Loading watch catalog from Firestore…
            </div>
          ) : products.length === 0 ? (
            <div className="mt-6 border border-[#E4E2DC] bg-[#FFFFFF] p-12 text-center">
              <h3 className="font-display text-2xl font-medium text-[#111110]">
                Your database catalog is empty
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5C5A55]">
                Click &ldquo;Import Starter Watch&rdquo; to copy the current sample watch into
                Firestore so you can replace its photos, video, price, and description — or add a
                new watch from scratch.
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-[#E4E2DC] border border-[#E4E2DC] bg-[#FFFFFF]">
              {products.map((product) => {
                const isLive = product.active !== false;
                const isBusy = busyId === product.id;
                const confirmingDelete = confirmDeleteId === product.id;

                return (
                  <li key={product.id} className="p-5">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <SafeImage
                          src={product.images[0]?.src || ''}
                          alt={product.images[0]?.alt || product.name}
                          containerClassName="relative h-20 w-24 shrink-0 overflow-hidden border border-[#E4E2DC] bg-[#F2F1EE]"
                          className="h-full w-full object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5C5A55]">
                            <span className={isLive ? 'font-semibold text-[#18482E]' : 'text-[#7A591B]'}>
                              {isLive ? 'Live' : 'Hidden Draft'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                product.inStock ? 'text-[#111110]' : 'font-semibold text-[#6F2222]'
                              }
                            >
                              {product.inStock ? 'In Stock' : 'Out of Stock'}
                            </span>
                            {product.isFeatured && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Featured</span>
                              </>
                            )}
                            {product.videoUrl && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Video</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 truncate text-base font-semibold text-[#111110]">
                            {product.name}
                          </h3>
                          <p className="mt-0.5 text-sm font-semibold text-[#111110] tabular-nums">
                            {formatNpr(product.priceNpr)}{' '}
                            <span className="text-xs font-normal text-[#5C5A55]">
                              · SKU: {product.sku} · {product.variants.length} variant(s)
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDraft(productToDraft(product));
                            setEditingIsNew(false);
                          }}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#111110] px-3.5 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(product)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#D6D3CB] px-3 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-50"
                        >
                          {isLive ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Publish</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStock(product)}
                          className="min-h-[38px] cursor-pointer border border-[#D6D3CB] px-3 text-xs font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-50"
                        >
                          {product.inStock ? 'Mark Out of Stock' : 'Mark In Stock'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setConfirmDeleteId(confirmingDelete ? null : product.id)
                          }
                          aria-label={`Delete ${product.name}`}
                          className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center border border-[#D6D3CB] text-[#6F2222] hover:bg-[#FDF4F4] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {confirmingDelete && (
                      <div className="mt-4 flex flex-col items-start justify-between gap-3 border border-[#8E3535]/30 bg-[#FDF4F4] px-4 py-3 text-xs text-[#6F2222] sm:flex-row sm:items-center">
                        <span>
                          Permanently delete <strong>{product.name}</strong> from your store
                          database?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] cursor-pointer border border-[#D6D3CB] bg-[#FFFFFF] px-3 font-medium text-[#111110]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(product)}
                            className="min-h-[34px] cursor-pointer bg-[#8E2A2A] px-3 font-semibold text-[#FFFFFF] hover:bg-[#6F2222] disabled:opacity-60"
                          >
                            {isBusy ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
