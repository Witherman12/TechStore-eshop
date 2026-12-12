# Sprint 2 Review & Retrospective (30 Νοεμβρίου – 12 Δεκεμβρίου 2026)

## 1. Sprint Goal & Increment (Sprint Review)
Στόχος του Sprint 2 ήταν η υλοποίηση του Design System, του δημόσιου καταλόγου με διαφημιστικά banners και των πρώτων λειτουργιών διαχείρισης (Admin CRUD για κατηγορίες και προϊόντα) με παράλληλη ανάπτυξη σε δύο tracks (Track A – Backend, Track B – Frontend/E2E).

**Παραδοτέα που ολοκληρώθηκαν:**
- **TES-2 (`US-02`) — Design System, Κατάλογος & Ads Panel:** Ρύθμιση Branch Protection, βάση δεδομένων με seeding και soft-delete φίλτρο, public API καταλόγου/banners, Tailwind UI (dark/light theme), route guards και πλήρης κάλυψη tests (Unit, Integration, Playwright E2E).
- **TES-3 (`US-03`) — Διαχείριση Κατηγοριών:** Admin CRUD API με προστασία RBAC και επιχειρησιακούς κανόνες μοναδικότητας/συνδεδεμένων προϊόντων, Admin Navigation Shell (`/admin/categories`), Backend tests και E2E έλεγχος RBAC.
- **TES-4 (`US-04`) — Διαχείριση Προϊόντων (Admin Inventory):** Admin Products API με validation τιμής/αποθέματος/κατηγορίας, οθόνη `/admin/inventory` με πίνακα αποθέματος, αναζήτηση, modal CRUD & προεπισκόπηση εικόνας, καθώς και αντίστοιχα Backend & E2E tests.

---

## 2. Τι Πήγε Καλά
- **Παράλληλη εργασία χωρίς conflicts:** Ο διαχωρισμός `Backend/` (Track A) και `Frontend/` + `docs/` (Track B) με κοινό `docs/CONTRACTS.md` επέτρεψε συνεχή πρόοδο χωρίς να μπλοκάρει το ένα μέλος το άλλο.
- **Ουσιαστικά PR Reviews:** Ο έλεγχος κάθε PR πριν το merge εντόπισε έγκαιρα θέματα ασφάλειας, seeding και validation πριν περάσουν στο `main`.
- **Αξιόπιστο CI/CD:** Το 3-job GitHub Actions pipeline (Backend + Testcontainers, Frontend Lint/Build, Live E2E) εξασφάλισε ότι το `main` έμενε σταθερά πράσινο.
- **Τήρηση χρονοδιαγράμματος:** Και τα 3 User Stories ολοκληρώθηκαν εντός των προθεσμιών του Sprint 2.

---

## 3. Τι Δυσκόλεψε στη Συνεργασία 2 Ατόμων
- **Μικρές αποκλίσεις σε λεπτομέρειες validation:** Ορισμένα όρια πεδίων και η σειρά των migrations δεν είχαν αποσαφηνιστεί πλήρως εκ των προτέρων και χρειάστηκαν ευθυγράμμιση στο PR review.
- **Συγχρονισμός περιβάλλοντος E2E:** Χρειάστηκε κοινή ρύθμιση για τα credentials του seeded Admin μεταξύ τοπικής βάσης και CI.
- **Σειριακή εξάρτηση των E2E PRs:** Τα Playwright tests μπορούσαν να γραφτούν παράλληλα, αλλά το τελικό τρέξιμο και merge τους περίμενε πρώτα το αντίστοιχο Backend PR.

---

## 4. Ενέργειες Βελτίωσης για το Sprint 3 (`TES-5`, `TES-6`)
1. **Αυστηρότερη κλείδωση του `docs/CONTRACTS.md` πριν ανοίξει κάθε story:** Σαφής καταγραφή όλων των ορίων validation, error formats και migrations από την αρχή.
2. **Προτεραιότητα στα Backend API PRs:** Για τις πιο σύνθετες ροές του Sprint 3 (Soft Delete, Checkout transactions, PII encryption), τα Backend PRs θα ανεβαίνουν νωρίς ώστε να επιταχύνεται ο τελικός E2E έλεγχος.