import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { productApi } from '../api/productApi';
import { categoryApi } from '../api/categoryApi';
import type { AdminProductDto, CategoryDto } from '../types/catalog';

interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
type InventorySort = 'newest' | 'name_asc' | 'price_asc' | 'price_desc' | 'stock_asc';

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

  // Αναζήτηση, φίλτρα & ταξινόμηση
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<InventorySort>('newest');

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

  // Soft Delete Confirmation & Restore state
  const [deletingProduct, setDeletingProduct] = useState<AdminProductDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // Debounce αναζήτησης (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Φόρτωση κατηγοριών για dropdown φόρμας & φίλτρου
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

  // Φόρτωση προϊόντων αποθήκης (με αναζήτηση & φίλτρο διαγραμμένων)
  useEffect(() => {
    let isActive = true;

    async function loadProducts() {
      try {
        const data = await productApi.getAdminProducts(
          debouncedSearch || undefined,
          includeDeleted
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
  }, [debouncedSearch, includeDeleted, reloadTick]);

  // Client-side φιλτράρισμα & ταξινόμηση
  const filteredProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      if (categoryFilter && product.categoryId !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'out_of_stock' && product.stock !== 0) {
        return false;
      }
      if (
        stockFilter === 'low_stock' &&
        (product.stock === 0 || product.stock > LOW_STOCK_THRESHOLD)
      ) {
        return false;
      }
      if (stockFilter === 'in_stock' && product.stock <= LOW_STOCK_THRESHOLD) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name, 'el');
        case 'price_asc':
          return a.price - b.price;
        case 'price_desc':
          return b.price - a.price;
        case 'stock_asc':
          return a.stock - b.stock;
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [products, categoryFilter, stockFilter, sortBy]);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    categoryFilter !== '' ||
    stockFilter !== 'all' ||
    sortBy !== 'newest' ||
    includeDeleted;

  function resetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setStockFilter('all');
    setSortBy('newest');
    setIncludeDeleted(false);
  }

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

  function openDeleteModal(product: AdminProductDto) {
    setActionError(null);
    setDeletingProduct(product);
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setDeletingProduct(null);
  }

  async function handleConfirmSoftDelete() {
    if (!deletingProduct) return;

    setIsDeleting(true);
    setSuccessMessage(null);
    setActionError(null);

    const target = deletingProduct;

    try {
      await productApi.softDeleteProduct(target.id);
      if (includeDeleted) {
        const nowIso = new Date().toISOString();
        setProducts((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? { ...item, isDeleted: true, deletedAt: nowIso }
              : item
          )
        );
      } else {
        setProducts((prev) => prev.filter((item) => item.id !== target.id));
      }
      setSuccessMessage(`Το προϊόν «${target.name}» απενεργοποιήθηκε επιτυχώς.`);
      setDeletingProduct(null);
    } catch (err) {
      setActionError(
        extractApiError(err, 'Αποτυχία απενεργοποίησης προϊόντος.')
      );
      setDeletingProduct(null);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleRestoreProduct(product: AdminProductDto) {
    setRestoringId(product.id);
    setSuccessMessage(null);
    setActionError(null);

    try {
      const restored = await productApi.restoreProduct(product.id);
      setProducts((prev) =>
        prev.map((item) => (item.id === restored.id ? restored : item))
      );
      setSuccessMessage(
        `Το προϊόν «${restored.name}» επαναφέρθηκε επιτυχώς στον κατάλογο.`
      );
    } catch (err) {
      setActionError(extractApiError(err, 'Αποτυχία επαναφοράς προϊόντος.'));
    } finally {
      setRestoringId(null);
    }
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
        <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300">
          <span className="material-symbols-outlined text-[14px]">block</span>
          <span>Εξαντλημένο (0)</span>
        </span>
      );
    }
    if (stockValue <= LOW_STOCK_THRESHOLD) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
          <span className="material-symbols-outlined text-[14px]">warning</span>
          <span>Χαμηλό ({stockValue})</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
        <span>{stockValue} τεμ.</span>
      </span>
    );
  }

  function renderStatusBadge(isDeleted: boolean) {
    if (isDeleted) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300">
          <span className="material-symbols-outlined text-[14px]">visibility_off</span>
          <span>Διαγραμμένο</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
        <span className="material-symbols-outlined text-[14px]">check_circle</span>
        <span>Ενεργό</span>
      </span>
    );
  }

  function renderActionButtons(product: AdminProductDto, fullWidth = false) {
    const isRestoringThis = restoringId === product.id;
    const widthClass = fullWidth ? 'w-full 2xl:w-auto' : '';

    if (product.isDeleted) {
      return (
        <button
          type="button"
          onClick={() => void handleRestoreProduct(product)}
          disabled={isRestoringThis}
          className={`${widthClass} inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 transition-colors cursor-pointer disabled:opacity-50`}
        >
          <span className="material-symbols-outlined text-[15px]">
            restore_from_trash
          </span>
          <span>{isRestoringThis ? 'Επαναφορά...' : 'Επαναφορά'}</span>
        </button>
      );
    }

    return (
      <>
        <button
          type="button"
          onClick={() => openEditModal(product)}
          className={`${widthClass} inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-700/70 transition-colors cursor-pointer`}
        >
          <span className="material-symbols-outlined text-[15px]">edit</span>
          <span>Επεξεργασία</span>
        </button>
        <button
          type="button"
          onClick={() => openDeleteModal(product)}
          className={`${widthClass} inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 transition-colors cursor-pointer`}
        >
          <span className="material-symbols-outlined text-[15px]">visibility_off</span>
          <span>Απενεργοποίηση</span>
        </button>
      </>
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
            Προσθήκη νέων προϊόντων, ενημέρωση τιμών, απενεργοποίηση και επαναφορά αποθέματος.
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
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-700 dark:text-emerald-400 text-[20px]">
              check_circle
            </span>
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Κλείσιμο μηνύματος"
            className="text-emerald-700 hover:text-emerald-950 dark:text-emerald-300/80 dark:hover:text-emerald-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="alert-error flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-red-700 dark:text-red-400 text-[20px]">
              error
            </span>
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Κλείσιμο σφάλματος"
            className="text-red-700 hover:text-red-950 dark:text-red-300/80 dark:hover:text-red-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Search, Filters & Table Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-surface-variant/40 bg-surface shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-surface-variant/30 space-y-3">
          {/* Row 1: Search + Include Deleted + Counter */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <span className="material-symbols-outlined text-[18px] text-slate-500 dark:text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  id="inventory-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Αναζήτηση προϊόντος με όνομα ή περιγραφή..."
                  aria-label="Αναζήτηση προϊόντων"
                  className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 pl-10 pr-4 py-2 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                />
              </div>

              <label
                htmlFor="toggle-include-deleted"
                className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-surface-variant/40 bg-slate-50 dark:bg-surface-variant/15 text-xs sm:text-sm font-medium text-on-surface cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-surface-variant/25 transition-colors self-start sm:self-auto"
              >
                <input
                  id="toggle-include-deleted"
                  type="checkbox"
                  checked={includeDeleted}
                  onChange={(e) => setIncludeDeleted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-400 accent-blue-600 cursor-pointer"
                />
                <span>Εμφάνιση διαγραμμένων προϊόντων</span>
              </label>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-surface-variant/40 bg-slate-100 dark:bg-surface-variant/20 px-3 py-1 text-xs font-medium text-slate-700 dark:text-on-surface-variant self-start lg:self-auto shrink-0">
              {filteredProducts.length !== products.length ? (
                <>
                  Εμφανίζονται{' '}
                  <strong className="text-on-surface">{filteredProducts.length}</strong> από{' '}
                  <strong className="text-on-surface">{products.length}</strong>
                </>
              ) : (
                <>
                  Σύνολο: <strong className="text-on-surface">{products.length}</strong>
                </>
              )}
            </span>
          </div>

          {/* Row 2: Category, Stock & Sort Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              id="inventory-category-filter"
              aria-label="Φίλτρο κατηγορίας"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-white dark:bg-surface px-3 py-1.5 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="">Όλες οι κατηγορίες</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              id="inventory-stock-filter"
              aria-label="Φίλτρο αποθέματος"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockFilter)}
              className="rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-white dark:bg-surface px-3 py-1.5 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="all">Όλα τα αποθέματα</option>
              <option value="in_stock">{`Σε απόθεμα (>${LOW_STOCK_THRESHOLD})`}</option>
              <option value="low_stock">{`Χαμηλό απόθεμα (1-${LOW_STOCK_THRESHOLD})`}</option>
              <option value="out_of_stock">Εξαντλημένα (0)</option>
            </select>

            <select
              id="inventory-sort"
              aria-label="Ταξινόμηση προϊόντων"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as InventorySort)}
              className="rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-white dark:bg-surface px-3 py-1.5 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="newest">Ταξινόμηση: Νεότερα πρώτα</option>
              <option value="name_asc">Όνομα (Α → Ω)</option>
              <option value="price_asc">Τιμή (Χαμηλή → Υψηλή)</option>
              <option value="price_desc">Τιμή (Υψηλή → Χαμηλή)</option>
              <option value="stock_asc">Απόθεμα (Χαμηλό πρώτα)</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-white dark:bg-transparent text-xs font-semibold text-slate-700 dark:text-on-surface-variant hover:text-on-surface hover:bg-slate-100 dark:hover:bg-surface-variant/25 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">filter_alt_off</span>
                <span>Καθαρισμός φίλτρων</span>
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-on-surface-variant">
            Φόρτωση προϊόντων...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-red-700 dark:text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-slate-100 dark:hover:bg-surface-variant/30 transition-colors cursor-pointer"
            >
              Δοκιμή ξανά
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-on-surface">
              {hasActiveFilters
                ? 'Δεν βρέθηκαν προϊόντα με αυτά τα κριτήρια.'
                : 'Δεν υπάρχουν καταχωρημένα προϊόντα.'}
            </p>
            <p className="text-xs text-on-surface-variant">
              {hasActiveFilters
                ? 'Δοκιμάστε να αλλάξετε ή να καθαρίσετε τα φίλτρα αναζήτησης.'
                : 'Πατήστε «Νέο Προϊόν» για να προσθέσετε το πρώτο προϊόν στην αποθήκη.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-surface-variant/50 text-xs font-semibold text-on-surface hover:bg-slate-100 dark:hover:bg-surface-variant/30 transition-colors cursor-pointer"
              >
                Καθαρισμός φίλτρων
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table (lg+ — fits cleanly without horizontal clipping) */}
            <div className="hidden lg:block overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-surface-variant/30 bg-slate-50 dark:bg-surface-variant/15 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-on-surface-variant">
                    <th className="py-3 px-4">Προϊόν</th>
                    <th className="py-3 px-2.5 text-center">Κατάσταση</th>
                    <th className="py-3 px-2.5 text-right">Τιμή</th>
                    <th className="py-3 px-2.5 text-center">Απόθεμα</th>
                    <th className="py-3 px-4 text-right">Ενέργειες</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-surface-variant/25 text-sm">
                  {filteredProducts.map((product) => {
                    const thumbKey = `${product.id}|${product.imageUrl ?? ''}`;
                    const hasValidThumb =
                      Boolean(product.imageUrl?.trim()) && !brokenThumbnails[thumbKey];

                    return (
                      <tr
                        key={product.id}
                        className={`transition-colors ${
                          product.isDeleted
                            ? 'bg-slate-50/80 dark:bg-surface-variant/10 opacity-85 hover:opacity-100'
                            : 'hover:bg-slate-50/70 dark:hover:bg-surface-variant/10'
                        }`}
                      >
                        <td className="py-3 px-4 max-w-[260px]">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 dark:border-surface-variant/40 bg-slate-100 dark:bg-surface-variant/20 overflow-hidden flex items-center justify-center">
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
                                  className={`h-full w-full object-cover ${
                                    product.isDeleted ? 'grayscale' : ''
                                  }`}
                                />
                              ) : (
                                <span className="material-symbols-outlined text-slate-500 dark:text-on-surface-variant/60 text-[20px]">
                                  inventory_2
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <p
                                title={product.name}
                                className={`font-semibold truncate ${
                                  product.isDeleted
                                    ? 'text-slate-500 dark:text-on-surface-variant line-through'
                                    : 'text-on-surface'
                                }`}
                              >
                                {product.name}
                              </p>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                                  {product.categoryName}
                                </span>
                                {product.description?.trim() && (
                                  <p
                                    title={product.description}
                                    className="text-xs text-slate-600 dark:text-on-surface-variant truncate"
                                  >
                                    {product.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          {renderStatusBadge(product.isDeleted)}
                        </td>

                        <td className="py-3 px-2.5 text-right font-semibold text-on-surface whitespace-nowrap">
                          {priceFormatter.format(product.price)}
                        </td>

                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          {renderStockBadge(product.stock)}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col 2xl:flex-row items-stretch 2xl:items-center justify-end gap-1.5 min-w-[132px] 2xl:min-w-0">
                            {renderActionButtons(product, true)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tablet & Mobile Responsive Cards (< lg — zero horizontal scroll) */}
            <div className="lg:hidden divide-y divide-slate-200 dark:divide-surface-variant/25">
              {filteredProducts.map((product) => {
                const thumbKey = `${product.id}|${product.imageUrl ?? ''}`;
                const hasValidThumb =
                  Boolean(product.imageUrl?.trim()) && !brokenThumbnails[thumbKey];

                return (
                  <div
                    key={product.id}
                    className={`p-4 space-y-3 ${
                      product.isDeleted
                        ? 'bg-slate-50/80 dark:bg-surface-variant/10 opacity-85'
                        : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 dark:border-surface-variant/40 bg-slate-100 dark:bg-surface-variant/20 overflow-hidden flex items-center justify-center">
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
                            className={`h-full w-full object-cover ${
                              product.isDeleted ? 'grayscale' : ''
                            }`}
                          />
                        ) : (
                          <span className="material-symbols-outlined text-slate-500 dark:text-on-surface-variant/60 text-[22px]">
                            inventory_2
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`font-semibold text-sm ${
                              product.isDeleted
                                ? 'text-slate-500 dark:text-on-surface-variant line-through'
                                : 'text-on-surface'
                            }`}
                          >
                            {product.name}
                          </p>
                          <span className="font-semibold text-sm text-on-surface shrink-0">
                            {priceFormatter.format(product.price)}
                          </span>
                        </div>
                        {product.description?.trim() && (
                          <p className="text-xs text-slate-600 dark:text-on-surface-variant line-clamp-1 mt-0.5">
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {product.categoryName}
                      </span>
                      {renderStatusBadge(product.isDeleted)}
                      {renderStockBadge(product.stock)}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {renderActionButtons(product)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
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
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-surface-variant/40 bg-surface p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200 dark:border-surface-variant/30">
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
                className="alert-error mb-4 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
              >
                <span className="material-symbols-outlined text-red-700 dark:text-red-400 text-[18px] mt-0.5">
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
                    Όνομα προϊόντος <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <input
                    id="product-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={150}
                    placeholder="π.χ. Gaming Mouse Pro"
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Κατηγορία */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="product-category"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Κατηγορία <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="product-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    disabled={isSubmitting || categories.length === 0}
                    className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-white dark:bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="">Επιλέξτε κατηγορία...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {categoriesError && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {categoriesError}
                    </p>
                  )}
                </div>

                {/* Τιμή */}
                <div>
                  <label
                    htmlFor="product-price"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Τιμή (€) <span className="text-red-600 dark:text-red-400">*</span>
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
                    className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Απόθεμα */}
                <div>
                  <label
                    htmlFor="product-stock"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Απόθεμα (τεμ.) <span className="text-red-600 dark:text-red-400">*</span>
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
                    className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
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
                        className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                      />
                      <p className="mt-1 text-xs text-on-surface-variant">
                        Προαιρετικό. Εισάγετε σύνδεσμο http:// ή https:// για προεπισκόπηση.
                      </p>
                    </div>

                    <div className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 dark:border-surface-variant/40 bg-slate-100 dark:bg-surface-variant/20 overflow-hidden flex items-center justify-center">
                      {canRenderPreview ? (
                        <img
                          src={trimmedPreviewUrl}
                          alt="Προεπισκόπηση προϊόντος"
                          onError={() => setFailedPreviewUrl(trimmedPreviewUrl)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className="material-symbols-outlined text-slate-500 dark:text-on-surface-variant/60 text-[28px]"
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
                    className="w-full rounded-xl border border-slate-300 dark:border-surface-variant/50 bg-slate-50 dark:bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-500 dark:placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary resize-none"
                  />
                  <p className="mt-1 text-xs text-on-surface-variant text-right">
                    {description.trim().length}/1000 χαρακτήρες
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-surface-variant/30">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-slate-100 dark:hover:bg-surface-variant/30 transition-colors cursor-pointer disabled:opacity-50"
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

      {/* Soft Delete Confirmation Modal */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="soft-delete-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-surface-variant/40 bg-surface p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400">
                <span className="material-symbols-outlined text-[22px]">
                  visibility_off
                </span>
              </div>
              <div>
                <h2
                  id="soft-delete-modal-title"
                  className="font-headline text-lg font-bold text-on-surface"
                >
                  Απενεργοποίηση Προϊόντος
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Soft delete — διατήρηση ιστορικού στη βάση
                </p>
              </div>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed mb-6">
              Είστε σίγουροι ότι θέλετε να απενεργοποιήσετε το προϊόν{' '}
              <strong className="text-on-surface">«{deletingProduct.name}»</strong>; Θα
              αποκρυφτεί άμεσα από τον δημόσιο κατάλογο, αλλά μπορείτε να το επαναφέρετε
              οποιαδήποτε στιγμή.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-surface-variant/30">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-slate-100 dark:hover:bg-surface-variant/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                Ακύρωση
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSoftDelete()}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Απενεργοποίηση...' : 'Απενεργοποίηση'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}