import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { productApi } from '../api/productApi';
import { categoryApi } from '../api/categoryApi';
import type { AdminProductDto, CategoryDto } from '../types/catalog';

interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

const LOW_STOCK_THRESHOLD = 5;

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

function extractApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    if (data?.message && data.message.trim().length > 0) {
      return data.message;
    }
    if (data?.errors) {
      const firstError = Object.values(data.errors).flat()[0];
      if (firstError) {
        return firstError;
      }
    }
    if (error.response?.status === 403) {
      return 'Δεν έχετε δικαιώματα διαχειριστή για αυτή την ενέργεια.';
    }
    if (error.response?.status === 404) {
      return 'Το προϊόν δεν βρέθηκε.';
    }
  }
  return fallback;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AdminInventoryPage() {
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [brokenThumbnails, setBrokenThumbnails] = useState<Record<string, boolean>>({});

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create / Edit Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductDto | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [formValidationError, setFormValidationError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Debounce αναζήτησης (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Φόρτωση κατηγοριών για το dropdown της φόρμας
  useEffect(() => {
    let isActive = true;

    async function loadCategories() {
      try {
        const data = await categoryApi.getCategories();
        if (isActive) {
          setCategories(data);
          setCategoriesError(null);
        }
      } catch (err) {
        if (isActive) {
          setCategoriesError(
            extractApiError(err, 'Δεν ήταν δυνατή η φόρτωση των κατηγοριών.')
          );
        }
      }
    }

    void loadCategories();

    return () => {
      isActive = false;
    };
  }, []);

  // Φόρτωση προϊόντων αποθήκης
  useEffect(() => {
    let isActive = true;

    async function loadProducts() {
      try {
        const data = await productApi.getAdminProducts(
          debouncedSearch || undefined,
          false
        );
        if (isActive) {
          setProducts(data);
          setLoadError(null);
        }
      } catch (err) {
        if (isActive) {
          setLoadError(
            extractApiError(
              err,
              'Δεν ήταν δυνατή η φόρτωση της αποθήκης προϊόντων. Ελέγξτε τον server.'
            )
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      isActive = false;
    };
  }, [debouncedSearch, reloadTick]);

  function handleRetry() {
    setIsLoading(true);
    setLoadError(null);
    setReloadTick((prev) => prev + 1);
  }

  function openCreateModal() {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setPrice('');
    setStock('0');
    setImageUrl('');
    setCategoryId(categories[0]?.id ?? '');
    setFailedPreviewUrl(null);
    setFormValidationError(null);
    setFormApiError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function openEditModal(product: AdminProductDto) {
    setEditingProduct(product);
    setName(product.name);
    setDescription(product.description ?? '');
    setPrice(String(product.price));
    setStock(String(product.stock));
    setImageUrl(product.imageUrl ?? '');
    setCategoryId(product.categoryId);
    setFailedPreviewUrl(null);
    setFormValidationError(null);
    setFormApiError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function closeFormModal() {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setEditingProduct(null);
    setFormValidationError(null);
    setFormApiError(null);
  }

  function validateForm(): {
    error: string | null;
    parsedPrice: number;
    parsedStock: number;
    trimmedName: string;
    trimmedDescription: string;
    trimmedImageUrl: string;
  } {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const trimmedImageUrl = imageUrl.trim();
    const normalizedPrice = price.trim().replace(',', '.');
    const parsedPrice = Number(normalizedPrice);
    const trimmedStock = stock.trim();
    const parsedStock = Number(trimmedStock);

    if (!trimmedName) {
      return {
        error: 'Το όνομα προϊόντος είναι υποχρεωτικό.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (trimmedName.length > 150) {
      return {
        error: 'Το όνομα προϊόντος δεν μπορεί να υπερβαίνει τους 150 χαρακτήρες.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (trimmedDescription.length > 1000) {
      return {
        error: 'Η περιγραφή δεν μπορεί να υπερβαίνει τους 1000 χαρακτήρες.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (!categoryId) {
      return {
        error: 'Επιλέξτε κατηγορία προϊόντος.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (!normalizedPrice || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return {
        error: 'Η τιμή πρέπει να είναι αριθμός αυστηρά μεγαλύτερος από 0.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (
      trimmedStock === '' ||
      !Number.isInteger(parsedStock) ||
      parsedStock < 0
    ) {
      return {
        error: 'Το απόθεμα πρέπει να είναι ακέραιος αριθμός μεγαλύτερος ή ίσος του 0.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (trimmedImageUrl && !isValidHttpUrl(trimmedImageUrl)) {
      return {
        error: 'Το URL εικόνας πρέπει να ξεκινάει με http:// ή https://.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }
    if (trimmedImageUrl.length > 500) {
      return {
        error: 'Το URL εικόνας δεν μπορεί να υπερβαίνει τους 500 χαρακτήρες.',
        parsedPrice,
        parsedStock,
        trimmedName,
        trimmedDescription,
        trimmedImageUrl,
      };
    }

    return {
      error: null,
      parsedPrice: Math.round(parsedPrice * 100) / 100,
      parsedStock,
      trimmedName,
      trimmedDescription,
      trimmedImageUrl,
    };
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormValidationError(null);
    setFormApiError(null);

    const validation = validateForm();
    if (validation.error) {
      setFormValidationError(validation.error);
      return;
    }

    setIsSubmitting(true);
    setSuccessMessage(null);
    setActionError(null);

    const payload = {
      name: validation.trimmedName,
      description: validation.trimmedDescription,
      price: validation.parsedPrice,
      stock: validation.parsedStock,
      imageUrl: validation.trimmedImageUrl,
      categoryId,
    };

    try {
      if (editingProduct) {
        const updated = await productApi.updateProduct(editingProduct.id, payload);
        setProducts((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setSuccessMessage(`Το προϊόν «${updated.name}» ενημερώθηκε επιτυχώς.`);
      } else {
        const created = await productApi.createProduct(payload);
        setProducts((prev) => [created, ...prev]);
        setSuccessMessage(`Το προϊόν «${created.name}» δημιουργήθηκε επιτυχώς.`);
      }
      setIsFormOpen(false);
      setEditingProduct(null);
    } catch (err) {
      setFormApiError(
        extractApiError(
          err,
          editingProduct
            ? 'Αποτυχία ενημέρωσης προϊόντος.'
            : 'Αποτυχία δημιουργίας προϊόντος.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const trimmedPreviewUrl = imageUrl.trim();
  const canRenderPreview =
    trimmedPreviewUrl.length > 0 &&
    isValidHttpUrl(trimmedPreviewUrl) &&
    failedPreviewUrl !== trimmedPreviewUrl;

  function renderStockBadge(stockValue: number) {
    if (stockValue === 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-400">
          <span className="material-symbols-outlined text-[14px]">block</span>
          <span>Εξαντλημένο (0)</span>
        </span>
      );
    }
    if (stockValue <= LOW_STOCK_THRESHOLD) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
          <span className="material-symbols-outlined text-[14px]">warning</span>
          <span>Χαμηλό ({stockValue})</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
        <span>{stockValue} τεμ.</span>
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Διαχείριση Αποθέματος
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
            Αποθήκη Προϊόντων
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Προσθήκη νέων προϊόντων, ενημέρωση τιμών και παρακολούθηση αποθέματος.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Νέο Προϊόν</span>
        </button>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-400 text-[20px]">
              check_circle
            </span>
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Κλείσιμο μηνύματος"
            className="text-emerald-300/80 hover:text-emerald-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="alert-error flex items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-red-400 text-[20px]">error</span>
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Κλείσιμο σφάλματος"
            className="text-red-300/80 hover:text-red-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Search & Table Card */}
      <div className="rounded-2xl border border-surface-variant/40 bg-surface/80 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-surface-variant/30">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              id="inventory-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Αναζήτηση προϊόντος με όνομα ή περιγραφή..."
              aria-label="Αναζήτηση προϊόντων"
              className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 pl-10 pr-4 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
            />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-variant/40 bg-surface-variant/20 px-3 py-1 text-xs font-medium text-on-surface-variant self-start sm:self-auto">
            Σύνολο: <strong className="text-on-surface">{products.length}</strong>
          </span>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-on-surface-variant">
            Φόρτωση προϊόντων...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 rounded-xl border border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer"
            >
              Δοκιμή ξανά
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-on-surface">
              {debouncedSearch
                ? `Δεν βρέθηκαν προϊόντα για «${debouncedSearch}».`
                : 'Δεν υπάρχουν καταχωρημένα προϊόντα.'}
            </p>
            <p className="text-xs text-on-surface-variant">
              {debouncedSearch
                ? 'Δοκιμάστε διαφορετικό όρο αναζήτησης.'
                : 'Πατήστε «Νέο Προϊόν» για να προσθέσετε το πρώτο προϊόν στην αποθήκη.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-variant/30 bg-surface-variant/15 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3.5 px-5">Προϊόν</th>
                  <th className="py-3.5 px-5">Κατηγορία</th>
                  <th className="py-3.5 px-5 text-right">Τιμή</th>
                  <th className="py-3.5 px-5 text-center">Απόθεμα</th>
                  <th className="py-3.5 px-5 text-right">Ενέργειες</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/25 text-sm">
                {products.map((product) => {
                  const thumbKey = `${product.id}|${product.imageUrl ?? ''}`;
                  const hasValidThumb =
                    Boolean(product.imageUrl?.trim()) && !brokenThumbnails[thumbKey];

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-surface-variant/10 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5 min-w-[220px]">
                          <div className="h-12 w-12 shrink-0 rounded-xl border border-surface-variant/40 bg-surface-variant/20 overflow-hidden flex items-center justify-center">
                            {hasValidThumb ? (
                              <img
                                src={product.imageUrl ?? ''}
                                alt={product.name}
                                onError={() =>
                                  setBrokenThumbnails((prev) => ({
                                    ...prev,
                                    [thumbKey]: true,
                                  }))
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="material-symbols-outlined text-on-surface-variant/60 text-[22px]">
                                inventory_2
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-on-surface truncate">
                              {product.name}
                            </p>
                            {product.description?.trim() && (
                              <p className="text-xs text-on-surface-variant line-clamp-1">
                                {product.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-lg border border-surface-variant/40 bg-surface-variant/20 px-2.5 py-1 text-xs font-medium text-on-surface">
                          {product.categoryName}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right font-semibold text-on-surface whitespace-nowrap">
                        {priceFormatter.format(product.price)}
                      </td>

                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        {renderStockBadge(product.stock)}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-variant/40 text-xs font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                          <span>Επεξεργασία</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Product Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-surface-variant/40 bg-surface p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-surface-variant/30">
              <h2
                id="product-modal-title"
                className="font-headline text-lg font-bold text-on-surface"
              >
                {editingProduct ? 'Επεξεργασία Προϊόντος' : 'Νέο Προϊόν'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={isSubmitting}
                aria-label="Κλείσιμο"
                className="text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {(formValidationError || formApiError) && (
              <div
                role="alert"
                className="alert-error mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                <span className="material-symbols-outlined text-red-400 text-[18px] mt-0.5">
                  error
                </span>
                <span>{formValidationError ?? formApiError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Όνομα */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="product-name"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Όνομα προϊόντος <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="product-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={150}
                    placeholder="π.χ. Gaming Mouse Pro"
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Κατηγορία */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="product-category"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Κατηγορία <span className="text-red-400">*</span>
                  </label>
                  <select
                    id="product-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    disabled={isSubmitting || categories.length === 0}
                    className="w-full rounded-xl border border-surface-variant/50 bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="">Επιλέξτε κατηγορία...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {categoriesError && (
                    <p className="mt-1 text-xs text-red-400">{categoriesError}</p>
                  )}
                </div>

                {/* Τιμή */}
                <div>
                  <label
                    htmlFor="product-price"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Τιμή (€) <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="π.χ. 69.90"
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Απόθεμα */}
                <div>
                  <label
                    htmlFor="product-stock"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Απόθεμα (τεμ.) <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="product-stock"
                    type="number"
                    step="1"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="π.χ. 25"
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* URL Εικόνας + Live Preview */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="product-image-url"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    URL Εικόνας
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    <div className="flex-1 w-full">
                      <input
                        id="product-image-url"
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        maxLength={500}
                        placeholder="https://example.com/product.jpg"
                        disabled={isSubmitting}
                        className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                      />
                      <p className="mt-1 text-xs text-on-surface-variant">
                        Προαιρετικό. Εισάγετε σύνδεσμο http:// ή https:// για προεπισκόπηση.
                      </p>
                    </div>

                    <div className="h-20 w-20 shrink-0 rounded-xl border border-surface-variant/40 bg-surface-variant/20 overflow-hidden flex items-center justify-center">
                      {canRenderPreview ? (
                        <img
                          src={trimmedPreviewUrl}
                          alt="Προεπισκόπηση προϊόντος"
                          onError={() => setFailedPreviewUrl(trimmedPreviewUrl)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className="material-symbols-outlined text-on-surface-variant/60 text-[28px]"
                          title={
                            failedPreviewUrl === trimmedPreviewUrl
                              ? 'Αποτυχία φόρτωσης εικόνας'
                              : 'Χωρίς εικόνα'
                          }
                        >
                          {failedPreviewUrl === trimmedPreviewUrl
                            ? 'broken_image'
                            : 'image'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Περιγραφή */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="product-description"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Περιγραφή
                  </label>
                  <textarea
                    id="product-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={1000}
                    placeholder="Τεχνικά χαρακτηριστικά και σύντομη περιγραφή..."
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary resize-none"
                  />
                  <p className="mt-1 text-xs text-on-surface-variant text-right">
                    {description.trim().length}/1000 χαρακτήρες
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-variant/30">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Ακύρωση
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Αποθήκευση...'
                    : editingProduct
                      ? 'Αποθήκευση Αλλαγών'
                      : 'Δημιουργία'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}