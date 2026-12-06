import { Link, NavLink, Outlet } from 'react-router-dom';

interface AdminNavItem {
  to: string;
  label: string;
  icon: string;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { to: '/admin/categories', label: 'Κατηγορίες', icon: 'category' },
  { to: '/admin/inventory', label: 'Αποθήκη Προϊόντων', icon: 'inventory_2' },
  { to: '/admin/orders', label: 'Παραγγελίες', icon: 'receipt_long' },
];

export function AdminLayout() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <aside
          aria-label="Πλοήγηση Admin Panel"
          className="w-full lg:w-64 shrink-0 rounded-2xl border border-surface-variant/40 bg-surface/80 p-4 shadow-sm lg:sticky lg:top-24"
        >
          <div className="flex items-center gap-2.5 px-3 pb-4 mb-3 border-b border-surface-variant/30">
            <span className="material-symbols-outlined text-primary text-xl">
              admin_panel_settings
            </span>
            <div>
              <p className="font-headline text-sm font-bold text-on-surface leading-tight">
                Admin Panel
              </p>
              <p className="text-xs text-on-surface-variant">Διαχείριση TechStore</p>
            </div>
          </div>

          <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {ADMIN_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/30'
                  }`
                }
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:block mt-6 pt-4 border-t border-surface-variant/30">
            <Link
              to="/"
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/30 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Επιστροφή στον Κατάλογο</span>
            </Link>
          </div>
        </aside>

        <section className="flex-1 w-full min-w-0">
          <Outlet />
        </section>
      </div>
    </div>
  );
}