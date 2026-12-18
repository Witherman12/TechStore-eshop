import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

export function CartPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    items,
    totalItems,
    totalPrice,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  function handleProceedToCheckout() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  }

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-16">
        <div className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-10 sm:p-14 text-center flex flex-col items-center gap-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
            <span className="material-symbols-outlined text-4xl">
              shopping_cart
            </span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
            Το καλάθι σας είναι άδειο
          </h1>
          <p className="text-sm sm:text-base text-on-surface-variant max-w-md">
            Δεν έχετε προσθέσει ακόμη προϊόντα στο καλάθι αγορών σας. Περιηγηθείτε
            στον κατάλογο για να ανακαλύψετε τα διαθέσιμα προϊόντα τεχνολογίας.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-inverse-primary transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">
              storefront
            </span>
            <span>Επιστροφή στον Κατάλογο</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
            <span>Αγορές TechStore</span>
          </div>
          <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
            Καλάθι Αγορών
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Έχετε{' '}
            <strong className="text-on-surface">{totalItems}</strong>{' '}
            {totalItems === 1 ? 'τεμάχιο' : 'τεμάχια'} στο καλάθι σας.
          </p>
        </div>

        <button
          type="button"
          onClick={clearCart}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-error hover:bg-error-container/30 border border-surface-variant/40 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">
            delete_sweep
          </span>
          <span>Άδειασμα καλαθιού</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cart Items List */}
        <section
          aria-label="Είδη στο καλάθι"
          className="lg:col-span-8 flex flex-col gap-4"
        >
          {items.map((item) => {
            const lineTotal = item.price * item.quantity;
            const showPlaceholder =
              !item.imageUrl || Boolean(brokenImages[item.productId]);
            const atMaxStock = item.quantity >= item.stock;

            return (
              <article
                key={item.productId}
                data-testid={`cart-item-${item.productId}`}
                className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center shadow-sm"
              >
                {/* Thumbnail */}
                <Link
                  to={`/products/${item.productId}`}
                  className="w-full sm:w-28 h-32 sm:h-24 rounded-xl bg-surface-container-lowest border border-surface-variant/30 overflow-hidden shrink-0 flex items-center justify-center"
                >
                  {showPlaceholder ? (
                    <span className="material-symbols-outlined text-3xl text-outline">
                      devices
                    </span>
                  ) : (
                    <img
                      src={item.imageUrl ?? ''}
                      alt={item.name}
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [item.productId]: true,
                        }))
                      }
                      className="w-full h-full object-cover"
                    />
                  )}
                </Link>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-surface-container-high text-[11px] font-semibold text-secondary">
                      {item.categoryName}
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      Διαθέσιμα: {item.stock} τεμ.
                    </span>
                  </div>

                  <Link
                    to={`/products/${item.productId}`}
                    className="font-headline text-base sm:text-lg font-bold text-on-surface hover:text-primary transition-colors truncate"
                  >
                    {item.name}
                  </Link>

                  <p className="text-xs text-on-surface-variant tabular-nums">
                    Τιμή μονάδας:{' '}
                    <span className="font-semibold text-on-surface">
                      {priceFormatter.format(item.price)}
                    </span>
                  </p>
                </div>

                {/* Controls & Line Total */}
                <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-surface-variant/30">
                  <span className="font-headline text-lg sm:text-xl font-extrabold text-secondary tabular-nums">
                    {priceFormatter.format(lineTotal)}
                  </span>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-surface-variant/40 rounded-xl bg-surface-container p-0.5">
                      <button
                        type="button"
                        aria-label={`Μείωση ποσότητας για ${item.name}`}
                        disabled={item.quantity <= 1}
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity - 1)
                        }
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          remove
                        </span>
                      </button>

                      <span
                        data-testid="cart-item-qty"
                        className="w-9 text-center text-sm font-bold text-on-surface tabular-nums"
                      >
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        aria-label={`Αύξηση ποσότητας για ${item.name}`}
                        disabled={atMaxStock}
                        title={
                          atMaxStock
                            ? 'Έχετε επιλέξει το μέγιστο διαθέσιμο απόθεμα'
                            : undefined
                        }
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity + 1)
                        }
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          add
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      aria-label={`Αφαίρεση ${item.name}`}
                      onClick={() => removeItem(item.productId)}
                      className="p-2 rounded-xl text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px] block">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-sm flex flex-col gap-5">
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Σύνοψη Καλαθιού
          </h2>

          <div className="flex flex-col gap-3 text-sm border-y border-surface-variant/30 py-4">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span>Σύνολο τεμαχίων</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {totalItems}
              </span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span>Μερικό σύνολο</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {priceFormatter.format(totalPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span>Έξοδα αποστολής</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Δωρεάν
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between">
            <span className="text-base font-bold text-on-surface">
              Συνολικό Ποσό
            </span>
            <span
              data-testid="cart-total-price"
              className="font-headline text-2xl font-extrabold text-secondary tabular-nums"
            >
              {priceFormatter.format(totalPrice)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleProceedToCheckout}
            className="w-full h-12 rounded-xl bg-primary-container text-on-primary-container hover:bg-inverse-primary font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
          >
            <span>Συνέχεια στην Παραγγελία</span>
            <span className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </button>

          {!isAuthenticated && (
            <p className="text-xs text-on-surface-variant bg-surface-container-low border border-surface-variant/30 rounded-xl p-3 flex items-start gap-2">
              <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                info
              </span>
              <span>
                Για την ολοκλήρωση της παραγγελίας απαιτείται σύνδεση. Το καλάθι
                σας θα διατηρηθεί αυτόματα.
              </span>
            </p>
          )}

          <Link
            to="/"
            className="text-center text-xs font-semibold text-primary hover:underline inline-flex items-center justify-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">
              arrow_back
            </span>
            <span>Συνέχεια αγορών στον κατάλογο</span>
          </Link>
        </aside>
      </div>
    </div>
  );
}