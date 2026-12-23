import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { orderApi } from '../api/orderApi';
import { useCart } from '../context/useCart';
import type { OrderResponseDto, OrderStatus } from '../types/order';

interface FieldErrors {
  street?: string;
  city?: string;
  postalCode?: string;
  addressNotes?: string;
  phone?: string;
}

interface ValidationErrorPayload {
  message?: string;
  title?: string;
  errors?: Record<string, string[]>;
}

const priceFormatter = new Intl.NumberFormat('el-GR', {
  style: 'currency',
  currency: 'EUR',
});

const dateFormatter = new Intl.DateTimeFormat('el-GR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const STATUS_LABELS: Record<OrderStatus, string> = {
  Pending: 'Εκκρεμεί',
  Processing: 'Σε επεξεργασία',
  Shipped: 'Απεστάλη',
  Delivered: 'Παραδόθηκε',
  Cancelled: 'Ακυρώθηκε',
};

function buildShippingAddress(
  street: string,
  city: string,
  postalCode: string,
  addressNotes: string
): string {
  const base = `${street.trim()}, ${city.trim()}, ${postalCode.trim()}`;
  const trimmedNotes = addressNotes.trim();
  return trimmedNotes ? `${base} (${trimmedNotes})` : base;
}

function validateCheckoutFields(
  street: string,
  city: string,
  postalCode: string,
  addressNotes: string,
  phone: string
): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedStreet = street.trim();
  const trimmedCity = city.trim();
  const trimmedPostalCode = postalCode.trim();
  const trimmedNotes = addressNotes.trim();
  const trimmedPhone = phone.trim();

  if (!trimmedStreet) {
    errors.street = 'Η οδός και ο αριθμός είναι υποχρεωτικά.';
  } else if (trimmedStreet.length < 3) {
    errors.street = 'Εισάγετε έγκυρη οδό και αριθμό (π.χ. Εγνατίας 120).';
  }

  if (!trimmedCity) {
    errors.city = 'Η πόλη είναι υποχρεωτική.';
  } else if (trimmedCity.length < 2) {
    errors.city = 'Εισάγετε έγκυρο όνομα πόλης.';
  }

  if (!trimmedPostalCode) {
    errors.postalCode = 'Ο Τ.Κ. είναι υποχρεωτικός.';
  } else if (!/^\d{5}$/.test(trimmedPostalCode)) {
    errors.postalCode = 'Ο Τ.Κ. πρέπει να αποτελείται από 5 ψηφία (π.χ. 54622).';
  }

  if (trimmedNotes.length > 150) {
    errors.addressNotes = 'Οι σημειώσεις δεν μπορούν να υπερβαίνουν τους 150 χαρακτήρες.';
  }

  if (
    !errors.street &&
    !errors.city &&
    !errors.postalCode &&
    buildShippingAddress(street, city, postalCode, addressNotes).length > 500
  ) {
    errors.street = 'Η συνολική διεύθυνση δεν μπορεί να υπερβαίνει τους 500 χαρακτήρες.';
  }

  if (!trimmedPhone) {
    errors.phone = 'Το τηλέφωνο επικοινωνίας είναι υποχρεωτικό.';
  } else if (trimmedPhone.length > 30) {
    errors.phone = 'Το τηλέφωνο δεν μπορεί να υπερβαίνει τους 30 χαρακτήρες.';
  } else {
    const allowedFormat = /^\+?[0-9\s\-()]+$/;
    const digitCount = trimmedPhone.replace(/\D/g, '').length;
    if (!allowedFormat.test(trimmedPhone) || digitCount < 10) {
      errors.phone =
        'Εισάγετε έγκυρο αριθμό τηλεφώνου (τουλάχιστον 10 ψηφία, π.χ. 6912345678).';
    }
  }

  return errors;
}

