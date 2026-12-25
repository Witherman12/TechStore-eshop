import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { orderApi } from '../api/orderApi';
import type { OrderResponseDto, OrderStatus } from '../types/order';

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

const dateFormatter = new Intl.DateTimeFormat('el-GR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; icon: string }
> = {
  Pending: {
    label: 'Εκκρεμεί',
    badgeClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    icon: 'schedule',
  },
  Processing: {
    label: 'Σε επεξεργασία',
    badgeClass:
      'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
    icon: 'inventory_2',
  },
  Shipped: {
    label: 'Απεστάλη',
    badgeClass:
      'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
    icon: 'local_shipping',
  },
  Delivered: {
    label: 'Παραδόθηκε',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
    icon: 'check_circle',
  },
  Cancelled: {
    label: 'Ακυρώθηκε',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
    icon: 'cancel',
  },
};

function formatOrderDate(isoString: string): string {
  return Number.isNaN(Date.parse(isoString))
    ? isoString
    : dateFormatter.format(new Date(isoString));
}

export function MyOrdersPage() {
  const [orders, setOrders] = useState<OrderResponseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});
  const [orderToCancel, setOrderToCancel] = useState<OrderResponseDto | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      setLoading(true);
      setLoadError(null);

      try {
        const data = await orderApi.getMyOrders();
        if (!cancelled) {
          setOrders(data);
        }
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err)) {
          const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
          setLoadError(
            apiMsg || 'Δεν ήταν δυνατή η φόρτωση των παραγγελιών σας.'
          );
        } else {
          setLoadError('Παρουσιάστηκε σφάλμα δικτύου κατά τη φόρτωση των παραγγελιών.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  // Κλείσιμο confirmation modal με Escape
  useEffect(() => {
    if (!orderToCancel || cancelling) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrderToCancel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orderToCancel, cancelling]);

  function toggleExpanded(orderId: string) {
    setExpandedOrders((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  }

  async function handleConfirmCancel() {
    if (!orderToCancel || cancelling) return;

    const targetOrder = orderToCancel;
    setCancelling(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      const updatedOrder = await orderApi.cancelOrder(targetOrder.id);
      setOrders((prev) =>
        prev.map((order) =>
          order.id === updatedOrder.id ? updatedOrder : order
        )
      );
      setOrderToCancel(null);
      setSuccessMessage(
        `Η παραγγελία #${targetOrder.id.slice(0, 8)} ακυρώθηκε επιτυχώς και το απόθεμα των προϊόντων επανήλθε.`
      );
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
        setActionError(
          apiMsg ||
            'Δεν ήταν δυνατή η ακύρωση της παραγγελίας. Ενδέχεται να έχει ήδη αλλάξει η κατάστασή της.'
        );
        // Αν η κατάσταση άλλαξε από Admin στο μεταξύ, ανανεώνουμε τη λίστα
        if (status === 400 || status === 404) {
          setReloadTick((n) => n + 1);
        }
      } else {
        setActionError('Παρουσιάστηκε σφάλμα δικτύου κατά την ακύρωση.');
      }
      setOrderToCancel(null);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
            <span>Λογαριασμός Πελάτη</span>
          </div>
          <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
            Οι Παραγγελίες μου
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Παρακολουθήστε την κατάσταση των παραγγελιών σας ή ακυρώστε όσες
            βρίσκονται σε εκκρεμότητα.
          </p>
        </div>

        {!loading && !loadError && (
          <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant bg-surface-container-low border border-surface-variant/30 px-4 py-2 rounded-full self-start sm:self-auto">
            <span className="material-symbols-outlined text-base text-primary">
              receipt_long
            </span>
            <span>
              Σύνολο: <strong className="text-on-surface">{orders.length}</strong>{' '}
              {orders.length === 1 ? 'παραγγελία' : 'παραγγελίες'}
            </span>
          </div>
        )}
      </div>

      {/* Feedback Banners */}
      {successMessage && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              check_circle
            </span>
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Κλείσιμο μηνύματος"
            onClick={() => setSuccessMessage(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="alert-error rounded-xl bg-error-container/80 text-on-error-container px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-error text-[20px] shrink-0">
              error
            </span>
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            aria-label="Κλείσιμο σφάλματος"
            onClick={() => setActionError(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div aria-label="Φόρτωση παραγγελιών" className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-6 animate-pulse flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="h-5 w-44 rounded bg-surface-container-high" />
                <div className="h-6 w-32 rounded-full bg-surface-container-high" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="h-4 w-56 rounded bg-surface-container-high" />
                <div className="h-7 w-24 rounded bg-surface-container-high" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Load Error State */}
      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-error-container/70 text-on-error-container p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-2xl shrink-0">
              cloud_off
            </span>
            <div>
              <p className="font-semibold text-sm">Σφάλμα φόρτωσης παραγγελιών</p>
              <p className="text-sm opacity-90 mt-0.5">{loadError}</p>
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

      {/* Empty State */}
      {!loading && !loadError && orders.length === 0 && (
        <div className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-10 sm:p-14 text-center flex flex-col items-center gap-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
            <span className="material-symbols-outlined text-4xl">
              receipt_long
            </span>
          </div>
          <h2 className="font-headline text-2xl font-bold text-on-surface">
            Δεν έχετε πραγματοποιήσει ακόμη καμία παραγγελία
          </h2>
          <p className="text-sm sm:text-base text-on-surface-variant max-w-md">
            Μόλις ολοκληρώσετε μια αγορά, όλες οι παραγγελίες σας και η εξέλιξη
            της αποστολής τους θα εμφανίζονται εδώ.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-inverse-primary transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">
              storefront
            </span>
            <span>Περιήγηση στον Κατάλογο</span>
          </Link>
        </div>
      )}

      {/* Orders List */}
      {!loading && !loadError && orders.length > 0 && (
        <section aria-label="Ιστορικό παραγγελιών" className="flex flex-col gap-4">
          {orders.map((order) => {
            const statusMeta = STATUS_META[order.status] ?? {
              label: order.status,
              badgeClass:
                'bg-surface-container-high text-on-surface border-surface-variant/40',
              icon: 'info',
            };
            const isExpanded = Boolean(expandedOrders[order.id]);
            const canCancel = order.status === 'Pending';
            const totalUnits = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0
            );

            return (
              <article
                key={order.id}
                data-testid={`order-card-${order.id}`}
                className="rounded-2xl bg-surface-container border border-surface-variant/40 shadow-sm overflow-hidden transition-colors"
              >
                {/* Summary Row */}
                <div className="p-5 sm:p-6 flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-on-surface bg-surface-container-low border border-surface-variant/30 px-2.5 py-1 rounded-lg">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span
                        data-testid="order-status-badge"
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          {statusMeta.icon}
                        </span>
                        <span>
                          {statusMeta.label} ({order.status})
                        </span>
                      </span>
                    </div>

                    <div className="flex items-baseline sm:flex-col sm:items-end justify-between gap-1">
                      <span className="text-xs text-on-surface-variant">
                        {formatOrderDate(order.createdAt)}
                      </span>
                      <span className="font-headline text-xl sm:text-2xl font-extrabold text-secondary tabular-nums">
                        {priceFormatter.format(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Quick Meta & Action Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-surface-variant/30">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-primary">
                          shopping_bag
                        </span>
                        <span>
                          {totalUnits}{' '}
                          {totalUnits === 1 ? 'τεμάχιο' : 'τεμάχια'} (
                          {order.items.length}{' '}
                          {order.items.length === 1 ? 'είδος' : 'είδη'})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                          location_on
                        </span>
                        <span className="truncate max-w-[280px] sm:max-w-[360px]">
                          {order.shippingAddress}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setOrderToCancel(order);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-error bg-error-container/50 hover:bg-error-container/80 border border-error/30 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            cancel
                          </span>
                          <span>Ακύρωση Παραγγελίας</span>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`order-details-${order.id}`}
                        onClick={() => toggleExpanded(order.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 transition-colors cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? 'Απόκρυψη λεπτομερειών'
                            : 'Προβολή λεπτομερειών'}
                        </span>
                        <span className="material-symbols-outlined text-[16px]">
                          {isExpanded ? 'expand_less' : 'expand_more'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Details */}
                {isExpanded && (
                  <div
                    id={`order-details-${order.id}`}
                    className="bg-surface-container-low border-t border-surface-variant/30 p-5 sm:p-6 flex flex-col gap-5"
                  >
                    {/* Order ID & Shipping Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl bg-surface-container border border-surface-variant/30 p-4 flex flex-col gap-1.5">
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                          Στοιχεία Αποστολής
                        </h2>
                        <p className="text-sm text-on-surface flex items-start gap-2 mt-1">
                          <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                            location_on
                          </span>
                          <span>{order.shippingAddress}</span>
                        </p>
                        <p className="text-sm text-on-surface flex items-center gap-2">
                          <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                            call
                          </span>
                          <span>{order.phone}</span>
                        </p>
                      </div>

                      <div className="rounded-xl bg-surface-container border border-surface-variant/30 p-4 flex flex-col gap-1.5">
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                          Αναγνωριστικό Παραγγελίας
                        </h2>
                        <p className="font-mono text-xs sm:text-sm font-semibold text-on-surface break-all mt-1">
                          {order.id}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Καταχωρήθηκε: {formatOrderDate(order.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Items Breakdown */}
                    <div className="flex flex-col gap-2">
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                        Ανάλυση Προϊόντων
                      </h2>
                      <div className="divide-y divide-surface-variant/30 rounded-xl border border-surface-variant/30 bg-surface-container overflow-hidden">
                        {order.items.map((item) => (
                          <div
                            key={item.productId}
                            className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/products/${item.productId}`}
                                className="font-semibold text-on-surface hover:text-primary transition-colors truncate block"
                              >
                                {item.productName}
                              </Link>
                              <p className="text-xs text-on-surface-variant tabular-nums">
                                {item.quantity} ×{' '}
                                {priceFormatter.format(item.unitPrice)}
                              </p>
                            </div>
                            <span className="font-bold text-on-surface tabular-nums shrink-0">
                              {priceFormatter.format(
                                item.unitPrice * item.quantity
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Cancel Confirmation Dialog */}
      {orderToCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => {
            if (!cancelling) setOrderToCancel(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-order-dialog-title"
            className="w-full max-w-md rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-error-container/70 text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-2xl">
                  warning
                </span>
              </div>
              <div>
                <h2
                  id="cancel-order-dialog-title"
                  className="font-headline text-lg font-bold text-on-surface"
                >
                  Ακύρωση Παραγγελίας
                </h2>
                <p className="text-xs font-mono text-on-surface-variant mt-0.5">
                  #{orderToCancel.id.slice(0, 8)} •{' '}
                  {priceFormatter.format(orderToCancel.totalAmount)}
                </p>
              </div>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              Είστε βέβαιοι ότι θέλετε να ακυρώσετε αυτή την παραγγελία; Το
              απόθεμα των προϊόντων θα επιστραφεί αυτόματα στην αποθήκη και η
              ενέργεια δεν μπορεί να αναιρεθεί.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setOrderToCancel(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Κλείσιμο
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleConfirmCancel()}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/40 disabled:text-white/70 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {cancelling ? 'progress_activity' : 'cancel'}
                </span>
                <span>
                  {cancelling ? 'Ακύρωση...' : 'Επιβεβαίωση Ακύρωσης'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}