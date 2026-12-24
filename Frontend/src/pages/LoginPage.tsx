import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/useAuth';
import { RecaptchaWidget } from '../components/RecaptchaWidget';
import { isRecaptchaEnabled } from '../components/recaptchaConfig';

interface LoginLocationState {
  from?: string;
}

function getSafeRedirectPath(from: unknown): string | null {
  if (typeof from !== 'string') return null;
  if (!from.startsWith('/') || from.startsWith('//')) return null;
  if (from === '/login' || from === '/register') return null;
  return from;
}

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [recaptchaResetSignal, setRecaptchaResetSignal] = useState(0);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = getSafeRedirectPath(
    (location.state as LoginLocationState | null)?.from
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Συμπλήρωσε όνομα χρήστη και κωδικό πρόσβασης.');
      return;
    }

    if (isRecaptchaEnabled && !recaptchaToken) {
      setError('Παρακαλούμε ολοκληρώστε την επαλήθευση reCAPTCHA.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({
                    username: username.trim(),
                    password,
                    ...(recaptchaToken ? { recaptchaToken } : {}),
                  });
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate('/', {
          state: { successMessage: `Επιτυχής σύνδεση! Καλώς ήρθες, ${res.username}.` },
        });
      }
    } catch (err) {
      if (isRecaptchaEnabled) {
        setRecaptchaToken(null);
        setRecaptchaResetSignal((n) => n + 1);
      }
      if (axios.isAxiosError(err)) {
        const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
        setError(apiMsg || 'Λάθος όνομα χρήστη ή κωδικός πρόσβασης.');
      } else {
        setError('Παρουσιάστηκε σφάλμα κατά τη σύνδεση.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-180px)] flex items-center justify-center py-10 px-4 overflow-hidden">
      <div className="absolute -top-32 -left-28 w-96 h-96 rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-36 -right-28 w-[420px] h-[420px] rounded-full bg-secondary/10 blur-[130px] pointer-events-none" />

      <div className="relative w-full max-w-[440px] bg-surface-container border border-surface-variant/40 rounded-2xl shadow-xl p-6 sm:p-8 flex flex-col">
        {/* Brand Badge */}
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-surface-container-high text-primary flex items-center justify-center shadow-inner">
            <span className="material-symbols-outlined text-[30px]">terminal</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <span className="font-headline text-xl font-bold text-on-surface tracking-tight">
              TechStore
            </span>
            <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[11px] text-secondary font-semibold">
              ID
            </span>
          </div>
          <p className="mt-1 text-sm text-on-surface-variant">
            Η πύλη σας στον κόσμο της premium τεχνολογίας
          </p>
        </div>

        {/* Segmented Tabs */}
        <div className="mt-6 p-1 bg-surface-container-low rounded-xl flex items-center gap-1">
          <span className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 bg-primary-container text-on-primary-container shadow-sm">
            <span className="material-symbols-outlined text-base">login</span>
            <span>Σύνδεση</span>
          </span>
          <Link
            to="/register"
            state={location.state}
            className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-base">person_add</span>
            <span>Εγγραφή</span>
          </Link>
        </div>

        {/* Info Banner όταν ήρθε από /checkout */}
        {redirectTo === '/checkout' && !error && (
          <div
            role="status"
            className="mt-4 bg-primary-container/15 border border-primary/30 text-on-surface rounded-xl p-3 flex items-start gap-2.5 text-xs"
          >
            <span className="material-symbols-outlined text-primary text-[18px] mt-0.5 shrink-0">
              shopping_cart_checkout
            </span>
            <p className="leading-snug">
              Συνδεθείτε για να ολοκληρώσετε την παραγγελία σας. Το καλάθι σας
              παραμένει αποθηκευμένο.
            </p>
          </div>
        )}

        {/* Error Alert (διατηρεί .alert-error για το auth.spec.ts) */}
        {error && (
          <div
            role="alert"
            className="alert-error mt-4 bg-error-container/80 text-on-error-container rounded-xl p-3 flex items-start gap-2.5"
          >
            <span className="material-symbols-outlined text-error text-[20px] mt-0.5 shrink-0">
              error
            </span>
            <p className="text-sm leading-snug">{error}</p>
          </div>
        )}

        <div className="mt-5 mb-4">
          <h1 className="font-headline text-xl font-bold text-on-surface">
            Σύνδεση στον λογαριασμό σου
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Εισάγετε τα στοιχεία σας για πρόσβαση στο TechStore.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-username" className="text-sm font-semibold text-on-surface">
              Όνομα χρήστη
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                person
              </span>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="π.χ. giannis_p"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-4 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="text-sm font-semibold text-on-surface">
              Κωδικός πρόσβασης
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                lock
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-11 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
              <button
                type="button"
                aria-label="Εμφάνιση κωδικού"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px] block">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <RecaptchaWidget
            onVerify={setRecaptchaToken}
            resetSignal={recaptchaResetSignal}
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 py-2.5 px-4 bg-primary-container text-on-primary-container font-semibold rounded-xl hover:bg-inverse-primary active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary-container/25 cursor-pointer"
          >
            <span>{submitting ? 'Σύνδεση...' : 'Σύνδεση'}</span>
            <span className="material-symbols-outlined text-lg">arrow_forward</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-on-surface-variant">
          Δεν έχεις λογαριασμό;{' '}
          <Link
            to="/register"
            state={location.state}
            className="text-primary hover:underline font-semibold"
          >
            Εγγραφή
          </Link>
        </p>

        <div className="mt-6 pt-4 border-t border-surface-variant/40 flex items-center justify-center gap-5 text-xs text-on-surface-variant">
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px] text-secondary">
              verified_user
            </span>
            BCrypt Secured
          </span>
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px] text-secondary">shield</span>
            GDPR Ready
          </span>
        </div>
      </div>
    </div>
  );
}