import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { userApi } from '../api/userApi';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { useCookieConsent } from '../context/useCookieConsent';

const DELETE_CONFIRM_WORD = 'ΔΙΑΓΡΑΦΗ';

export function PrivacyPage() {
  const { user, logout } = useAuth();
  const { clearCart } = useCart();
  const { consent, marketingAllowed, acceptAll, acceptEssentialOnly } = useCookieConsent();
  const navigate = useNavigate();

  const pendingLogoutRef = useRef(false);
  const clearCartRef = useRef(clearCart);
  const logoutRef = useRef(logout);

  useEffect(() => {
    clearCartRef.current = clearCart;
    logoutRef.current = logout;
  }, [clearCart, logout]);

  useEffect(() => {
    return () => {
      if (pendingLogoutRef.current) {
        clearCartRef.current();
        logoutRef.current();
      }
    };
  }, []);

  const [exporting, setExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === 'Admin';
  const canConfirmDelete =
    confirmInput.trim().toUpperCase() === DELETE_CONFIRM_WORD ||
    confirmInput.trim().toUpperCase() === 'DELETE';

  useEffect(() => {
    if (!deleteModalOpen || deleting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeleteModalOpen(false);
        setConfirmInput('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModalOpen, deleting]);

  async function handleExportData() {
    setExporting(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const exportPayload = await userApi.exportMyData();
      const jsonString = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonString], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = 'techstore-my-data.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setStatusMessage(
        'Η εξαγωγή ολοκληρώθηκε! Το αρχείο techstore-my-data.json κατέβηκε στη συσκευή σας.'
      );
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const apiMsg = (err.response?.data as { message?: string } | undefined)
          ?.message;
        setErrorMessage(
          apiMsg || 'Δεν ήταν δυνατή η εξαγωγή των προσωπικών σας δεδομένων.'
        );
      } else {
        setErrorMessage('Παρουσιάστηκε σφάλμα δικτύου κατά την εξαγωγή.');
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmDeleteAccount() {
    if (!canConfirmDelete || deleting) return;

    setDeleting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await userApi.deleteMyAccount();
      pendingLogoutRef.current = true;
      navigate('/', {
        replace: true,
        state: {
          successMessage:
            'Ο λογαριασμός σας διαγράφηκε και τα προσωπικά σας δεδομένα ανωνυμοποιήθηκαν επιτυχώς.',
        },
      });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const apiMsg = (err.response?.data as { message?: string } | undefined)
          ?.message;
        setErrorMessage(
          apiMsg || 'Δεν ήταν δυνατή η διαγραφή του λογαριασμού σας.'
        );
      } else {
        setErrorMessage('Παρουσιάστηκε σφάλμα δικτύου κατά τη διαγραφή.');
      }
      setDeleteModalOpen(false);
      setConfirmInput('');
    } finally {
      setDeleting(false);
    }
  }

  function handleConsentChange(mode: 'all' | 'essential') {
    setErrorMessage(null);
    if (mode === 'all') {
      acceptAll();
      setStatusMessage(
        'Ενημερώθηκαν οι προτιμήσεις cookies: αποδοχή όλων (προωθητικά banners ενεργά).'
      );
    } else {
      acceptEssentialOnly();
      setStatusMessage(
        'Ενημερώθηκαν οι προτιμήσεις cookies: μόνο απαραίτητα (προωθητικά banners ανενεργά).'
      );
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider mb-1">
          <span className="inline-block w-2 h-2 rounded-full bg-secondary" />
          <span>Συμμόρφωση GDPR</span>
        </div>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
          Απόρρητο & Προσωπικά Δεδομένα
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Διαχειριστείτε τις προτιμήσεις cookies, εξάγετε αντίγραφο των δεδομένων
          σας ή ασκήστε το δικαίωμα διαγραφής λογαριασμού.
        </p>
      </div>

      {/* Feedback Banners */}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              check_circle
            </span>
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Κλείσιμο μηνύματος"
            onClick={() => setStatusMessage(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="alert-error rounded-xl bg-error-container/80 text-on-error-container px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-error text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Κλείσιμο σφάλματος"
            onClick={() => setErrorMessage(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Account Summary */}
      {user && (
        <section className="rounded-2xl bg-surface-container border border-surface-variant/40 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-primary-container/20 text-primary flex items-center justify-center font-headline text-xl font-bold uppercase shrink-0">
              {user.username.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {user.username}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-secondary text-xs font-semibold">
                  {user.role}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant">{user.email}</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-on-surface-variant bg-surface-container-low border border-surface-variant/30 px-3.5 py-2 rounded-xl self-start sm:self-auto">
            <span className="material-symbols-outlined text-primary text-[18px]">
              verified_user
            </span>
            <span>Κρυπτογραφημένα Προσωπικά Δεδομένα</span>
          </div>
        </section>
      )}

      {/* Cookie Preferences */}
      <section className="rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">
                cookie
              </span>
            </div>
            <div>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                Προτιμήσεις Cookies & Διαφημίσεων
              </h2>
              <p className="text-sm text-on-surface-variant mt-0.5">
                Επιλέξτε αν επιτρέπετε την προβολή προωθητικών banners στον
                κατάλογο. Τα απαραίτητα cookies σύνδεσης και καλαθιού παραμένουν
                πάντα ενεργά.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-surface-container-low border border-surface-variant/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant block">
              Τρέχουσα Επιλογή
            </span>
            <span
              data-testid="cookie-consent-status"
              className="font-semibold text-on-surface mt-0.5 block"
            >
              {consent === 'essential'
                ? 'Μόνο απαραίτητα (διαφημιστικά banners ανενεργά)'
                : consent === 'all'
                  ? 'Αποδοχή όλων (διαφημιστικά banners ενεργά)'
                  : 'Προεπιλογή — δεν έχει αποθηκευτεί επιλογή ακόμη'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleConsentChange('essential')}
              aria-pressed={!marketingAllowed}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                !marketingAllowed
                  ? 'bg-primary-container text-on-primary-container border-primary-container shadow-sm'
                  : 'bg-surface-container text-on-surface border-surface-variant/50 hover:bg-surface-container-high'
              }`}
            >
              Μόνο απαραίτητα
            </button>
            <button
              type="button"
              onClick={() => handleConsentChange('all')}
              aria-pressed={consent === 'all'}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                consent === 'all'
                  ? 'bg-primary-container text-on-primary-container border-primary-container shadow-sm'
                  : 'bg-surface-container text-on-surface border-surface-variant/50 hover:bg-surface-container-high'
              }`}
            >
              Αποδοχή όλων
            </button>
          </div>
        </div>
      </section>

      {/* Data Export */}
      <section className="rounded-2xl bg-surface-container border border-surface-variant/40 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">
              download
            </span>
          </div>
          <div>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Εξαγωγή Προσωπικών Δεδομένων (Δικαίωμα Φορητότητας)
            </h2>
            <p className="text-sm text-on-surface-variant mt-0.5 max-w-xl">
              Κατεβάστε ένα αρχείο{' '}
              <code className="font-mono text-xs bg-surface-container-low px-1.5 py-0.5 rounded">
                techstore-my-data.json
              </code>{' '}
              με τα στοιχεία του προφίλ σας και το πλήρες ιστορικό των
              παραγγελιών σας.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportData()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container hover:bg-inverse-primary disabled:opacity-60 text-sm font-semibold transition-colors shadow-sm shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            {exporting ? 'progress_activity' : 'file_download'}
          </span>
          <span>
            {exporting ? 'Εξαγωγή...' : 'Εξαγωγή Δεδομένων (JSON)'}
          </span>
        </button>
      </section>

      {/* Danger Zone: Account Deletion / Anonymization */}
      <section className="rounded-2xl bg-surface-container border border-error/40 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-error-container/70 text-error flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">
              delete_forever
            </span>
          </div>
          <div>
            <h2 className="font-headline text-lg font-bold text-error">
              Διαγραφή Λογαριασμού (Δικαίωμα στη Λήθη)
            </h2>
            <p className="text-sm text-on-surface-variant mt-0.5 max-w-xl">
              Ανωνυμοποιεί μόνιμα το όνομα χρήστη, το email και τα στοιχεία
              αποστολής όλων των παραγγελιών σας, απενεργοποιώντας την πρόσβαση
              στον λογαριασμό. Η ενέργεια δεν μπορεί να αναιρεθεί.
            </p>
            {isAdmin && (
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1.5">
                Οι λογαριασμοί διαχειριστή (Admin) δεν μπορούν να διαγραφούν από
                αυτή τη σελίδα.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isAdmin}
          onClick={() => {
            setErrorMessage(null);
            setConfirmInput('');
            setDeleteModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-600/15 text-red-700 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white border border-red-600/40 disabled:opacity-45 disabled:cursor-not-allowed text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            person_remove
          </span>
          <span>Διαγραφή Λογαριασμού</span>
        </button>
      </section>

      {/* Strict Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => {
            if (!deleting) {
              setDeleteModalOpen(false);
              setConfirmInput('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-dialog-title"
            className="w-full max-w-md rounded-2xl bg-surface-container border border-error/40 p-6 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-error-container/80 text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-2xl">
                  warning
                </span>
              </div>
              <div>
                <h2
                  id="delete-account-dialog-title"
                  className="font-headline text-lg font-bold text-on-surface"
                >
                  Μόνιμη Διαγραφή Λογαριασμού
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Αυτή η ενέργεια είναι μη αναστρέψιμη.
                </p>
              </div>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              Τα προσωπικά σας στοιχεία και τα στοιχεία αποστολής παλαιότερων
              παραγγελιών θα ανωνυμοποιηθούν οριστικά και θα αποσυνδεθείτε
              αμέσως. Για να επιβεβαιώσετε, πληκτρολογήστε{' '}
              <strong className="font-mono text-error">
                {DELETE_CONFIRM_WORD}
              </strong>{' '}
              παρακάτω:
            </p>

            <input
              id="delete-account-confirm-input"
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={`Πληκτρολογήστε ${DELETE_CONFIRM_WORD}`}
              disabled={deleting}
              autoFocus
              className="w-full rounded-xl bg-surface-container-low border border-surface-variant/50 px-4 py-2.5 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-error focus:bg-surface-container-high transition-colors"
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteModalOpen(false);
                  setConfirmInput('');
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/40 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Ακύρωση
              </button>
              <button
                type="button"
                disabled={!canConfirmDelete || deleting}
                onClick={() => void handleConfirmDeleteAccount()}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/40 disabled:text-white/70 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {deleting ? 'progress_activity' : 'delete_forever'}
                </span>
                <span>
                  {deleting ? 'Διαγραφή...' : 'Οριστική Διαγραφή'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}