export function CheckoutPage() {
  const { items, totalItems, totalPrice, clearCart } = useCart();

  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressNotes, setAddressNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderResponseDto | null>(
    null
  );

  // 1. Οθόνη Επιβεβαίωσης (ελέγχεται ΠΡΙΝ το empty cart, γιατί αδειάζει το καλάθι)
  if (confirmedOrder) {
    const formattedDate = Number.isNaN(Date.parse(confirmedOrder.createdAt))
      ? confirmedOrder.createdAt
      : dateFormatter.format(new Date(confirmedOrder.createdAt));

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 flex flex-col gap-6">
        <div
          role="status"
          className="rounded-2xl bg-surface-container border border-emerald-500/40 p-6 sm:p-8 shadow-sm flex flex-col gap-6"
        >
          <div className="flex flex-col items-center text-center gap-3 pb-6 border-b border-surface-variant/30">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <span className="material-symbols-outlined text-4xl">
                check_circle
              </span>
            </div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Η παραγγελία σας καταχωρήθηκε επιτυχώς!
            </h1>
            <p className="text-sm text-on-surface-variant max-w-lg">
              Ευχαριστούμε για την αγορά σας από το TechStore. Το απόθεμα
              ενημερώθηκε και τα στοιχεία αποστολής σας αποθηκεύτηκαν με ασφαλή
              κρυπτογράφηση.
            </p>
          </div>

          {/* Order Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant block">
                Κωδικός Παραγγελίας
              </span>
              <span
                data-testid="confirmed-order-id"
                className="font-mono text-xs sm:text-sm font-bold text-on-surface break-all mt-1 block"
              >
                {confirmedOrder.id}
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant block">
                Κατάσταση
              </span>
              <span className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-semibold border border-amber-500/30">
                {STATUS_LABELS[confirmedOrder.status] ?? confirmedOrder.status} (
                {confirmedOrder.status})
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant block">
                Ημερομηνία
              </span>
              <span className="text-sm font-semibold text-on-surface mt-1 block">
                {formattedDate}
              </span>
            </div>
          </div>

          {/* Shipping Info */}
          <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-4 flex flex-col gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Στοιχεία Αποστολής
            </h2>
            <p className="text-sm text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">
                location_on
              </span>
              <span>{confirmedOrder.shippingAddress}</span>
            </p>
            <p className="text-sm text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">
                call
              </span>
              <span>{confirmedOrder.phone}</span>
            </p>
          </div>

          {/* Items Summary */}
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Είδη Παραγγελίας
            </h2>
            <div className="divide-y divide-surface-variant/30 rounded-xl border border-surface-variant/30 bg-surface-container-low overflow-hidden">
              {confirmedOrder.items.map((item) => (
                <div
                  key={item.productId}
                  className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-on-surface truncate">
                      {item.productName}
                    </p>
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

            <div className="flex items-baseline justify-between pt-2">
              <span className="text-base font-bold text-on-surface">
                Τελικό Σύνολο
              </span>
              <span className="font-headline text-2xl font-extrabold text-secondary tabular-nums">
                {priceFormatter.format(confirmedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-surface-variant/30">
            <Link
              to="/orders"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 text-on-surface text-sm font-semibold transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                receipt_long
              </span>
              <span>Οι Παραγγελίες μου</span>
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-on-primary-container hover:bg-inverse-primary text-sm font-semibold transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">
                storefront
              </span>
              <span>Επιστροφή στον Κατάλογο</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. Κενό καλάθι πριν την υποβολή
  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="rounded-2xl bg-surface-container-low border border-surface-variant/30 p-10 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-surface-container-high text-outline flex items-center justify-center">
            <span className="material-symbols-outlined text-4xl">
              remove_shopping_cart
            </span>
          </div>
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            Δεν υπάρχουν προϊόντα για ολοκλήρωση παραγγελίας
          </h1>
          <p className="text-sm text-on-surface-variant max-w-md">
            Προσθέστε πρώτα προϊόντα στο καλάθι σας για να προχωρήσετε στο
            checkout.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-inverse-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>Επιστροφή στον Κατάλογο</span>
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setApiError(null);

    const validationErrors = validateCheckoutFields(
      street,
      city,
      postalCode,
      addressNotes,
      phone
    );
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const fullShippingAddress = buildShippingAddress(
      street,
      city,
      postalCode,
      addressNotes
    );

    setSubmitting(true);
    try {
      const createdOrder = await orderApi.createOrder({
        shippingAddress: fullShippingAddress,
        phone: phone.trim(),
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      });

      setConfirmedOrder(createdOrder);
      clearCart();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as ValidationErrorPayload | undefined;

        if (status === 401) {
          setApiError(
            'Η συνεδρία σας έληξε. Παρακαλούμε συνδεθείτε ξανά για να ολοκληρώσετε την παραγγελία.'
          );
        } else if (data?.message) {
          setApiError(data.message);
        } else if (data?.errors) {
          const nextFieldErrors: FieldErrors = {};
          const otherMessages: string[] = [];

          for (const [key, messages] of Object.entries(data.errors)) {
            const firstMsg = messages[0];
            if (!firstMsg) continue;
            const lowerKey = key.toLowerCase();
            if (lowerKey.includes('shippingaddress')) {
              nextFieldErrors.street = firstMsg;
            } else if (lowerKey.includes('phone')) {
              nextFieldErrors.phone = firstMsg;
            } else {
              otherMessages.push(firstMsg);
            }
          }

          if (Object.keys(nextFieldErrors).length > 0) {
            setFieldErrors((prev) => ({ ...prev, ...nextFieldErrors }));
          }
          if (otherMessages.length > 0) {
            setApiError(otherMessages.join(' '));
          } else if (Object.keys(nextFieldErrors).length === 0) {
            setApiError(
              data.title ||
                'Ελέγξτε τα στοιχεία αποστολής και το καλάθι σας και προσπαθήστε ξανά.'
            );
          }
        } else {
          setApiError(
            'Δεν ήταν δυνατή η καταχώρηση της παραγγελίας. Δοκιμάστε ξανά.'
          );
        }
      } else {
        setApiError('Παρουσιάστηκε σφάλμα δικτύου. Ελέγξτε τη σύνδεσή σας.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      {/* Header & Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
            <span>Ασφαλές Checkout</span>
          </div>
          <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
            Ολοκλήρωση Παραγγελίας
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Συμπληρώστε τα στοιχεία αποστολής σας για να επιβεβαιώσετε την
            παραγγελία.
          </p>
        </div>

        <Link
          to="/cart"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_back
          </span>
          <span>Επιστροφή στο Καλάθι</span>
        </Link>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Shipping Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 rounded-2xl bg-surface-container border border-surface-variant/40 p-6 sm:p-8 shadow-sm flex flex-col gap-5"
        >
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Στοιχεία Αποστολής
          </h2>

          {apiError && (
            <div
              role="alert"
              className="rounded-xl bg-error-container/80 text-on-error-container p-4 flex flex-col gap-2 text-sm"
            >
              <div className="flex items-start gap-2.5 font-medium">
                <span className="material-symbols-outlined text-error text-[20px] shrink-0">
                  error
                </span>
                <span>{apiError}</span>
              </div>
              <Link
                to="/cart"
                className="text-xs font-semibold underline self-start ml-7 hover:opacity-80"
              >
                Επεξεργασία ποσοτήτων στο καλάθι →
              </Link>
            </div>
          )}

          {/* Street & Number */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="checkout-street"
              className="text-sm font-semibold text-on-surface"
            >
              Οδός & Αριθμός <span className="text-error">*</span>
            </label>
            <input
              id="checkout-street"
              name="street"
              type="text"
              autoComplete="street-address"
              value={street}
              onChange={(e) => {
                setStreet(e.target.value);
                if (fieldErrors.street) {
                  setFieldErrors((prev) => ({ ...prev, street: undefined }));
                }
              }}
              placeholder="π.χ. Εγνατίας 120"
              aria-invalid={Boolean(fieldErrors.street)}
              aria-describedby={
                fieldErrors.street ? 'checkout-street-error' : undefined
              }
              disabled={submitting}
              className={`w-full rounded-xl bg-surface-container-low border px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors ${
                fieldErrors.street
                  ? 'border-error focus:border-error'
                  : 'border-surface-variant/40 focus:border-primary'
              }`}
            />
            {fieldErrors.street && (
              <p
                id="checkout-street-error"
                className="text-xs font-medium text-error"
              >
                {fieldErrors.street}
              </p>
            )}
          </div>

          {/* City & Postal Code */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7 flex flex-col gap-1.5">
              <label
                htmlFor="checkout-city"
                className="text-sm font-semibold text-on-surface"
              >
                Πόλη <span className="text-error">*</span>
              </label>
              <input
                id="checkout-city"
                name="city"
                type="text"
                autoComplete="address-level2"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  if (fieldErrors.city) {
                    setFieldErrors((prev) => ({ ...prev, city: undefined }));
                  }
                }}
                placeholder="π.χ. Θεσσαλονίκη"
                aria-invalid={Boolean(fieldErrors.city)}
                aria-describedby={
                  fieldErrors.city ? 'checkout-city-error' : undefined
                }
                disabled={submitting}
                className={`w-full rounded-xl bg-surface-container-low border px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors ${
                  fieldErrors.city
                    ? 'border-error focus:border-error'
                    : 'border-surface-variant/40 focus:border-primary'
                }`}
              />
              {fieldErrors.city && (
                <p
                  id="checkout-city-error"
                  className="text-xs font-medium text-error"
                >
                  {fieldErrors.city}
                </p>
              )}
            </div>

            <div className="sm:col-span-5 flex flex-col gap-1.5">
              <label
                htmlFor="checkout-postal-code"
                className="text-sm font-semibold text-on-surface"
              >
                Ταχυδρομικός Κώδικας <span className="text-error">*</span>
              </label>
              <input
                id="checkout-postal-code"
                name="postalCode"
                type="text"
                inputMode="numeric"
                maxLength={5}
                autoComplete="postal-code"
                value={postalCode}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 5);
                  setPostalCode(digitsOnly);
                  if (fieldErrors.postalCode) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      postalCode: undefined,
                    }));
                  }
                }}
                placeholder="π.χ. 54622"
                aria-invalid={Boolean(fieldErrors.postalCode)}
                aria-describedby={
                  fieldErrors.postalCode
                    ? 'checkout-postal-code-error'
                    : undefined
                }
                disabled={submitting}
                className={`w-full rounded-xl bg-surface-container-low border px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors ${
                  fieldErrors.postalCode
                    ? 'border-error focus:border-error'
                    : 'border-surface-variant/40 focus:border-primary'
                }`}
              />
              {fieldErrors.postalCode && (
                <p
                  id="checkout-postal-code-error"
                  className="text-xs font-medium text-error"
                >
                  {fieldErrors.postalCode}
                </p>
              )}
            </div>
          </div>

          {/* Optional Floor / Delivery Notes */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="checkout-address-notes"
              className="text-sm font-semibold text-on-surface flex items-center justify-between"
            >
              <span>Όροφος / Σημειώσεις Παράδοσης</span>
              <span className="text-xs font-normal text-on-surface-variant">
                Προαιρετικό
              </span>
            </label>
            <input
              id="checkout-address-notes"
              name="addressNotes"
              type="text"
              value={addressNotes}
              onChange={(e) => {
                setAddressNotes(e.target.value);
                if (fieldErrors.addressNotes) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    addressNotes: undefined,
                  }));
                }
              }}
              placeholder="π.χ. 3ος όροφος, κουδούνι Παπαδόπουλος"
              aria-invalid={Boolean(fieldErrors.addressNotes)}
              aria-describedby={
                fieldErrors.addressNotes
                  ? 'checkout-address-notes-error'
                  : undefined
              }
              disabled={submitting}
              className={`w-full rounded-xl bg-surface-container-low border px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors ${
                fieldErrors.addressNotes
                  ? 'border-error focus:border-error'
                  : 'border-surface-variant/40 focus:border-primary'
              }`}
            />
            {fieldErrors.addressNotes && (
              <p
                id="checkout-address-notes-error"
                className="text-xs font-medium text-error"
              >
                {fieldErrors.addressNotes}
              </p>
            )}
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="checkout-phone"
              className="text-sm font-semibold text-on-surface"
            >
              Τηλέφωνο Επικοινωνίας <span className="text-error">*</span>
            </label>
            <input
              id="checkout-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldErrors.phone) {
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                }
              }}
              placeholder="π.χ. 6912345678"
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={
                fieldErrors.phone ? 'checkout-phone-error' : undefined
              }
              disabled={submitting}
              className={`w-full rounded-xl bg-surface-container-low border px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors ${
                fieldErrors.phone
                  ? 'border-error focus:border-error'
                  : 'border-surface-variant/40 focus:border-primary'
              }`}
            />
            {fieldErrors.phone && (
              <p
                id="checkout-phone-error"
                className="text-xs font-medium text-error"
              >
                {fieldErrors.phone}
              </p>
            )}
          </div>

          {/* PII Encryption Notice */}
          <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-3.5 flex items-start gap-2.5 text-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
              lock
            </span>
            <span>
              Τα προσωπικά σας στοιχεία αποστολής (διεύθυνση και τηλέφωνο)
              κρυπτογραφούνται με AES-256 πριν αποθηκευτούν στη βάση δεδομένων.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-primary-container text-on-primary-container hover:bg-inverse-primary disabled:opacity-60 disabled:cursor-not-allowed font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              {submitting ? 'progress_activity' : 'shopping_bag'}
            </span>
            <span>
              {submitting
                ? 'Καταχώρηση παραγγελίας...'
                : 'Ολοκλήρωση Παραγγελίας'}
            </span>
          </button>
        </form>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-xl font-bold text-on-surface">
              Σύνοψη Παραγγελίας
            </h2>
            <span className="text-xs font-semibold text-on-surface-variant bg-surface-container-low border border-surface-variant/30 px-2.5 py-1 rounded-full">
              {totalItems} {totalItems === 1 ? 'τεμάχιο' : 'τεμάχια'}
            </span>
          </div>

          <div className="divide-y divide-surface-variant/30 border-y border-surface-variant/30 max-h-80 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.productId}
                className="py-3 flex items-start justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-on-surface truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-on-surface-variant tabular-nums mt-0.5">
                    {item.quantity} × {priceFormatter.format(item.price)}
                  </p>
                </div>
                <span className="font-bold text-on-surface tabular-nums shrink-0">
                  {priceFormatter.format(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span>Έξοδα αποστολής</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Δωρεάν
              </span>
            </div>
            <div className="flex items-baseline justify-between pt-2 border-t border-surface-variant/30">
              <span className="text-base font-bold text-on-surface">
                Συνολικό Ποσό
              </span>
              <span className="font-headline text-2xl font-extrabold text-secondary tabular-nums">
                {priceFormatter.format(totalPrice)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}