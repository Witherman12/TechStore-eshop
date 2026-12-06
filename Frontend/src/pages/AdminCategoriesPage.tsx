import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { categoryApi } from '../api/categoryApi';
import type { CategoryDto } from '../types/catalog';

interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

function extractApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    if (data?.message && data.message.trim().length > 0) {
      return data.message;
    }
    if (data?.errors) {
      const firstError = Object.values(data.errors).flat()[0];
      if (firstError) {
        return firstError;
      }
    }
    if (error.response?.status === 409) {
      return 'Η ενέργεια δεν μπορεί να ολοκληρωθεί λόγω σύγκρουσης δεδομένων (409 Conflict).';
    }
    if (error.response?.status === 403) {
      return 'Δεν έχετε δικαιώματα διαχειριστή για αυτή την ενέργεια.';
    }
  }
  return fallback;
}

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create / Edit Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formValidationError, setFormValidationError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirmation Modal state
  const [deletingCategory, setDeletingCategory] = useState<CategoryDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadCategories() {
      try {
        const data = await categoryApi.getCategories();
        if (isActive) {
          setCategories(data);
          setLoadError(null);
        }
      } catch (err) {
        if (isActive) {
          setLoadError(
            extractApiError(err, 'Δεν ήταν δυνατή η φόρτωση των κατηγοριών. Ελέγξτε τον server.')
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadCategories();

    return () => {
      isActive = false;
    };
  }, []);

  async function handleRetry() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await categoryApi.getCategories();
      setCategories(data);
    } catch (err) {
      setLoadError(
        extractApiError(err, 'Δεν ήταν δυνατή η φόρτωση των κατηγοριών. Ελέγξτε τον server.')
      );
    } finally {
      setIsLoading(false);
    }
  }

  function openCreateModal() {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setFormValidationError(null);
    setFormApiError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function openEditModal(category: CategoryDto) {
    setEditingCategory(category);
    setName(category.name);
    setDescription(category.description ?? '');
    setFormValidationError(null);
    setFormApiError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function closeFormModal() {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setEditingCategory(null);
    setFormValidationError(null);
    setFormApiError(null);
  }

  function validateForm(trimmedName: string, trimmedDescription: string): string | null {
    if (!trimmedName) {
      return 'Το όνομα κατηγορίας είναι υποχρεωτικό.';
    }
    if (trimmedName.length > 100) {
      return 'Το όνομα κατηγορίας δεν μπορεί να υπερβαίνει τους 100 χαρακτήρες.';
    }
    if (trimmedDescription.length > 500) {
      return 'Η περιγραφή δεν μπορεί να υπερβαίνει τους 500 χαρακτήρες.';
    }
    return null;
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormValidationError(null);
    setFormApiError(null);

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const validationError = validateForm(trimmedName, trimmedDescription);

    if (validationError) {
      setFormValidationError(validationError);
      return;
    }

    setIsSubmitting(true);
    setSuccessMessage(null);
    setActionError(null);

    try {
      if (editingCategory) {
        const updated = await categoryApi.update(editingCategory.id, {
          name: trimmedName,
          description: trimmedDescription,
        });
        setCategories((prev) =>
          prev.map((cat) => (cat.id === updated.id ? updated : cat))
        );
        setSuccessMessage(`Η κατηγορία «${updated.name}» ενημερώθηκε επιτυχώς.`);
      } else {
        const created = await categoryApi.create({
          name: trimmedName,
          description: trimmedDescription,
        });
        setCategories((prev) => [...prev, created]);
        setSuccessMessage(`Η κατηγορία «${created.name}» δημιουργήθηκε επιτυχώς.`);
      }
      setIsFormOpen(false);
      setEditingCategory(null);
    } catch (err) {
      setFormApiError(
        extractApiError(
          err,
          editingCategory
            ? 'Αποτυχία ενημέρωσης κατηγορίας.'
            : 'Αποτυχία δημιουργίας κατηγορίας.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function openDeleteModal(category: CategoryDto) {
    setDeletingCategory(category);
    setActionError(null);
    setSuccessMessage(null);
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setDeletingCategory(null);
  }

  async function handleConfirmDelete() {
    if (!deletingCategory) return;

    setIsDeleting(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      await categoryApi.remove(deletingCategory.id);
      setCategories((prev) => prev.filter((cat) => cat.id !== deletingCategory.id));
      setSuccessMessage(`Η κατηγορία «${deletingCategory.name}» διαγράφηκε επιτυχώς.`);
      setDeletingCategory(null);
    } catch (err) {
      setActionError(
        extractApiError(
          err,
          'Δεν ήταν δυνατή η διαγραφή της κατηγορίας. Ενδέχεται να περιέχει συνδεδεμένα προϊόντα.'
        )
      );
      setDeletingCategory(null);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Διαχείριση Καταλόγου
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
            Διαχείριση Κατηγοριών
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Δημιουργία, επεξεργασία και διαγραφή κατηγοριών προϊόντων του TechStore.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold shadow-sm hover:bg-blue-500 transition-opacity cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Νέα Κατηγορία</span>
        </button>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-400 text-[20px]">
              check_circle
            </span>
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Κλείσιμο μηνύματος"
            className="text-emerald-300/80 hover:text-emerald-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="alert-error flex items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-red-400 text-[20px]">error</span>
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Κλείσιμο σφάλματος"
            className="text-red-300/80 hover:text-red-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Content Card */}
      <div className="rounded-2xl border border-surface-variant/40 bg-surface/80 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-variant/30">
          <h2 className="font-headline text-base font-semibold text-on-surface">
            Κατηγορίες Προϊόντων
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-variant/40 bg-surface-variant/20 px-3 py-1 text-xs font-medium text-on-surface-variant">
            Σύνολο: <strong className="text-on-surface">{categories.length}</strong>
          </span>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-on-surface-variant">
            Φόρτωση κατηγοριών...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 rounded-xl border border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer"
            >
              Δοκιμή ξανά
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-on-surface">
              Δεν υπάρχουν καταχωρημένες κατηγορίες.
            </p>
            <p className="text-xs text-on-surface-variant">
              Πατήστε «Νέα Κατηγορία» για να προσθέσετε την πρώτη κατηγορία του καταστήματος.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-variant/30 bg-surface-variant/15 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3.5 px-5">Όνομα</th>
                  <th className="py-3.5 px-5">Περιγραφή</th>
                  <th className="py-3.5 px-5 text-center">Προϊόντα</th>
                  <th className="py-3.5 px-5 text-right">Ενέργειες</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/25 text-sm">
                {categories.map((category) => {
                  const count = category.productCount ?? 0;
                  return (
                    <tr
                      key={category.id}
                      className="hover:bg-surface-variant/10 transition-colors"
                    >
                      <td className="py-4 px-5 font-semibold text-on-surface whitespace-nowrap">
                        {category.name}
                      </td>
                      <td className="py-4 px-5 text-on-surface-variant max-w-md">
                        {category.description?.trim() ? (
                          <span className="line-clamp-2">{category.description}</span>
                        ) : (
                          <span className="italic opacity-60">Χωρίς περιγραφή</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center whitespace-nowrap">
                        <span className="inline-flex items-center justify-center min-w-8 rounded-full border border-surface-variant/40 bg-surface-variant/20 px-2.5 py-0.5 text-xs font-semibold text-on-surface">
                          {count}
                        </span>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(category)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-variant/40 text-xs font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                            <span>Επεξεργασία</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(category)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/35 bg-red-500/10 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                            <span>Διαγραφή</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-surface-variant/40 bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-surface-variant/30">
              <h2
                id="category-modal-title"
                className="font-headline text-lg font-bold text-on-surface"
              >
                {editingCategory ? 'Επεξεργασία Κατηγορίας' : 'Νέα Κατηγορία'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={isSubmitting}
                aria-label="Κλείσιμο"
                className="text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {(formValidationError || formApiError) && (
              <div
                role="alert"
                className="alert-error mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                <span className="material-symbols-outlined text-red-400 text-[18px] mt-0.5">
                  error
                </span>
                <span>{formValidationError ?? formApiError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="category-name"
                  className="block text-sm font-medium text-on-surface mb-1.5"
                >
                  Όνομα κατηγορίας <span className="text-red-400">*</span>
                </label>
                <input
                  id="category-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  placeholder="π.χ. Networking"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                />
                <p className="mt-1 text-xs text-on-surface-variant text-right">
                  {name.trim().length}/100
                </p>
              </div>

              <div>
                <label
                  htmlFor="category-description"
                  className="block text-sm font-medium text-on-surface mb-1.5"
                >
                  Περιγραφή
                </label>
                <textarea
                  id="category-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  placeholder="Σύντομη περιγραφή κατηγορίας..."
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-surface-variant/50 bg-surface-variant/15 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary resize-none"
                />
                <p className="mt-1 text-xs text-on-surface-variant text-right">
                  {description.trim().length}/500
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-variant/30">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Ακύρωση
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Αποθήκευση...'
                    : editingCategory
                      ? 'Αποθήκευση Αλλαγών'
                      : 'Δημιουργία'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-surface-variant/40 bg-surface p-6 shadow-xl space-y-5">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-red-400 text-2xl mt-0.5">
                warning
              </span>
              <div className="space-y-1.5">
                <h2
                  id="delete-category-title"
                  className="font-headline text-lg font-bold text-on-surface"
                >
                  Επιβεβαίωση Διαγραφής
                </h2>
                <p className="text-sm text-on-surface-variant">
                  Είστε σίγουροι ότι θέλετε να διαγράψετε την κατηγορία{' '}
                  <strong className="text-on-surface">«{deletingCategory.name}»</strong>;
                </p>
                {(deletingCategory.productCount ?? 0) > 0 && (
                  <p className="text-xs text-amber-400 pt-1">
                    Σημείωση: Η κατηγορία έχει συνδεδεμένα προϊόντα ({deletingCategory.productCount}
                    ) και ο server θα απορρίψει τη διαγραφή.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-variant/30">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl border border-surface-variant/50 text-sm font-medium text-on-surface hover:bg-surface-variant/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                Ακύρωση
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Διαγραφή...' : 'Επιβεβαίωση Διαγραφής'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}