import { Link } from 'react-router-dom';
import { useCookieConsent } from '../context/useCookieConsent';

export function CookieConsentBanner() {
  const { hasDecided, acceptAll, acceptEssentialOnly } = useCookieConsent();

  if (hasDecided) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Ρυθμίσεις Cookies"
      data-testid="cookie-consent-banner"
      className="fixed bottom-4 inset-x-4 z-40 max-w-5xl mx-auto rounded-2xl bg-surface-container/95 backdrop-blur-xl border border-surface-variant/50 shadow-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">cookie</span>
          </div>
          <div className="text-sm">
            <p className="font-headline font-bold text-on-surface">
              Προτιμήσεις Cookies & Απορρήτου (GDPR)
            </p>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5 leading-relaxed">
              Χρησιμοποιούμε απαραίτητα cookies για τη λειτουργία του καλαθιού και
              της σύνδεσης, καθώς και cookies προώθησης για τα διαφημιστικά
              banners. Μπορείτε να αλλάξετε την επιλογή σας οποτεδήποτε από τη{' '}
              <Link
                to="/profile/privacy"
                className="text-primary font-semibold hover:underline"
              >
                Διαχείριση Απορρήτου
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={acceptEssentialOnly}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-on-surface bg-surface-container-low hover:bg-surface-container-high border border-surface-variant/50 transition-colors cursor-pointer"
          >
            Μόνο απαραίτητα
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-primary-container text-on-primary-container hover:bg-inverse-primary transition-colors shadow-sm cursor-pointer"
          >
            Αποδοχή όλων
          </button>
        </div>
      </div>
    </aside>
  );
}