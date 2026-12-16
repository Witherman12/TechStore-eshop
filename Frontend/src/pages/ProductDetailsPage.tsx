import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { productApi } from '../api/productApi';
import { AdSlot } from '../components/AdSlot';
import { useCart } from '../context/useCart';
import type { ProductDto } from '../types/catalog';

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { addItem, getItemQuantity } = useCart();

  const [product, setProduct] = useState<ProductDto | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [notFound, setNotFound] = useState(!id);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    async function loadProduct(productId: string) {
      setLoading(true);
      setError(null);
      setNotFound(false);
      setImageError(false);
      setAddedFeedback(null);

      try {
        const data = await productApi.getProductById(productId);
        if (!cancelled) {
          setProduct(data);
          setQuantity(1);
        }
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFound(true);
        } else if (axios.isAxiosError(err)) {
          const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
          setError(apiMsg || 'Δεν ήταν δυνατή η φόρτωση του προϊόντος.');
        } else {
          setError('Παρουσιάστηκε σφάλμα δικτύου.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProduct(id);
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        <div className="h-5 w-48 rounded bg-surface-container-high animate-pulse mb-6" />
        <div className="rounded-2xl bg-surface-container border border-surface-variant/30 p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
          <div className="lg:col-span-6 aspect-[4/3] rounded-xl bg-surface-container-high" />
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="h-6 w-32 rounded-full bg-surface-container-high" />
            <div className="h-9 w-3/4 rounded bg-surface-container-high" />
            <div className="h-10 w-36 rounded bg-surface-container-high" />
            <div className="h-24 w-full rounded bg-surface-container-high" />
            <div className="h-12 w-full rounded-xl bg-surface-container-high mt-auto" />
          </div>
        </div>
      </div>
    );
  }

  if (!id || notFound) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16 text-center flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
          <span className="material-symbols-outlined text-4xl">inventory_2</span>
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface">
          Το προϊόν δεν βρέθηκε (404)
        </h1>
        <p className="text-sm text-on-surface-variant max-w-md">
          Το προϊόν που αναζητάτε ενδέχεται να έχει αφαιρεθεί ή ο σύνδεσμος να μην είναι
          έγκυρος.
        </p>
        <Link
          to="/"
          className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-inverse-primary transition-colors"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          <span>Επιστροφή στον Κατάλογο</span>
        </Link>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div
          role="alert"
          className="rounded-2xl bg-error-container/70 text-on-error-container p-6 flex flex-col items-center text-center gap-3"
        >
          <span className="material-symbols-outlined text-error text-3xl">error</span>
          <h1 className="font-headline text-xl font-bold">Σφάλμα φόρτωσης</h1>
          <p className="text-sm">{error ?? 'Αποτυχία ανάκτησης στοιχείων προϊόντος.'}</p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container text-on-surface text-sm font-semibold hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-base">arrow_back</span>
            <span>Επιστροφή στον Κατάλογο</span>
          </Link>
        </div>
      </div>
    );
  }

  const inStock = product.stock > 0;
  const inCartQty = getItemQuantity(product.id);
  const remainingStock = Math.max(0, product.stock - inCartQty);
  const canAddMore = inStock && remainingStock > 0;
  const effectiveQuantity = canAddMore ? Math.min(quantity, remainingStock) : 0;

  function handleAddToCart() {
    if (!product || !canAddMore || effectiveQuantity <= 0) return;

    const result = addItem(product, effectiveQuantity);
    if (result.added > 0) {
      setAddedFeedback(
        result.added === 1
          ? 'Προστέθηκε 1 τεμ. στο καλάθι.'
          : `Προστέθηκαν ${result.added} τεμ. στο καλάθι.`
      );
      setQuantity(1);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-8">
      {/* Breadcrumb & Back Link */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant"
      >
        <div className="flex items-center flex-wrap gap-2">
          <Link to="/" className="hover:text-primary transition-colors">
            Κατάλογος
          </Link>
          <span className="opacity-40">/</span>
          <span>{product.categoryName}</span>
          <span className="opacity-40">/</span>
          <span className="text-on-surface font-semibold truncate max-w-[260px] sm:max-w-none">
            {product.name}
          </span>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-primary hover:underline font-semibold self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          <span>Επιστροφή στον Κατάλογο</span>
        </Link>
      </nav>

      {/* Main Product Showcase Card */}
      <div className="w-full bg-surface-container border border-surface-variant/40 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Left Column: Image */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="relative w-full aspect-[4/3] bg-surface-container-low border border-surface-variant/30 rounded-xl overflow-hidden flex items-center justify-center">
              {!product.imageUrl || imageError ? (
                <div className="flex flex-col items-center justify-center text-outline gap-2">
                  <span className="material-symbols-outlined text-6xl">devices</span>
                  <span className="text-xs">Χωρίς διαθέσιμη εικόνα</span>
                </div>
              ) : (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  onError={() => setImageError(true)}
                  className="w-full h-full object-contain p-4"
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex items-center gap-2 p-3 rounded-xl bg-surface-container-low border border-surface-variant/30">
                <span className="material-symbols-outlined text-primary text-xl">
                  verified
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-on-surface">2 Χρόνια</span>
                  <span className="text-[11px] text-on-surface-variant">Εγγύηση</span>
                </div>
              </div>
              <div className="flex items-center gap-2 p-3 rounded-xl bg-surface-container-low border border-surface-variant/30">
                <span className="material-symbols-outlined text-primary text-xl">
                  local_shipping
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-on-surface">24–48 Ώρες</span>
                  <span className="text-[11px] text-on-surface-variant">Αποστολή</span>
                </div>
              </div>
              <div className="flex items-center gap-2 p-3 rounded-xl bg-surface-container-low border border-surface-variant/30">
                <span className="material-symbols-outlined text-primary text-xl">
                  published_with_changes
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-on-surface">14 Ημέρες</span>
                  <span className="text-[11px] text-on-surface-variant">Επιστροφή</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Info & Purchase */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-surface-container-high text-secondary">
                  {product.categoryName}
                </span>
                <span className="text-xs text-outline font-mono">
                  ID: {product.id.slice(0, 8)}
                </span>
              </div>

              <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight leading-tight mb-4">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-3 pb-5 mb-5 border-b border-surface-variant/30">
                <span className="font-headline text-3xl sm:text-4xl font-extrabold text-secondary tabular-nums">
                  {priceFormatter.format(product.price)}
                </span>

                {inStock ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/30">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                    Διαθέσιμα: {product.stock} τεμ.
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-error-container/70 text-on-error-container text-xs font-semibold">
                    <span className="material-symbols-outlined text-sm">cancel</span>
                    Εξαντλήθηκε
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Περιγραφή Προϊόντος
                </h2>
                <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            </div>

            {/* Quantity & Cart Action */}
            <div className="pt-5 border-t border-surface-variant/30 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="flex items-center justify-between border border-surface-variant/40 rounded-xl bg-surface-container-low p-1 w-full sm:w-36 h-12">
                  <button
                    type="button"
                    aria-label="Μείωση ποσότητας"
                    disabled={!canAddMore || effectiveQuantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">remove</span>
                  </button>
                  <span className="w-10 text-center font-headline font-bold text-on-surface tabular-nums">
                    {effectiveQuantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Αύξηση ποσότητας"
                    disabled={!canAddMore || effectiveQuantity >= remainingStock}
                    onClick={() =>
                      setQuantity((q) => Math.min(remainingStock, q + 1))
                    }
                    className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">add</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canAddMore}
                  onClick={handleAddToCart}
                  className="flex-1 h-12 bg-primary-container hover:bg-inverse-primary disabled:bg-surface-container-highest disabled:text-outline disabled:cursor-not-allowed text-on-primary-container font-semibold px-6 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-xl">
                    add_shopping_cart
                  </span>
                  <span>
                    {!inStock
                      ? 'Μη διαθέσιμο απόθεμα'
                      : !canAddMore
                        ? 'Μέγιστο απόθεμα στο καλάθι'
                        : 'Προσθήκη στο Καλάθι'}
                  </span>
                </button>
              </div>

              {inCartQty > 0 && (
                <p className="text-xs text-on-surface-variant flex items-center justify-between gap-2">
                  <span>
                    Στο καλάθι σας:{' '}
                    <strong className="text-on-surface">{inCartQty} τεμ.</strong>
                    {remainingStock > 0
                      ? ` (μπορείτε να προσθέσετε έως ${remainingStock} ακόμη)`
                      : ' (έχει καλυφθεί το διαθέσιμο απόθεμα)'}
                  </span>
                  <Link
                    to="/cart"
                    className="text-primary font-semibold hover:underline shrink-0"
                  >
                    Προβολή καλαθιού →
                  </Link>
                </p>
              )}

              {addedFeedback && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">
                      check_circle
                    </span>
                    <span>{addedFeedback}</span>
                  </div>
                  <Link
                    to="/cart"
                    className="font-semibold underline hover:opacity-80 shrink-0"
                  >
                    Μετάβαση στο καλάθι
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Ad/Promo Banner */}
      <div className="rounded-2xl overflow-hidden border border-surface-variant/40">
        <AdSlot position="top" className="border-b-0" />
      </div>
    </div>
  );
}