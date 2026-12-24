import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { useTheme } from '../context/themeContext';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems } = useCart();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-4 py-1.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
      isActive
        ? 'bg-primary-container text-on-primary-container shadow-sm'
        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
    }`;

  return (
    <header className="sticky top-0 z-50 w-full bg-surface/90 backdrop-blur-xl border-b border-surface-variant/40 shadow-sm">
      <div className="max-w-7xl mx-auto h-18 px-4 sm:px-8 flex items-center justify-between gap-4">
        {/* Brand & Main Navigation */}
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[20px]">terminal</span>
            </div>
            <span className="font-headline text-xl font-bold tracking-tight text-on-surface group-hover:text-primary transition-colors">
              TechStore
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 p-1 bg-surface-container-low rounded-xl">
            <NavLink to="/" end className={navLinkClass}>
              Κατάλογος
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/orders" className={navLinkClass}>
                  Οι Παραγγελίες μου
                </NavLink>
                <NavLink to="/profile/privacy" className={navLinkClass}>
                  Απόρρητο
                </NavLink>
              </>
            )}
            {isAuthenticated && user?.role === 'Admin' && (
              <NavLink to="/admin/categories" className={navLinkClass}>
                Admin Panel
              </NavLink>
            )}
          </nav>
        </div>

        {/* Right Actions: Theme, Cart, Auth */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Εναλλαγή Θέματος"
            title={theme === 'dark' ? 'Φωτεινό Θέμα' : 'Σκοτεινό Θέμα'}
            className="p-2 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined block text-[20px]">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          <Link
            to="/cart"
            aria-label={`Καλάθι αγορών (${totalItems} είδη)`}
            className="relative p-2 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined block text-[20px]">shopping_cart</span>
            <span
              data-testid="cart-badge"
              className={`absolute -top-1 -right-1 flex min-w-5 h-5 px-1 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                totalItems > 0
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container-highest text-on-surface-variant'
              }`}
            >
              {totalItems > 99 ? '99+' : totalItems}
            </span>
          </Link>

          <div className="h-7 w-px bg-surface-variant/60" />

          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-primary-container/20 text-primary flex items-center justify-center font-bold text-sm uppercase">
                  {user.username.charAt(0)}
                </div>
                <div className="flex flex-col text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-on-surface leading-none">
                      {user.username}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[11px] text-secondary leading-none font-semibold">
                      {user.role}
                    </span>
                  </div>
                  <span className="hidden sm:inline text-[11px] text-on-surface-variant leading-none mt-1">
                    {user.email}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span className="hidden sm:inline">Αποσύνδεση</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
              >
                Σύνδεση
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-primary-container text-on-primary-container hover:bg-inverse-primary transition-colors shadow-sm"
              >
                Εγγραφή
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <nav
        aria-label="Κινητή πλοήγηση"
        className="md:hidden border-t border-surface-variant/30 px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-surface/95"
      >
        <NavLink to="/" end className={navLinkClass}>
          Κατάλογος
        </NavLink>
        {isAuthenticated && (
          <>
            <NavLink to="/orders" className={navLinkClass}>
              Οι Παραγγελίες μου
            </NavLink>
            <NavLink to="/profile/privacy" className={navLinkClass}>
              Απόρρητο
            </NavLink>
          </>
        )}
        {isAuthenticated && user?.role === 'Admin' && (
          <NavLink to="/admin/categories" className={navLinkClass}>
            Admin Panel
          </NavLink>
        )}
      </nav>
    </header>
  );
}