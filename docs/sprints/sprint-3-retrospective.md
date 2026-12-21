# Sprint 3 Review & Retrospective (13 Δεκεμβρίου – 22 Δεκεμβρίου 2026)

## 1. Sprint Goal & Increment (Sprint Review)
Στόχος του Sprint 3 ήταν η υλοποίηση του Soft Delete / Restore προϊόντων και ολόκληρης της ροής αγορών (Καλάθι, Checkout με ατομικές συναλλαγές αποθέματος και κρυπτογράφηση προσωπικών δεδομένων PII), διατηρώντας παράλληλη ανάπτυξη σε Track A (Backend/DB) και Track B (Frontend/E2E).

**Παραδοτέα που ολοκληρώθηκαν:**
- **TES-5 (`US-05`) — Soft Delete & Restore Προϊόντος:** Αξιοποίηση της στήλης `DeletedAt` και του EF Core Global Query Filter (`!IsDeleted`), endpoints `DELETE /api/products/{id}` (`204`) και `PATCH /api/products/{id}/restore` (`200`), ενημέρωση του `/admin/inventory` με badges κατάστασης, φίλτρο εμφάνισης διαγραμμένων, modal απενεργοποίησης & κουμπί επαναφοράς, καθώς και πλήρης κάλυψη Unit, Testcontainers Integration και Playwright E2E (`admin-soft-delete.spec.ts`) tests.
- **TES-6 (`US-06`) — Καλάθι, Παραγγελία & Κρυπτογράφηση PII:**
  - **Backend:** Entities `Order`, `OrderItem` (με snapshots `ProductName` & `UnitPrice`), enum `OrderStatus`, migration, stateless `IPiiEncryptionService` με **AES-256-GCM** (`AesGcm`, random nonce & authentication tag) για `ShippingAddress` / `Phone` και `POST /api/orders` (`[Authorize]`) μέσα σε `ReadCommitted` DB transaction με ατομικό conditional SQL update (`Stock >= quantity`) κατά του overselling και ταξινόμηση `productId` (`SortedDictionary`) κατά των deadlocks.
  - **Frontend & E2E:** `CartContext` με `localStorage` persistence, live badge στο `Navbar`, κουμπιά «Προσθήκη στο καλάθι» με όριο αποθέματος σε Catalog & Product Details, οθόνες `/cart` και `/checkout` (`<ProtectedRoute>`) με δομημένη φόρμα αποστολής, guest redirect `Guest → /login → /checkout`, οθόνη επιβεβαίωσης παραγγελίας και Playwright E2E σουίτα (`checkout.spec.ts`).

---

## 2. Τι Πήγε Καλά
- **Αυστηρή τήρηση του `docs/CONTRACTS.md`:** Η από κοινού κλείδωση των JSON schemas, των `OrderStatus` strings, των concurrency κανόνων και των error formats (`ErrorResponseDto` / `ValidationProblemDetails`) επέτρεψε στο Frontend (`TES-36`, `TES-37`) να υλοποιηθεί παράλληλα με το Backend (`TES-33`, `TES-34`) χωρίς ασυμβατότητες.
- **Ποιοτικός τεχνικός σχεδιασμός ασφάλειας & ακεραιότητας:** Η επιλογή AES-256-GCM με εξωτερικό configuration key (`PiiEncryption:Key`) και τα ατομικά conditional updates στο stock καλύπτουν ρεαλιστικές απαιτήσεις GDPR, concurrency και stateless scalability.
- **Προληπτικά PR Reviews & σταθερό CI:** Κατά το review του `TES-33` εντοπίστηκε εγκαίρως η ανάγκη προσθήκης του `PiiEncryption__Key` στο `e2e-tests` job του `.github/workflows/ci.yml`, ώστε το `TES-34` να περάσει με 3/3 πράσινα CI jobs από την πρώτη εκτέλεση.
- **Ολοκλήρωση εντός χρονοδιαγράμματος:** Και τα δύο User Stories (`TES-5`, `TES-6`) ολοκληρώθηκαν εμπρόθεσμα πριν τη λήξη του Sprint 3 (22 Δεκεμβρίου).

---

## 3. Τι Δυσκόλεψε στη Συνεργασία 2 Ατόμων
- **Διαχείριση τοπικών secrets:** Η εισαγωγή του `dotnet user-secrets` (`PiiEncryption:Key`) απαίτησε επιπλέον συγχρονισμό τοπικού setup μεταξύ των δύο developers και του CI.
- **Διατήρηση καθαρής τοπικής βάσης από E2E runs:** Οι επαναλαμβανόμενες τοπικές εκτελέσεις Playwright tests που δημιουργούσαν νέα προϊόντα άφηναν δοκιμαστικές εγγραφές στη MySQL (XAMPP), κάτι που διορθώθηκε στο `checkout.spec.ts` με αξιοποίηση υπαρχόντων διαθέσιμων προϊόντων.
- **Μικρές λεπτομέρειες UX στο redirect:** Το `LoginPage` αρχικά αγνοούσε το `location.state.from` του `ProtectedRoute`, γεγονός που εντοπίστηκε και διορθώθηκε κατά την υλοποίηση του `TES-37`.

---

## 4. Ενέργειες Βελτίωσης για το Sprint 4 (`TES-7`, `TES-8`)
1. **Άμεση τεκμηρίωση νέων ρυθμίσεων περιβάλλοντος:** Κάθε νέο configuration key ή toggle (π.χ. `Recaptcha:Enabled` και keys στο `TES-40`) θα προστίθεται ταυτόχρονα στο `.github/workflows/ci.yml` και στις οδηγίες τοπικού setup.
2. **Επαναχρησιμοποιήσιμα E2E σενάρια για το State Machine παραγγελιών:** Τα Playwright tests του Sprint 4 (`orders-and-gdpr.spec.ts`, `admin-orders.spec.ts`) θα εκμεταλλεύονται καθαρή δημιουργία παραγγελίας ανά test, ανεξάρτητα από προηγούμενη κατάσταση της βάσης.