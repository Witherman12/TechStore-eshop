import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bannerApi } from '../api/bannerApi';
import type { AdBannerDto, AdSlotPosition } from '../types/catalog';

interface AdSlotProps {
  position?: AdSlotPosition;
  adSenseSlotId?: string;
  className?: string;
}

const ADSENSE_CLIENT_ID = import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined;

export function AdSlot({
  position = 'top',
  adSenseSlotId,
  className = '',
}: AdSlotProps) {
  const [banner, setBanner] = useState<AdBannerDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const consent = localStorage.getItem('techstore_cookie_consent');
  const marketingAllowed = consent !== 'essential';

  useEffect(() => {
    if (!marketingAllowed) return;

    let cancelled = false;

    async function fetchBanner() {
      try {
        const banners = await bannerApi.getActiveBanners();
        if (cancelled) return;
        const matched =
          banners.find((b) => b.slotPosition === position) ?? banners[0] ?? null;
        setBanner(matched);
      } catch {
        // Fallback placeholder handles empty/offline API cleanly
        if (!cancelled) setBanner(null);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    void fetchBanner();
    return () => {
      cancelled = true;
    };
  }, [position, marketingAllowed]);

  if (!marketingAllowed || dismissed) {
    return null;
  }

  // Production Google AdSense slot when configured via env
  if (ADSENSE_CLIENT_ID && adSenseSlotId) {
    return (
      <div
        aria-label="Διαφήμιση"
        className={`w-full rounded-xl bg-surface-container-low border border-surface-variant/40 p-3 text-center ${className}`}
      >
        <span className="text-[10px] uppercase tracking-wider text-outline block mb-1">
          Διαφήμιση
        </span>
        <ins
          className="adsbygoogle block"
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={adSenseSlotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  const isExternal = banner?.targetUrl?.startsWith('http');

  const renderTargetLink = (label: string) => {
    if (!banner?.targetUrl) return null;
    if (isExternal) {
      return (
        <a
          href={banner.targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold hover:bg-inverse-primary transition-colors shrink-0"
        >
          <span>{label}</span>
          <span className="material-symbols-outlined text-sm">open_in_new</span>
        </a>
      );
    }
    return (
      <Link
        to={banner.targetUrl}
        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold hover:bg-inverse-primary transition-colors shrink-0"
      >
        <span>{label}</span>
        <span className="material-symbols-outlined text-sm">arrow_forward</span>
      </Link>
    );
  };

  if (position === 'sidebar') {
    return (
      <aside
        aria-label="Προωθητικό Banner"
        className={`rounded-2xl bg-surface-container border border-surface-variant/40 overflow-hidden shadow-sm ${className}`}
      >
        {banner?.imageUrl && (
          <img
            src={banner.imageUrl}
            alt={banner.title}
            className="w-full h-36 object-cover"
          />
        )}
        <div className="p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
              Διαφήμιση / Promo
            </span>
            <button
              type="button"
              aria-label="Κλείσιμο διαφήμισης"
              onClick={() => setDismissed(true)}
              className="text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
          <p className="text-sm font-semibold text-on-surface">
            {banner?.title ??
              (loaded
                ? 'Προσφορές Εβδομάδας — Ανακαλύψτε επιλεγμένα tech προϊόντα'
                : 'Φόρτωση προσφορών...')}
          </p>
          {renderTargetLink('Προβολή')}
        </div>
      </aside>
    );
  }

  return (
    <div
      id="promo-banner"
      aria-label="Προωθητικό Banner"
      className={`w-full bg-gradient-to-r from-surface-container-high via-surface-container to-surface-container-high border-b border-surface-variant/40 px-4 sm:px-8 py-2.5 ${className}`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[11px] font-semibold shrink-0">
            Διαφήμιση / Promo
          </span>
          {banner?.imageUrl && (
            <img
              src={banner.imageUrl}
              alt=""
              className="hidden sm:block h-7 w-12 rounded object-cover shrink-0"
            />
          )}
          <p className="text-sm text-on-surface truncate">
            {banner ? (
              <span className="font-semibold text-secondary">{banner.title}</span>
            ) : (
              <>
                <span className="font-semibold text-secondary">Προσφορές TechStore</span>{' '}
                — Νέες αφίξεις σε περιφερειακά & εξοπλισμό υψηλών επιδόσεων
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {renderTargetLink('Δείτε περισσότερα')}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Κλείσιμο προωθητικού banner"
            className="flex items-center gap-1 text-xs text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <span className="hidden sm:inline">Κλείσιμο</span>
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>
      </div>
    </div>
  );
}