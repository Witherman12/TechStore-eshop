import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="w-full bg-surface-container-lowest text-on-surface-variant border-t border-surface-variant/30 pt-10 pb-6 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 md:grid-cols-[1.35fr_0.85fr_1fr] gap-10 pb-8 border-b border-surface-variant/30">
          <div className="space-y-3">
            <div className="flex items-center gap-2 min-h-7">
              <div className="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">terminal</span>
              </div>
              <span className="font-headline text-lg font-bold text-on-surface">TechStore</span>
            </div>
            <p className="text-sm text-on-surface-variant max-w-sm leading-relaxed">
              Ο προορισμός σας για καταναλωτικά ηλεκτρονικά, υπολογιστές υψηλών επιδόσεων και gaming εξοπλισμό.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface min-h-7 flex items-center">
              Γρήγορη Πλοήγηση
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/" className="hover:text-primary transition-colors">
                  Κατάλογος Προϊόντων
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-primary transition-colors">
                  Καλάθι Αγορών
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-primary transition-colors">
                  Οι Παραγγελίες μου
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-primary transition-colors">
                  Λογαριασμός Χρήστη
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface min-h-7 flex items-center">
              Ασφάλεια & Απόρρητο
            </h4>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Κρυπτογράφηση δεδομένων, συμμόρφωση GDPR και ασφαλείς συναλλαγές.
            </p>
            <Link
              to="/profile/privacy"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline pt-0.5"
            >
              <span className="material-symbols-outlined text-[16px]">shield</span>
              <span>Διαχείριση Απορρήτου & GDPR</span>
            </Link>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-on-surface-variant">
          <p>© 2026 TechStore Greece. Όλα τα δικαιώματα διατηρούνται.</p>
          <p>Ειδικά Θέματα Τεχνολογίας Λογισμικού</p>
        </div>
      </div>
    </footer>
  );
}