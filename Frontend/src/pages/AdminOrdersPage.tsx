import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { orderApi } from '../api/orderApi';
import type { AdminOrderDto, OrderStatus } from '../types/order';

type StatusFilter = 'All' | OrderStatus;

const PAGE_SIZE = 10;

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

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'All', label: 'Όλες' },
  { value: 'Pending', label: 'Εκκρεμεί (Pending)' },
  { value: 'Processing', label: 'Σε επεξεργασία (Processing)' },
  { value: 'Shipped', label: 'Απεστάλη (Shipped)' },
  { value: 'Delivered', label: 'Παραδόθηκε (Delivered)' },
  { value: 'Cancelled', label: 'Ακυρώθηκε (Cancelled)' },
];

function formatOrderDate(isoString: string): string {
  return Number.isNaN(Date.parse(isoString))
    ? isoString
    : dateFormatter.format(new Date(isoString));
}

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDto | null>(null);
  const [orderPendingCancel, setOrderPendingCancel] =
    useState<AdminOrderDto | null>(null);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      setLoading(true);
      setLoadError(null);

      try {
        const data = await orderApi.getAdminOrders({
          status: statusFilter === 'All' ? undefined : statusFilter,
          page,
          pageSize: PAGE_SIZE,
        });
        if (!cancelled) {
          setOrders(data.items);
          setTotalCount(data.totalCount);
          setTotalPages(
            Math.max(
              1,
              data.totalPages || Math.ceil(data.totalCount / PAGE_SIZE),
            ),
          );
        }
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err)) {
          const apiMsg = (
            err.response?.data as { message?: string } | undefined
          )?.message;
          setLoadError(
            apiMsg || 'Δεν ήταν δυνατή η φόρτωση των παραγγελιών.',
          );
        } else {
          setLoadError(
            'Παρουσιάστηκε σφάλμα δικτύου κατά τη φόρτωση των παραγγελιών.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, page, reloadTick]);

  // Κλείσιμο modals με Escape
  useEffect(() => {
    if ((!selectedOrder && !orderPendingCancel) || updatingOrderId !== null) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (orderPendingCancel) {
          setOrderPendingCancel(null);
        } else if (selectedOrder) {
          setSelectedOrder(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder, orderPendingCancel, updatingOrderId]);

  async function applyStatusUpdate(
    order: AdminOrderDto,
    nextStatus: OrderStatus,
  ) {
    if (updatingOrderId !== null) return;

    setUpdatingOrderId(order.id);
    setActionError(null);
    setSuccessMessage(null);

    try {
      const updated = await orderApi.updateOrderStatus(order.id, nextStatus);

      if (statusFilter !== 'All' && updated.status !== statusFilter) {
        setOrders((prev) => prev.filter((item) => item.id !== updated.id));
        setTotalCount((prev) => Math.max(0, prev - 1));
      } else {
        setOrders((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
      }

      setSelectedOrder((prev) => (prev?.id === updated.id ? updated : prev));
      setOrderPendingCancel(null);

      const nextLabel = STATUS_META[updated.status].label;
      const stockNote =
        updated.status === 'Cancelled'
          ? ' και το απόθεμα των προϊόντων επανήλθε.'
          : '.';
      setSuccessMessage(
        `Η παραγγελία #${updated.id.slice(0, 8)} ενημερώθηκε σε «${nextLabel} (${updated.status})»${stockNote}`,
      );
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const apiMsg = (
          err.response?.data as { message?: string } | undefined
        )?.message;
        setActionError(
          apiMsg ||
            'Δεν ήταν δυνατή η ενημέρωση της κατάστασης της παραγγελίας.',
        );
        if (status === 400 || status === 404) {
          setReloadTick((n) => n + 1);
        }
      } else {
        setActionError(
          'Παρουσιάστηκε σφάλμα δικτύου κατά την ενημέρωση κατάστασης.',
        );
      }
      setOrderPendingCancel(null);
    } finally {
      setUpdatingOrderId(null);
    }
  }

  function handleStatusChange(order: AdminOrderDto, nextStatus: OrderStatus) {
    if (nextStatus === order.status) return;

    const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(nextStatus)) return;

    if (nextStatus === 'Cancelled') {
      setActionError(null);
      setOrderPendingCancel(order);
      return;
    }

    void applyStatusUpdate(order, nextStatus);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
            <span>Διαχείριση Καταστήματος</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Διαχείριση Παραγγελιών
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Ελέγξτε τις παραγγελίες των πελατών, φιλτράρετε ανά κατάσταση και
            προχωρήστε την εκτέλεσή τους βάσει των επιτρεπτών μεταβάσεων.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {!loading && !loadError && (
            <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant bg-surface-container-low border border-surface-variant/30 px-3.5 py-2 rounded-full">
              <span className="material-symbols-outlined text-base text-primary">
                receipt_long
              </span>
              <span>
                Σύνολο:{' '}
                <strong className="text-on-surface">{totalCount}</strong>
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadTick((n) => n + 1)}
            aria-label="Ανανέωση λίστας παραγγελιών"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              refresh
            </span>
            <span>Ανανέωση</span>
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Φίλτρο κατάστασης παραγγελιών"
        className="flex flex-wrap items-center gap-2"
      >
        {FILTER_OPTIONS.map((option) => {
          const isActive = statusFilter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`status-filter-${option.value}`}
              onClick={() => {
                setSuccessMessage(null);
                setActionError(null);
                setStatusFilter(option.value);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-surface-container text-on-surface-variant border-surface-variant/40 hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              {option.label}
            </button>
          );
        })}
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

      {/* Loading State */}
      {loading && (
        <div
          aria-label="Φόρτωση παραγγελιών"
          className="rounded-2xl bg-surface-container border border-surface-variant/40 p-6 flex flex-col gap-3 animate-pulse"
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-12 rounded-xl bg-surface-container-high/80"
            />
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
              <p className="font-semibold text-sm">
                Σφάλμα φόρτωσης παραγγελιών
              </p>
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
        <div className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-10 text-center flex flex-col items-center gap-3 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">
              receipt_long
            </span>
          </div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Δεν βρέθηκαν παραγγελίες
          </h2>
          <p className="text-sm text-on-surface-variant max-w-md">
            {statusFilter === 'All'
              ? 'Δεν έχουν καταχωρηθεί ακόμη παραγγελίες στο σύστημα.'
              : `Δεν υπάρχουν παραγγελίες σε κατάσταση «${STATUS_META[statusFilter].label} (${statusFilter})».`}
          </p>
          {statusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('All');
                setPage(1);
              }}
              className="mt-1 px-4 py-2 rounded-xl text-xs font-semibold bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-variant/40 transition-colors cursor-pointer"
            >
              Εμφάνιση όλων των παραγγελιών
            </button>
          )}
        </div>
      )}

      {/* Orders Table */}
      {!loading && !loadError && orders.length > 0 && (
        <div className="rounded-2xl bg-surface-container border border-surface-variant/40 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-variant/30 bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3.5 px-4">Παραγγελία</th>
                  <th className="py-3.5 px-4">Πελάτης</th>
                  <th className="py-3.5 px-4">Ημερομηνία</th>
                  <th className="py-3.5 px-4 text-right">Σύνολο</th>
                  <th className="py-3.5 px-4">Κατάσταση</th>
                  <th className="py-3.5 px-4">Ενημέρωση</th>
                  <th className="py-3.5 px-4 text-right">Ενέργειες</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/30 text-sm">
                {orders.map((order) => {
                  const statusMeta = STATUS_META[order.status];
                  const allowedNext = ALLOWED_TRANSITIONS[order.status] ?? [];
                  const isTerminal = allowedNext.length === 0;
                  const isUpdating = updatingOrderId === order.id;
                  const isAnonymized = order.username.startsWith('deleted_');
                  const totalUnits = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0,
                  );

                  return (
                    <tr
                      key={order.id}
                      data-testid={`admin-order-row-${order.id}`}
                      className="hover:bg-surface-container-low/60 transition-colors"
                    >
                      {/* Order ID & items count */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-on-surface bg-surface-container-low border border-surface-variant/30 px-2 py-1 rounded-lg">
                          #{order.id.slice(0, 8)}
                        </span>
                        <p className="text-xs text-on-surface-variant mt-1">
                          {totalUnits}{' '}
                          {totalUnits === 1 ? 'τεμάχιο' : 'τεμάχια'}
                        </p>
                      </td>

                      {/* Customer */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-on-surface">
                            {order.username}
                          </span>
                          {isAnonymized && (
                            <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] font-semibold text-on-surface-variant">
                              GDPR
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-on-surface-variant truncate max-w-[200px]">
                          {order.email}
                        </p>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap text-xs text-on-surface-variant">
                        {formatOrderDate(order.createdAt)}
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap text-right font-headline font-bold text-secondary tabular-nums">
                        {priceFormatter.format(order.totalAmount)}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <span
                          data-testid={`admin-order-status-${order.id}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            {statusMeta.icon}
                          </span>
                          <span>
                            {statusMeta.label} ({order.status})
                          </span>
                        </span>
                      </td>

                      {/* Status Transition Dropdown */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <select
                          aria-label={`Αλλαγή κατάστασης παραγγελίας #${order.id.slice(0, 8)}`}
                          data-testid={`order-status-select-${order.id}`}
                          value={order.status}
                          disabled={isTerminal || updatingOrderId !== null}
                          onChange={(e) =>
                            handleStatusChange(
                              order,
                              e.target.value as OrderStatus,
                            )
                          }
                          className="rounded-xl bg-surface-container-low border border-surface-variant/50 px-3 py-1.5 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          <option value={order.status}>
                            {isUpdating
                              ? 'Ενημέρωση...'
                              : isTerminal
                                ? `${statusMeta.label} (Τελική)`
                                : `${statusMeta.label} (${order.status})`}
                          </option>
                          {allowedNext.map((nextStatus) => (
                            <option key={nextStatus} value={nextStatus}>
                              → {STATUS_META[nextStatus].label} ({nextStatus})
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            visibility
                          </span>
                          <span>Λεπτομέρειες</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-surface-variant/30 bg-surface-container-low text-xs text-on-surface-variant">
              <span>
                Σελίδα <strong className="text-on-surface">{page}</strong> από{' '}
                <strong className="text-on-surface">{totalPages}</strong> (
                {totalCount} παραγγελίες)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold text-on-surface bg-surface-container hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    chevron_left
                  </span>
                  <span>Προηγούμενη</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold text-on-surface bg-surface-container hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span>Επόμενη</span>
                  <span className="material-symbols-outlined text-[16px]">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-details-title"
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-2xl flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-surface-variant/30 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    id="admin-order-details-title"
                    className="font-headline text-xl font-bold text-on-surface"
                  >
                    Παραγγελία #{selectedOrder.id.slice(0, 8)}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_META[selectedOrder.status].badgeClass}`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {STATUS_META[selectedOrder.status].icon}
                    </span>
                    <span>
                      {STATUS_META[selectedOrder.status].label} (
                      {selectedOrder.status})
                    </span>
                  </span>
                </div>
                <p className="font-mono text-xs text-on-surface-variant mt-1 break-all">
                  ID: {selectedOrder.id}
                </p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Καταχωρήθηκε: {formatOrderDate(selectedOrder.createdAt)}
                </p>
              </div>

              <button
                type="button"
                aria-label="Κλείσιμο λεπτομερειών"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Customer & Shipping Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-4 flex flex-col gap-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Στοιχεία Πελάτη
                </h3>
                <p className="text-sm font-semibold text-on-surface mt-1">
                  {selectedOrder.username}
                </p>
                <p className="text-xs text-on-surface-variant break-all">
                  {selectedOrder.email}
                </p>
              </div>

              <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-4 flex flex-col gap-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Στοιχεία Αποστολής
                </h3>
                <p className="text-sm text-on-surface flex items-start gap-2 mt-1">
                  <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                    location_on
                  </span>
                  <span>{selectedOrder.shippingAddress}</span>
                </p>
                <p className="text-sm text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                    call
                  </span>
                  <span>{selectedOrder.phone}</span>
                </p>
              </div>
            </div>

            {/* Items Breakdown */}
            <div className="flex flex-col gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Είδη Παραγγελίας ({selectedOrder.items.length})
              </h3>
              <div className="divide-y divide-surface-variant/30 rounded-xl border border-surface-variant/30 bg-surface-container-low overflow-hidden">
                {selectedOrder.items.map((item) => (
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
                        {item.quantity} × {priceFormatter.format(item.unitPrice)}
                      </p>
                    </div>
                    <span className="font-bold text-on-surface tabular-nums shrink-0">
                      {priceFormatter.format(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Total & Close Footer */}
            <div className="flex items-center justify-between border-t border-surface-variant/30 pt-4">
              <div>
                <span className="text-xs uppercase tracking-wider font-semibold text-on-surface-variant block">
                  Συνολικό Ποσό
                </span>
                <span className="font-headline text-2xl font-extrabold text-secondary tabular-nums">
                  {priceFormatter.format(selectedOrder.totalAmount)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 transition-colors cursor-pointer"
              >
                Κλείσιμο
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Cancel Confirmation Dialog */}
      {orderPendingCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => {
            if (updatingOrderId === null) setOrderPendingCancel(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-cancel-order-title"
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
                  id="admin-cancel-order-title"
                  className="font-headline text-lg font-bold text-on-surface"
                >
                  Ακύρωση Παραγγελίας από Διαχειριστή
                </h2>
                <p className="text-xs font-mono text-on-surface-variant mt-0.5">
                  #{orderPendingCancel.id.slice(0, 8)} •{' '}
                  {orderPendingCancel.username} •{' '}
                  {priceFormatter.format(orderPendingCancel.totalAmount)}
                </p>
              </div>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              Η αλλαγή κατάστασης σε <strong>Ακυρώθηκε (Cancelled)</strong> είναι
              τελική και θα επαναφέρει αυτόματα το απόθεμα των προϊόντων στην
              αποθήκη. Θέλετε να συνεχίσετε;
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={updatingOrderId !== null}
                onClick={() => setOrderPendingCancel(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Κλείσιμο
              </button>
              <button
                type="button"
                disabled={updatingOrderId !== null}
                onClick={() =>
                  void applyStatusUpdate(orderPendingCancel, 'Cancelled')
                }
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/40 disabled:text-white/70 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {updatingOrderId !== null ? 'progress_activity' : 'cancel'}
                </span>
                <span>
                  {updatingOrderId !== null
                    ? 'Ακύρωση...'
                    : 'Επιβεβαίωση Ακύρωσης'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}