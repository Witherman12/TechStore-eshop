import { createContext, useContext } from 'react';

export const COOKIE_CONSENT_STORAGE_KEY = 'techstore_cookie_consent';

export type CookieConsentValue = 'all' | 'essential';

export interface CookieConsentContextValue {
  consent: CookieConsentValue | null;
  hasDecided: boolean;
  marketingAllowed: boolean;
  acceptAll: () => void;
  acceptEssentialOnly: () => void;
  setConsent: (value: CookieConsentValue) => void;
}

export const CookieConsentContext =
  createContext<CookieConsentContextValue | null>(null);

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error(
      'useCookieConsent must be used within a CookieConsentProvider'
    );
  }
  return ctx;
}