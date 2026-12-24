import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  CookieConsentContext,
  type CookieConsentValue,
} from './useCookieConsent';

function readStoredConsent(): CookieConsentValue | null {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (raw === 'all' || raw === 'essential') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsentState] = useState<CookieConsentValue | null>(() =>
    readStoredConsent()
  );

  const setConsent = useCallback((value: CookieConsentValue) => {
    try {
      localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, value);
    } catch {
      // Ignore storage quota / private mode errors
    }
    setConsentState(value);
  }, []);

  const acceptAll = useCallback(() => setConsent('all'), [setConsent]);
  const acceptEssentialOnly = useCallback(
    () => setConsent('essential'),
    [setConsent]
  );

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === COOKIE_CONSENT_STORAGE_KEY) {
        setConsentState(readStoredConsent());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Πριν τη ρητή απόρριψη ("essential"), τα promo banners παραμένουν ορατά
  const marketingAllowed = consent !== 'essential';

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        hasDecided: consent !== null,
        marketingAllowed,
        acceptAll,
        acceptEssentialOnly,
        setConsent,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
}