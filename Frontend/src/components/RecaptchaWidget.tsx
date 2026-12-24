import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/themeContext';
import { RECAPTCHA_SITE_KEY, isRecaptchaEnabled } from './recaptchaConfig';

interface GrecaptchaInstance {
  ready: (cb: () => void) => void;
  render: (
    container: HTMLElement,
    params: {
      sitekey: string;
      theme?: 'light' | 'dark';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaInstance;
  }
}

let recaptchaScriptPromise: Promise<void> | null = null;

function loadRecaptchaScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (window.grecaptcha) {
    return new Promise((resolve) => window.grecaptcha!.ready(resolve));
  }
  if (recaptchaScriptPromise) {
    return recaptchaScriptPromise;
  }

  recaptchaScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit&hl=el';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.grecaptcha) {
        window.grecaptcha.ready(resolve);
      } else {
        resolve();
      }
    };
    script.onerror = () => {
      recaptchaScriptPromise = null;
      reject(new Error('Αποτυχία φόρτωσης Google reCAPTCHA.'));
    };
    document.head.appendChild(script);
  });

  return recaptchaScriptPromise;
}

interface RecaptchaWidgetProps {
  onVerify: (token: string | null) => void;
  resetSignal?: number;
}

export function RecaptchaWidget({
  onVerify,
  resetSignal = 0,
}: RecaptchaWidgetProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const onVerifyRef = useRef(onVerify);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    if (!isRecaptchaEnabled) return;

    let cancelled = false;
    const host = containerRef.current;
    if (!host) return;

    const mountNode = document.createElement('div');
    host.appendChild(mountNode);

    loadRecaptchaScript()
      .then(() => {
        if (cancelled || !window.grecaptcha) return;
        setLoadError(null);
        widgetIdRef.current = window.grecaptcha.render(mountNode, {
          sitekey: RECAPTCHA_SITE_KEY,
          theme: theme === 'dark' ? 'dark' : 'light',
          callback: (token: string) => onVerifyRef.current(token),
          'expired-callback': () => onVerifyRef.current(null),
          'error-callback': () => onVerifyRef.current(null),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            'Δεν ήταν δυνατή η φόρτωση του reCAPTCHA. Ελέγξτε τη σύνδεσή σας.'
          );
          onVerifyRef.current(null);
        }
      });

    return () => {
      cancelled = true;
      widgetIdRef.current = null;
      mountNode.remove();
    };
  }, [theme]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current !== null && window.grecaptcha) {
      try {
        window.grecaptcha.reset(widgetIdRef.current);
      } catch {
        // Ignore if widget is already unmounted
      }
    }
  }, [resetSignal]);

  if (!isRecaptchaEnabled) {
    return null;
  }

  return (
    <div className="flex flex-col items-center gap-1.5 pt-1">
      <div
        className={`w-[300px] h-[74px] overflow-hidden rounded-lg border border-surface-variant/40 ${
          loadError ? 'hidden' : ''
        }`}
      >
        <div
          ref={containerRef}
          data-testid="recaptcha-widget"
          className="-ml-[2px] -mt-[2px]"
        />
      </div>
      {loadError && (
        <p className="text-xs text-error text-center">{loadError}</p>
      )}
    </div>
  );
}