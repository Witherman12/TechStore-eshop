import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { productApi } from '../api/productApi';
import { categoryApi } from '../api/categoryApi';
import { AdSlot } from '../components/AdSlot';
import { ProductCardSkeleton } from '../components/ProductCardSkeleton';
import { useCart } from '../context/useCart';
import type {
  CategoryDto,
  ProductDto,
  ProductSortOption,
} from '../types/catalog';

interface FlashState {
  successMessage?: string;
  errorMessage?: string;
}

const PAGE_SIZE = 12;

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

export function CatalogPage() {
  const location = useLocation();
  const flashState = (location.state as FlashState | null) ?? null;
  const { addItem, getItemQuantity } = useCart();

  const [dismissedFlashKey, setDismissedFlashKey] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [lastAdded, setLastAdded] = useState<{ id: string; tick: number } | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);

  // Debounce αναζήτησης (350ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Επαναφορά σύντομου feedback προσθήκης στο καλάθι
  useEffect(() => {
    if (!lastAdded) return;
    const timer = window.setTimeout(() => {
      setLastAdded(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [lastAdded]);

  // Keyboard shortcut Ctrl+K / Cmd+K για γρήγορη αναζήτηση
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Φόρτωση κατηγοριών από GET /api/categories
  useEffect(() => {
    let cancelled = false;
    async function loadCategories() {
      try {
        const data = await categoryApi.getCategories();
        if (!cancelled) setCategories(data);
      } catch {
        // Οι κατηγορίες παραμένουν κενές αν αποτύχει η κλήση
      }
    }
    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, []);

  // Φόρτωση προϊόντων από GET /api/products
  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setError(null);

      try {
        const data = await productApi.getProducts({
          search: debouncedSearch,
          categoryId: selectedCategory || undefined,
          sortBy,
          page,
          pageSize: PAGE_SIZE,
        });

        if (cancelled) return;
        setProducts(data.items);
        setTotalCount(data.totalCount);
        setTotalPages(Math.max(1, data.totalPages));
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err)) {
          const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
          setError(
            apiMsg ||
              'Δεν ήταν δυνατή η φόρτωση του καταλόγου προϊόντων. Ελέγξτε ότι ο server είναι ενεργός.',
          );
        } else {
          setError('Παρουσιάστηκε απρόσμενο σφάλμα κατά τη φόρτωση των προϊόντων.');
        }
        setProducts([]);
        setTotalCount(0);
        setTotalPages(1);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, selectedCategory, sortBy, page, reloadTick]);

  const handleCategoryChange = (value: string) => {
    setSelectedCategory(value);
    setPage(1);
  };

  const handleSortChange = (value: ProductSortOption) => {
    setSortBy(value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('');
    setSortBy('newest');
    setPage(1);
  };

  const handleQuickAddToCart = (product: ProductDto) => {
    const result = addItem(product, 1);
    if (result.added > 0) {
      setLastAdded((prev) => ({
        id: product.id,
        tick: (prev?.tick ?? 0) + 1,
      }));
    }
  };

  const showFlash =
    dismissedFlashKey !== location.key &&
    Boolean(flashState?.successMessage || flashState?.errorMessage);

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="flex flex-col w-full">
      {/* Top Promo / Ad Banner */}
      <AdSlot position="top" />

      <div className="relative w-full overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 w-full flex flex-col gap-6 relative z-10">
          {/* Flash banners (από Login / Register / AdminRoute) */}
          {showFlash && flashState?.successMessage && (
            <div
              role="status"
              className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <span className="material-symbols-outlined text-[20px]">check_circle</span>
                <span>{flashState.successMessage}</span>
              </div>
              <button
                type="button"
                aria-label="Κλείσιμο μηνύματος"
                onClick={() => setDismissedFlashKey(location.key)}
                className="opacity-75 hover:opacity-100 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {showFlash && flashState?.errorMessage && (
            <div
              role="alert"
              className="alert-error rounded-xl bg-error-container/80 text-on-error-container px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <span className="material-symbols-outlined text-error text-[20px]">error</span>
                <span>{flashState.errorMessage}</span>
              </div>
              <button
                type="button"
                aria-label="Κλείσιμο μηνύματος"
                onClick={() => setDismissedFlashKey(location.key)}
                className="opacity-75 hover:opacity-100 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {/* Header & Controls */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
                  <span>Επίσημος Κατάλογος TechStore</span>
                </div>
                <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
                  Κατάλογος Προϊόντων
                </h1>
                <p className="text-sm sm:text-base text-on-surface-variant mt-1">
                  Ανακαλύψτε τις κορυφαίες επιλογές τεχνολογίας με άμεση διαθεσιμότητα.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant bg-surface-container-low border border-surface-variant/30 px-4 py-2 rounded-full self-start md:self-auto">
                <span className="material-symbols-outlined text-base text-primary">
                  inventory_2
                </span>
                <span>
                  Σύνολο: <strong className="text-on-surface">{totalCount}</strong> προϊόντα
                </span>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-surface-container-low border border-surface-variant/30 shadow-sm rounded-xl p-4 flex flex-col lg:flex-row items-center justify-between gap-3">
              <div className="relative w-full lg:w-2/5 flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-outline pointer-events-none text-[20px]">
                  search
                </span>
                <input
                  ref={searchRef}
                  id="catalog-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Αναζήτηση προϊόντων..."
                  aria-label="Αναζήτηση προϊόντων"
                  className="w-full bg-surface-container text-on-surface placeholder:text-outline pl-11 pr-14 py-2.5 rounded-lg border border-surface-variant/40 text-sm focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
                />
                <kbd className="hidden sm:inline-block absolute right-3 px-1.5 py-0.5 rounded bg-surface-container-highest text-[11px] text-on-surface-variant">
                  ⌘K
                </kbd>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full lg:w-3/5 justify-end">
                {/* Category Filter */}
                <div className="relative w-full sm:w-auto min-w-[200px]">
                  <select
                    id="catalog-category-filter"
                    aria-label="Φίλτρο κατηγορίας"
                    value={selectedCategory}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full appearance-none bg-surface-container text-on-surface py-2.5 pl-4 pr-10 rounded-lg border border-surface-variant/40 text-sm font-semibold focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors cursor-pointer"
                  >
                    <option value="">Όλες οι κατηγορίες</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[20px]">
                    expand_more
                  </span>
                </div>

                {/* Sort Dropdown */}
                <div className="relative w-full sm:w-auto min-w-[210px]">
                  <select
                    id="catalog-sort"
                    aria-label="Ταξινόμηση προϊόντων"
                    value={sortBy}
                    onChange={(e) => handleSortChange(e.target.value as ProductSortOption)}
                    className="w-full appearance-none bg-surface-container text-on-surface py-2.5 pl-4 pr-10 rounded-lg border border-surface-variant/40 text-sm font-semibold focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors cursor-pointer"
                  >
                    <option value="newest">Ταξινόμηση: Νεότερα</option>
                    <option value="price_asc">Τιμή: Αύξουσα</option>
                    <option value="price_desc">Τιμή: Φθίνουσα</option>
                    <option value="name_asc">Όνομα: Α-Ω</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[20px]">
                    swap_vert
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Error State */}
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-error-container/70 text-on-error-container p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-error text-2xl shrink-0">
                  cloud_off
                </span>
                <div>
                  <p className="font-semibold text-sm">Σφάλμα φόρτωσης καταλόγου</p>
                  <p className="text-sm opacity-90 mt-0.5">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-sm font-semibold hover:bg-surface-container-high transition-colors self-start sm:self-auto cursor-pointer"
              >
                Δοκιμή ξανά
              </button>
            </div>
          )}

          {/* Loading Skeletons */}
          {loading && (
            <section
              aria-label="Φόρτωση προϊόντων"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </section>
          )}

          {/* Empty State */}
          {!loading && !error && products.length === 0 && (
            <section className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-12 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
                <span className="material-symbols-outlined text-3xl">search_off</span>
              </div>
              <h2 className="font-headline text-xl font-bold text-on-surface">
                Δεν βρέθηκαν προϊόντα
              </h2>
              <p className="text-sm text-on-surface-variant max-w-md">
                Δεν υπάρχουν προϊόντα που να ταιριάζουν με τα κριτήρια αναζήτησης ή την
                επιλεγμένη κατηγορία.
              </p>
              {(searchInput || selectedCategory || sortBy !== 'newest') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-2 px-4 py-2 rounded-lg bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-inverse-primary transition-colors cursor-pointer"
                >
                  Καθαρισμός φίλτρων
                </button>
              )}
            </section>
          )}

          {/* Product Grid */}
          {!loading && !error && products.length > 0 && (
            <>
              <section
                aria-label="Λίστα προϊόντων"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
              >
                {products.map((product) => {
                  const inStock = product.stock > 0;
                  const inCartQty = getItemQuantity(product.id);
                  const canAddMore = inStock && inCartQty < product.stock;
                  const justAdded = lastAdded?.id === product.id;
                  const showPlaceholder =
                    !product.imageUrl || Boolean(brokenImages[product.id]);

                  return (
                    <article
                      key={product.id}
                      className="bg-surface-container-low border border-surface-variant/30 rounded-xl overflow-hidden flex flex-col justify-between group shadow-sm hover:shadow-lg hover:border-primary/40 transition-all duration-300"
                    >
                      <div>
                        <Link
                          to={`/products/${product.id}`}
                          className="block relative w-full aspect-[16/9] bg-surface-container-lowest overflow-hidden"
                        >
                          {showPlaceholder ? (
                            <div className="w-full h-full flex flex-col items-center justify-center text-outline gap-1">
                              <span className="material-symbols-outlined text-4xl">
                                devices
                              </span>
                            </div>
                          ) : (
                            <img
                              src={product.imageUrl ?? ''}
                              alt={product.name}
                              loading="lazy"
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [product.id]: true,
                                }))
                              }
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          )}

                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-surface-container-highest/90 backdrop-blur text-[11px] text-secondary font-semibold">
                            {product.categoryName}
                          </span>

                          {inStock ? (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/85 backdrop-blur text-[11px] text-emerald-400 font-semibold">
                              <span className="material-symbols-outlined text-xs">
                                check_circle
                              </span>
                              Σε απόθεμα
                            </span>
                          ) : (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/85 backdrop-blur text-[11px] text-rose-300 font-semibold">
                              <span className="material-symbols-outlined text-xs">
                                cancel
                              </span>
                              Εξαντλήθηκε
                            </span>
                          )}
                        </Link>

                        <div className="p-4 flex flex-col gap-1.5">
                          <Link to={`/products/${product.id}`}>
                            <h2 className="font-headline text-base font-semibold text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
                              {product.name}
                            </h2>
                          </Link>
                          <p className="text-xs text-on-surface-variant line-clamp-2">
                            {product.description}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 pt-0 flex flex-col gap-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-headline text-xl font-bold text-secondary tabular-nums">
                            {priceFormatter.format(product.price)}
                          </span>
                          <div className="flex items-center gap-1.5 text-xs">
                            {inCartQty > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-primary-container/20 text-primary font-semibold">
                                Στο καλάθι: {inCartQty}
                              </span>
                            )}
                            <span className="text-on-surface-variant">
                              {inStock ? `${product.stock} τεμ.` : 'Μη διαθέσιμο'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={!canAddMore}
                            onClick={() => handleQuickAddToCart(product)}
                            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              !canAddMore
                                ? 'bg-surface-container-highest text-outline cursor-not-allowed opacity-70'
                                : justAdded
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer'
                                  : 'bg-primary-container text-on-primary-container hover:bg-inverse-primary cursor-pointer'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              {!inStock
                                ? 'block'
                                : !canAddMore
                                  ? 'inventory'
                                  : justAdded
                                    ? 'check'
                                    : 'add_shopping_cart'}
                            </span>
                            <span>
                              {!inStock
                                ? 'Εξαντλήθηκε'
                                : !canAddMore
                                  ? 'Μέγιστο στο καλάθι'
                                  : justAdded
                                    ? 'Προστέθηκε στο καλάθι'
                                    : 'Προσθήκη στο καλάθι'}
                            </span>
                          </button>

                          <Link
                            to={`/products/${product.id}`}
                            className="w-full py-1.5 px-3 rounded-lg bg-surface-container border border-surface-variant/40 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors text-center"
                          >
                            Λεπτομέρειες
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>

              {/* Pagination */}
              <nav
                aria-label="Σελίδες καταλόγου"
                className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 pb-6 border-t border-surface-variant/30"
              >
                <p className="text-sm text-on-surface-variant">
                  Εμφάνιση{' '}
                  <span className="font-semibold text-on-surface">
                    {rangeStart}–{rangeEnd}
                  </span>{' '}
                  από <span className="font-semibold text-on-surface">{totalCount}</span>{' '}
                  αποτελέσματα
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-variant/30 text-xs font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">chevron_left</span>
                    <span>Προηγούμενη</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPage(pageNum)}
                        aria-current={pageNum === page ? 'page' : undefined}
                        className={`w-9 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          pageNum === page
                            ? 'bg-primary-container text-on-primary-container shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-variant/30 text-xs font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Επόμενη</span>
                    <span className="material-symbols-outlined text-sm">chevron_right</span>
                  </button>
                </div>
              </nav>
            </>
          )}
        </div>
      </div>
    </div>
  );
}