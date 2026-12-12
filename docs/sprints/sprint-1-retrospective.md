# Sprint 1 Review & Retrospective (16 Νοεμβρίου – 25 Νοεμβρίου 2026)

## 1. Sprint Goal & Increment (Sprint Review)
Στόχος του Sprint 1 ήταν η δημιουργία της βασικής υποδομής του έργου και η παράδοση πλήρους, λειτουργικού increment αυθεντικοποίησης (**TES-1 / US-01**) πριν τη λήξη του sprint (29 Νοεμβρίου).

**Παραδοτέα που ολοκληρώθηκαν:**
- **Backend 3 επιπέδων & Βάση Δεδομένων:** ASP.NET Core Web API (`Controllers`, `Services`, `Repositories`), `User` entity, MySQL migration και αυθεντικοποίηση με BCrypt hashing & JWT (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`).
- **Frontend SPA:** React + TypeScript + Vite project, Axios client, `AuthContext` και οθόνες `Login` / `Register` με client-side validation.
- **Testing & CI/CD:** 10 backend tests (Unit Tests με xUnit/Moq & Integration Tests με Testcontainers MySQL), αρχικό Playwright E2E test (`auth.spec.ts`) και 3-job GitHub Actions CI pipeline.

---

## 2. Τι Πήγε Καλά
- **Καθαρή αρχιτεκτονική από την αρχή:** Ο διαχωρισμός `Controller → Service → Repository` με Dependency Injection διευκόλυνε τη συντήρηση και το unit testing.
- **Πραγματικός έλεγχος βάσης σε tests:** Η χρήση Testcontainers MySQL επαλήθευσε άμεσα migrations και queries σε καθαρό περιβάλλον.
- **Αυτόματο CI από το 1ο Sprint:** Το GitHub Actions pipeline εντόπισε έγκαιρα regressions σε κάθε push/PR.
- **Πρόωρη ολοκλήρωση:** Το sprint ολοκληρώθηκε 4 ημέρες νωρίτερα από το προγραμματισμένο (25 Νοεμβρίου αντί για 29 Νοεμβρίου).

---

## 3. Τι Δυσκόλεψε
- **Ασυμβατότητα πακέτου NuGet:** Η έκδοση `Microsoft.AspNetCore.Mvc.Testing 11.0.0` δεν ήταν συμβατή με το target framework `net10.0` και χρειάστηκε διόρθωση.
- **Ρύθμιση TypeScript για Playwright:** Η έλλειψη του `playwright.config.ts` στο `tsconfig.node.json` προκάλεσε σφάλμα `ts(2591)`.
- **Μετάβαση σε ομάδα 2 ατόμων:** Με τη διεύρυνση της ομάδας σε 2 μέλη προέκυψε η ανάγκη σαφούς διαχωρισμού tasks ώστε να αποφεύγονται conflicts.

---

## 4. Αλλαγές για το Sprint 2
1. **Παράλληλη ανάθεση σε δύο tracks:** Διαχωρισμός σε Track A (Backend) και Track B (Frontend/E2E) πάνω σε κοινό `docs/CONTRACTS.md`.
2. **Συστηματική τεκμηρίωση ανά sprint:** Συνεχής ενημέρωση του `docs/AI_USAGE_APPENDIX.md` και καταγραφή retrospective στο κλείσιμο κάθε sprint.