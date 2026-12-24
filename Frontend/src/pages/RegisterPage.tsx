import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/useAuth';
import { RecaptchaWidget } from '../components/RecaptchaWidget';
import { isRecaptchaEnabled } from '../components/recaptchaConfig';

export function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [recaptchaResetSignal, setRecaptchaResetSignal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 3) {
      setError('Το όνομα χρήστη πρέπει να έχει τουλάχιστον 3 χαρακτήρες.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Εισάγετε μια έγκυρη διεύθυνση email.');
      return;
    }
    if (password.length < 6) {
      setError('Ο κωδικός πρόσβασης πρέπει να έχει τουλάχιστον 6 χαρακτήρες.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Οι κωδικοί πρόσβασης δεν ταιριάζουν.');
      return;
    }
    if (isRecaptchaEnabled && !recaptchaToken) {
      setError('Παρακαλούμε ολοκληρώστε την επαλήθευση reCAPTCHA.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        username: username.trim(),
        email: email.trim(),
        password,
        ...(recaptchaToken ? { recaptchaToken } : {}),
      });
      navigate('/', {
        state: {
          successMessage: `Ο λογαριασμός "${res.username}" δημιουργήθηκε με επιτυχία!`,
        },
      });
    } catch (err) {
      if (isRecaptchaEnabled) {
        setRecaptchaToken(null);
        setRecaptchaResetSignal((n) => n + 1);
      }
      if (axios.isAxiosError(err)) {
        const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
        setError(apiMsg || 'Η εγγραφή απέτυχε. Ελέγξτε τα στοιχεία σας.');
      } else {
        setError('Παρουσιάστηκε σφάλμα κατά την εγγραφή.');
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
            Δημιουργήστε τον λογαριασμό σας σε λίγα δευτερόλεπτα
          </p>
        </div>

        {/* Segmented Tabs */}
        <div className="mt-6 p-1 bg-surface-container-low rounded-xl flex items-center gap-1">
          <Link
            to="/login"
            className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-base">login</span>
            <span>Σύνδεση</span>
          </Link>
          <span className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 bg-primary-container text-on-primary-container shadow-sm">
            <span className="material-symbols-outlined text-base">person_add</span>
            <span>Εγγραφή</span>
          </span>
        </div>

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
            Δημιουργία λογαριασμού
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Αποκτήστε πρόσβαση σε παραγγελίες, καλάθι και ιστορικό αγορών.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-username" className="text-sm font-semibold text-on-surface">
              Όνομα χρήστη
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                badge
              </span>
              <input
                id="register-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="π.χ. nikos_tech"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-4 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-email" className="text-sm font-semibold text-on-surface">
              Email
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                mail
              </span>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.gr"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-4 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-password" className="text-sm font-semibold text-on-surface">
              Κωδικός πρόσβασης
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                key
              </span>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Τουλάχιστον 6 χαρακτήρες"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-4 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="register-confirm-password"
              className="text-sm font-semibold text-on-surface"
            >
              Επιβεβαίωση κωδικού
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none">
                check_circle
              </span>
              <input
                id="register-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Επαναλάβετε τον κωδικό"
                className="w-full bg-surface-container-low text-on-surface placeholder:text-outline pl-11 pr-4 py-2.5 rounded-xl border border-surface-variant/40 focus:outline-none focus:border-primary focus:bg-surface-container-high transition-colors"
              />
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
            <span>{submitting ? 'Δημιουργία...' : 'Δημιουργία λογαριασμού'}</span>
            <span className="material-symbols-outlined text-lg">person_add</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-on-surface-variant">
          Έχεις ήδη λογαριασμό;{' '}
          <Link to="/login" className="text-primary hover:underline font-semibold">
            Σύνδεση
          </Link>
        </p>
      </div>
    </div>
  );
}