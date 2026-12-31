# TechStore E-Shop — Κοινές Παραδοχές & API Contracts (Track A ↔ Track B)

> **Σκοπός αρχείου:** Ενιαίο τεχνικό συμβόλαιο μεταξύ **Track A (Backend / DB / Unit & Integration Tests)** και **Track B (Frontend / UI / Playwright E2E / Docs)** ώστε τα δύο μέλη της ομάδας να εργάζονται παράλληλα χωρίς merge conflicts και ασυμφωνίες.
> **Τελευταία ενημέρωση:** 31 Δεκεμβρίου 2026 | **Στόχος παράδοσης:** 5 Ιανουαρίου 2027

---

## 1. Καθολικές Παραδοχές

| Τομέας | Κοινή Παραδοχή |
| :--- | :--- |
| **API Base URL** | Τοπικά: `https://localhost:7207/api` *(εκκίνηση με `dotnet run --launch-profile https`· HTTP profile στο `http://localhost:5251`)* · CI (E2E): `http://localhost:5000/api` (πάντα μέσω `VITE_API_BASE_URL` στο Axios instance). |
| **JSON Naming** | Όλα τα JSON keys (requests & responses) είναι αυστηρά **`camelCase`** (default του `System.Text.Json`). |
| **Τύποι IDs** | Όλα τα entities (`User`, `Category`, `Product`, `AdBanner`, `Order`, `OrderItem`) χρησιμοποιούν **`Guid`** (C#) → **`string`** UUID (TypeScript). |
| **Ημερομηνίες & Τιμές** | Όλες οι ημερομηνίες σε **UTC ISO 8601** (`"2026-11-26T18:30:00Z"`). Τιμές προϊόντων σε `decimal(10,2)` και `Order.TotalAmount` σε `decimal(20,2)` (C#) → `number` (TS, σε ευρώ €). |
| **Authentication & Roles** | Header: `Authorization: Bearer <jwt>`. Κλειδί `localStorage`: **`techstore_token`**. Οι μοναδικοί ρόλοι είναι αυστηρά **`"Customer"`** και **`"Admin"`**. Κάθε authenticated request ελέγχεται μέσω `OnTokenValidated` (`IsActiveAsync`) ώστε ανωνυμοποιημένοι λογαριασμοί να απορρίπτονται άμεσα με `401`. |
| **Μορφή Errors API** | Επιχειρησιακά σφάλματα (`400/401/403/404/409`): `{ "message": "..." }` (`ErrorResponseDto`). Validation errors από Data Annotations (`400`): standard ASP.NET Core `{ "errors": { "Field": ["..."] } }`. Το Frontend διαβάζει πρώτα `error.response.data.message`. Rate limit υπερβάσεις επιστρέφουν `429 Too Many Requests`. |
| **Seeded Admin (Dev & E2E)** | Ο `DbSeeder` δημιουργεί πάντα (idempotent): `username: "admin"`, `email: "admin@techstore.local"`, `role: "Admin"`. Ο κωδικός ορίζεται μέσω env var **`TECHSTORE_ADMIN_PASSWORD`** (με fallback `"Admin123!"` σε Dev/CI). |
| **Tests & Περιβάλλοντα** | Unit Tests: `dotnet test TechStore.UnitTests`. Integration Tests (`Testcontainers.MySql`): απαιτούν Docker τοπικά και τρέχουν αυτόματα στο CI. Playwright E2E: τρέχουν έναντι live Backend + seeded MySQL (με `Recaptcha:Enabled = false` και `RateLimiting:Enabled = false` σε CI / Integration tests / τοπικά `dotnet user-secrets`). |
| **Git & Branching Hygiene** | **1 Subtask = 1 Branch = 1 PR** (`feature/TES-XX-short-name` ή `test/TES-XX-short-name`). Ο `Track A` τροποποιεί μόνο `Backend/`, ο `Track B` μόνο `Frontend/` & `docs/`. Merge στο `main` με **`Squash and merge`**, **1 approval review** και **3 πράσινα CI checks**. |
| **Κλειδιά `localStorage`** | `techstore_token` (JWT), `techstore_cart` (Καλάθι JSON), `techstore_cookie_consent` (`"all"` \| `"essential"`). |

---

## 2. API Contracts & Παραδοχές ανά User Story

### `TES-1` (`US-01`): Εγγραφή και Σύνδεση *(Ολοκληρωμένο — Sprint 1)*

- **Endpoints:**
  - `POST /api/auth/register` (Public, Rate Limit policy `"Auth"`) → `201 Created` (`AuthResponseDto`) | `400` | `409` | `429`
  - `POST /api/auth/login` (Public, Rate Limit policy `"Auth"`) → `200 OK` (`AuthResponseDto`) | `400` | `401` | `429`
  - `GET /api/auth/me` (`[Authorize]`, Rate Limit policy `"Auth"`) → `200 OK` (`{ userId, username, email, role }`) | `401` | `429`
- **Σταθεροί Selectors για E2E (`auth.spec.ts`):**
  - Διατηρούνται υποχρεωτικά τα IDs `#login-username`, `#login-password`, `#register-username`, `#register-email`, `#register-password`, `#register-confirm-password`, η κλάση `.alert-error` και τα υπάρχοντα ελληνικά κείμενα κουμπιών/μηνυμάτων.

---

### `TES-2` (`US-02`): Design System, Προβολή Καταλόγου & Ads/Promo Panel *(Ολοκληρωμένο — Sprint 2)*

- **Endpoints (όλα Public):**
  - `GET /api/products?search=&categoryId=&sortBy=&page=1&pageSize=12` → `200 OK` (`PaginatedResponse<ProductDto>`) | `400 Bad Request` (αν `page < 1` ή `pageSize < 1`).
    - Global Query Filter στο `AppDbContext` (`HasQueryFilter(p => !p.IsDeleted)`) αγνοεί αυτόματα προϊόντα με `IsDeleted == true`.
    - Έγκυρες τιμές `sortBy`: `"newest"` *(default)*, `"price_asc"`, `"price_desc"`, `"name_asc"`.
  - `GET /api/products/{id}` → `200 OK` (`ProductDto`) | `404 Not Found` (ανύπαρκτο ή soft-deleted).
  - `GET /api/categories` → `200 OK` (`CategoryDto[]`).
  - `GET /api/banners/active` → `200 OK` (`AdBannerDto[]`, μόνο `isActive == true`).
- **JSON Contracts:**

~~~json
// GET /api/products -> PaginatedResponse<ProductDto>
{
  "items": [
    {
      "id": "uuid",
      "name": "MacBook Air M3",
      "description": "MacBook Air M3",
      "price": 1199.00,
      "stock": 10,
      "imageUrl": "",
      "categoryId": "uuid",
      "categoryName": "Laptops",
      "createdAt": "2026-12-03T10:00:00Z"
    }
  ],
  "totalCount": 10,
  "page": 1,
  "pageSize": 12,
  "totalPages": 1
}
~~~

~~~json
// GET /api/categories -> CategoryDto[]
[
  {
    "id": "uuid",
    "name": "Laptops",
    "description": "Products in the Laptops category",
    "productCount": 2
  }
]
~~~

~~~json
// GET /api/banners/active -> AdBannerDto[]
[
  {
    "id": "uuid",
    "title": "TechStore Summer Deals",
    "imageUrl": "",
    "targetUrl": "/",
    "slotPosition": "top"
  }
]
~~~

- **Υλοποιημένες Παραδοχές:**
  - `AdBanner.slotPosition`: `"top"` ή `"sidebar"`.
  - Ο `DbSeeder` εισάγει idempotently: **1 Admin** (`admin`), **5 κατηγορίες** (*Laptops, Smartphones, Monitors, Accessories, Gaming*), **10 προϊόντα** και **2 ενεργά banners** (*TechStore Summer Deals* στο `top`, *Gaming Collection* στο `sidebar`).
  - FK `Products.CategoryId → Categories.Id` με `ON DELETE RESTRICT`.
  - Frontend Routes: `/` (`CatalogPage`), `/products/:id` (`ProductDetailsPage`). E2E coverage: `Frontend/e2e/catalog.spec.ts`.

---

### `TES-3` (`US-03`): Διαχείριση Κατηγοριών *(Ολοκληρωμένο — Sprint 2)*

- **Endpoints (όλα `[Authorize(Roles = "Admin")]`):**
  - `POST /api/categories` → `201 Created` (`CategoryDto`) | `400` | `401` | `403` | `409` (διπλότυπο όνομα, case-insensitive).
  - `PUT /api/categories/{id}` → `200 OK` (`CategoryDto`) | `400` | `401` | `403` | `404` | `409` (διπλότυπο όνομα, εξαιρώντας το ίδιο `id`).
  - `DELETE /api/categories/{id}` → `204 No Content` | `401` | `403` | `404` | `409` (έχει συνδεδεμένα προϊόντα).
- **JSON Contracts:**

~~~json
// Request (POST & PUT /api/categories)
{
  "name": "Monitors",
  "description": "Gaming & Office οθόνες"
}

// Response (CategoryDto — ισχύει σε GET, POST & PUT /api/categories)
{
  "id": "uuid",
  "name": "Monitors",
  "description": "Gaming & Office οθόνες",
  "productCount": 0
}
~~~

- **Κοινές Παραδοχές & Κανόνες Υλοποίησης:**
  - **Validation πεδίων:** `name` υποχρεωτικό, trimmed, `MaxLength(100)`. `description` προαιρετικό (default `""`), `MaxLength(500)`.
  - **Επέκταση `CategoryDto`:** Περιλαμβάνει `productCount` (`int`) σε `GET`, `POST` (`0`) και `PUT` (τρέχον πλήθος ενεργών προϊόντων).
  - **Έλεγχος συνδεδεμένων προϊόντων στο `DELETE`:** Το Backend ελέγχει με **`_context.Products.IgnoreQueryFilters().AnyAsync(p => p.CategoryId == id)`** ώστε ακόμα και soft-deleted προϊόντα να επιστρέφουν καθαρά `409 Conflict` (`ErrorResponseDto`) και όχι `500` από το `ON DELETE RESTRICT` της MySQL.
  - **Frontend Route & Guard:** `/admin/categories` μέσα σε `<AdminRoute>` & `<AdminLayout>`. Guest σε `/admin/*` → redirect `/login`. `Customer` σε `/admin/*` → redirect `/` με εμφανές μήνυμα άρνησης πρόσβασης.
  - **E2E Coverage (`TES-24`):** `Frontend/e2e/admin-categories.spec.ts`.

---

### `TES-4` (`US-04`): Διαχείριση Προϊόντων *(Ολοκληρωμένο — Sprint 2)*

- **Endpoints (όλα `[Authorize(Roles = "Admin")]`):**
  - `GET /api/admin/products?search=&includeDeleted=false` → `200 OK` (`AdminProductDto[]`) | `401` | `403`.
  - `POST /api/products` → `201 Created` (`AdminProductDto`) | `400` (`price <= 0`, `stock < 0`, άκυρο/ανύπαρκτο `categoryId`, άκυρο `imageUrl`) | `401` | `403`.
  - `PUT /api/products/{id}` → `200 OK` (`AdminProductDto`) | `400` (`price <= 0`, `stock < 0`, ανύπαρκτο `categoryId`) | `401` | `403` | `404` (ανύπαρκτο προϊόν `{id}`).
- **JSON Contracts:**

~~~json
// Request (POST & PUT /api/products)
{
  "name": "Gaming Mouse Pro",
  "description": "Wireless 26000 DPI",
  "price": 69.90,
  "stock": 25,
  "imageUrl": "https://...",
  "categoryId": "uuid"
}

// Response (AdminProductDto)
{
  "id": "uuid",
  "name": "Gaming Mouse Pro",
  "description": "Wireless 26000 DPI",
  "price": 69.90,
  "stock": 25,
  "imageUrl": "https://...",
  "categoryId": "uuid",
  "categoryName": "Accessories",
  "isDeleted": false,
  "deletedAt": null,
  "createdAt": "2026-12-08T12:00:00Z"
}
~~~

- **Κοινές Παραδοχές & Κανόνες Υλοποίησης:**
  - **Validation πεδίων:** `name` υποχρεωτικό, trimmed, `MaxLength(150)`. `description` προαιρετικό (`""`), `MaxLength(1000)`. `price` από `0.01` έως `99999999.99`. `stock >= 0`. `imageUrl` προαιρετικό (`""`), `MaxLength(500)`, έγκυρο `http://` ή `https://`. `categoryId` υποχρεωτικό, υπαρκτή κατηγορία (αλλιώς `400 ValidationProblemDetails`).
  - **Schema:** Η nullable στήλη `DeletedAt` προστέθηκε στο `Product` migration του `TES-25`.
  - **Frontend Route & E2E:** `/admin/inventory` μέσα σε `<AdminRoute>` & `<AdminLayout>`, με E2E coverage στο `Frontend/e2e/admin-inventory.spec.ts`.

---

### `TES-5` (`US-05`): Soft Delete Προϊόντος *(Ολοκληρωμένο — Sprint 3)*

- **Endpoints (όλα `[Authorize(Roles = "Admin")]`):**
  - `DELETE /api/products/{id}` → `204 No Content` | `401` | `403` | `404` *(θέτει `isDeleted = true`, `deletedAt = UtcNow`)*.
  - `PATCH /api/products/{id}/restore` → `200 OK` (`AdminProductDto`) | `401` | `403` | `404` *(θέτει `isDeleted = false`, `deletedAt = null`)*.
  - `GET /api/admin/products?includeDeleted=true` → επιστρέφει ενεργά και soft-deleted προϊόντα.
- **Κοινές Παραδοχές:**
  - Το EF Core Global Query Filter (`!p.IsDeleted`) αποκρύπτει αυτόματα τα διαγραμμένα προϊόντα από όλα τα public endpoints (`404` στο `GET /api/products/{id}`).
  - Η εγγραφή παραμένει στη MySQL (`IsDeleted = 1`) για διατήρηση ιστορικού παραγγελιών.
  - **E2E Coverage (`TES-32`):** `Frontend/e2e/admin-soft-delete.spec.ts`.

---

### `TES-6` (`US-06`): Καλάθι, Παραγγελία & Κρυπτογράφηση PII *(Ολοκληρωμένο — Sprint 3)*

- **Endpoint (`[Authorize]`, Rate Limit policy `"Orders"`):**
  - `POST /api/orders` → `201 Created` (`OrderResponseDto`) | `400 Bad Request` (κενό καλάθι, ανεπαρκές stock, soft-deleted προϊόν) | `401 Unauthorized` | `429 Too Many Requests`.
- **JSON Contracts:**

~~~json
// Request (POST /api/orders)
{
  "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
  "phone": "6912345678",
  "items": [
    { "productId": "uuid", "quantity": 2 }
  ]
}

// Response (OrderResponseDto)
{
  "id": "uuid",
  "status": "Pending",
  "totalAmount": 179.98,
  "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
  "phone": "6912345678",
  "createdAt": "2026-12-15T14:20:00Z",
  "items": [
    {
      "productId": "uuid",
      "productName": "Keychron K2",
      "unitPrice": 89.00,
      "quantity": 2
    }
  ]
}
~~~

- **Κοινές Παραδοχές:**
  - **OrderStatus strings (ακριβής ορθογραφία):** `"Pending"`, `"Processing"`, `"Shipped"`, `"Delivered"`, `"Cancelled"`.
  - **Υπολογισμός τιμών & Snapshots:** Το Frontend ΔΕΝ στέλνει `totalAmount` ή `unitPrice` — το Backend τα υπολογίζει αποκλειστικά από τις τιμές της βάσης μέσα σε `ReadCommitted` DB transaction και αποθηκεύει snapshots (`ProductName`, `UnitPrice`) στο `OrderItem`.
  - **Κρυπτογράφηση PII:** `IPiiEncryptionService` με **AES-256-GCM** (`AesGcm`, 12-byte random nonce + 16-byte auth tag) και 256-bit Base64 κλειδί από `PiiEncryption:Key` (`dotnet user-secrets` τοπικά, `PiiEncryption__Key` στο CI). Οι στήλες `ShippingAddress` & `Phone` είναι τύπου `text` στη MySQL και επιστρέφονται αποκρυπτογραφημένες στο JSON API.
  - **Concurrency / Stock Deduction:** Ατομικό conditional SQL update (`!IsDeleted && Stock >= quantity`) με ταξινόμηση `productId` (`SortedDictionary`) κατά των deadlocks και άθροιση διπλότυπων `productId`.
  - **Μορφή σφαλμάτων Checkout (`400`):** Επιχειρησιακά σφάλματα ως `ErrorResponseDto` (`{ "message": "..." }`)· validation σφάλματα πεδίων ως `ValidationProblemDetails`.
  - **Frontend Routes & E2E (`TES-38`):** `/cart` (guest-friendly μέσω `localStorage`), `/checkout` (`<ProtectedRoute>` με επιστροφή από `/login`). E2E coverage: `Frontend/e2e/checkout.spec.ts`.

---

### `TES-7` (`US-07`): Ιστορικό, Ακύρωση, GDPR & reCAPTCHA *(Ολοκληρωμένο — Sprint 4)*

- **Endpoints (`[Authorize]`):**
  - `GET /api/orders/my` → `200 OK` (`OrderResponseDto[]`, ταξινομημένες κατά `createdAt DESC`, με αποκρυπτογραφημένα `shippingAddress` & `phone`) | `401`.
  - `PUT /api/orders/{id}/cancel` → `200 OK` (`OrderResponseDto` με `status: "Cancelled"`) | `400` (η παραγγελία δεν είναι `Pending`) | `401` | `403` (η παραγγελία ανήκει σε άλλον χρήστη) | `404` (ανύπαρκτο `{id}`).
  - `GET /api/users/me/export` → `200 OK` (`UserDataExportDto` JSON) | `401`.
  - `DELETE /api/users/me` → `204 No Content` *(ανωνυμοποίηση λογαριασμού + PII)* | `400` (απαγόρευση αυτο-διαγραφής `Admin`) | `401`.
- **JSON Contract (`GET /api/users/me/export`):**

~~~json
{
  "profile": {
    "userId": "uuid",
    "username": "panos",
    "email": "panos@techstore.gr",
    "role": "Customer",
    "createdAt": "2026-11-25T10:00:00Z"
  },
  "orders": [
    /* OrderResponseDto[] — ίδια δομή με GET /api/orders/my */
  ],
  "exportedAt": "2026-12-23T12:00:00Z"
}
~~~

- **Κοινές Παραδοχές Υλοποίησης (Orders, GDPR, reCAPTCHA & Rate Limiting):**
  - **Ατομική ακύρωση & Stock Restore:** Μέσα σε DB transaction γίνεται conditional update (`Id == id && Status == Pending`) ώστε ταυτόχρονες ακυρώσεις να μην επαναφέρουν διπλό stock, και επαναφορά αποθέματος (`Stock = Stock + quantity`) με `IgnoreQueryFilters()` (ώστε να λειτουργεί ακόμα κι αν ένα προϊόν έγινε στο μεταξύ soft-deleted).
  - **GDPR Ανωνυμοποίηση (`DELETE /api/users/me`) & JWT Revocation:** Λόγω `ON DELETE RESTRICT` στο `Orders.UserId`, η εγγραφή του χρήστη παραμένει αλλά ανωνυμοποιείται (`username: "deleted_<shortId>"`, `email: "deleted_<shortId>@anonymized.local"`, `PasswordHash = User.AnonymizedPasswordHash`) και τα `ShippingAddress` / `Phone` όλων των παραγγελιών του αντικαθίστανται με κρυπτογραφημένο `"[ANONYMIZED]"`. Το `JwtBearerEvents.OnTokenValidated` (`IsActiveAsync`) απορρίπτει άμεσα παλιά JWTs ανωνυμοποιημένων χρηστών με `401`. Μετά το `204`, το Frontend κάνει redirect στο `/` και καθαρίζει συνεδρία/καλάθι (`logout()`, `clearCart()`).
  - **reCAPTCHA v2 (`TES-40` + `TES-43`):** Προαιρετικό πεδίο `recaptchaToken?: string` στα `POST /api/auth/login` και `POST /api/auth/register`. Όταν `Recaptcha:Enabled = true` και το token λείπει ή αποτύχει η επαλήθευση (Google `siteverify`, timeout 5s, fail-closed), επιστρέφεται **`400 Bad Request`** (`ErrorResponseDto`). Στο `appsettings.json`, στο CI (`ci.yml`) και στα Integration tests ορίζεται `Recaptcha:Enabled = false`. Στο Frontend, αν το `VITE_RECAPTCHA_SITE_KEY` είναι κενό, το widget δεν εμφανίζεται και δεν μπλοκάρεται το submit.
  - **Rate Limiting (`TES-40`):** Ενσωματωμένο ASP.NET Core Rate Limiter (`RejectionStatusCode = 429`) μετά τα `UseCors` & `UseAuthentication`:
    - Policy `"Auth"` στο `AuthController`: Fixed Window **10 req/min** ανά `action:ip`.
    - Policy `"Orders"` στο `POST /api/orders`: Fixed Window **5 req/min** ανά `userId` (ή IP fallback).
    - Toggle `RateLimiting:Enabled`: `true` στο `appsettings.json`, `false` στο CI (`ci.yml`), στα Integration tests και τοπικά μέσω `dotnet user-secrets` για E2E tests.
  - **Cookie Consent, Routes & E2E (`TES-42`, `TES-43`, `TES-44`):** Όταν `localStorage.techstore_cookie_consent === "essential"`, το `AdSlot` αποκρύπτει ζωντανά τα διαφημιστικά banners (με δυνατότητα αλλαγής προτίμησης και από το `/profile/privacy`). Frontend Routes: `/orders` (`<ProtectedRoute>`), `/profile/privacy` (`<ProtectedRoute>`). E2E coverage: `Frontend/e2e/orders-and-gdpr.spec.ts`.

---

### `TES-8` (`US-08`): Διαχείριση Παραγγελιών *(Sprint 4 — Κώδικας & Tests ολοκληρωμένα)*

- **Endpoints (όλα `[Authorize(Roles = "Admin")]`, χωρίς Rate Limiting):**
  - `GET /api/admin/orders?status=&page=1&pageSize=10` → `200 OK` (`PaginatedResponse<AdminOrderDto>`, ταξινομημένες κατά `createdAt DESC, id DESC`) | `400` (άκυρο `status`, `page < 1` ή `pageSize` εκτός `1..100`) | `401` | `403`.
  - `PUT /api/admin/orders/{id}/status` → Request `{ "status": "Processing" }` → `200 OK` (`AdminOrderDto`) | `400` (άκυρο `status`, μη επιτρεπτή μετάβαση ή concurrency conflict) | `401` | `403` | `404` (ανύπαρκτο `{id}`).
- **JSON Contracts (`GET /api/admin/orders` & `AdminOrderDto`):**

~~~json
// GET /api/admin/orders?status=&page=1&pageSize=10 -> PaginatedResponse<AdminOrderDto>
{
  "items": [
    {
      "id": "uuid",
      "username": "panos",
      "email": "panos@techstore.gr",
      "status": "Processing",
      "totalAmount": 179.98,
      "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
      "phone": "6912345678",
      "createdAt": "2026-12-28T11:00:00Z",
      "items": [
        {
          "productId": "uuid",
          "productName": "Keychron K2",
          "unitPrice": 89.00,
          "quantity": 2
        }
      ]
    }
  ],
  "totalCount": 1,
  "page": 1,
  "pageSize": 10,
  "totalPages": 1
}
~~~

- **Κοινός Πίνακας Επιτρεπτών Μεταβάσεων (Backend Validation & Frontend Dropdown):**

| Τρέχουσα Κατάσταση | Επιτρεπτές Επόμενες Καταστάσεις | Επαναφορά Stock |
| :--- | :--- | :--- |
| `Pending` | `Processing`, `Cancelled` | Ναι (ατομικά σε transaction, με `IgnoreQueryFilters()`) |
| `Processing` | `Shipped`, `Cancelled` | Ναι (ατομικά σε transaction, με `IgnoreQueryFilters()`) |
| `Shipped` | `Delivered` | Όχι |
| `Delivered` | *(καμία — τελική)* | — |
| `Cancelled` | *(καμία — τελική)* | — |

- **Κοινές Παραδοχές Υλοποίησης & Edge Cases:**
  - **Φίλτρο `status` & Pagination στο `GET /api/admin/orders`:** Όταν το `status` λείπει ή είναι κενό/whitespace, επιστρέφονται όλες οι παραγγελίες. Όταν παρέχεται, ελέγχεται case-insensitive έναντι των 5 τιμών `OrderStatus` (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`). Απαιτείται `page >= 1` και `1 <= pageSize <= 100` (default `page = 1`, `pageSize = 10`)· οτιδήποτε άλλο επιστρέφει `400 Bad Request` (`ErrorResponseDto`).
  - **Validation & Concurrency στο `PUT /api/admin/orders/{id}/status`:** Άκυρο `status`, μη επιτρεπτή μετάβαση (συμπεριλαμβανομένης μετάβασης στην ίδια κατάσταση, π.χ. `Pending → Pending`) ή concurrency race (π.χ. ταυτόχρονη ακύρωση από πελάτη) επιστρέφουν **`400 Bad Request`** (`ErrorResponseDto`). Ανύπαρκτο `{id}` επιστρέφει **`404 Not Found`** (`ErrorResponseDto`).
  - **Ατομική Επαναφορά Stock:** Η μετάβαση σε `Cancelled` (από `Pending` ή `Processing`) εκτελείται σε DB transaction με conditional update (`Status == currentStatus`) για αποφυγή διπλής επαναφοράς αποθέματος και `IgnoreQueryFilters()` για τυχόν soft-deleted προϊόντα.
  - **Αποκρυπτογράφηση PII & Ανωνυμοποιημένοι Χρήστες:** Τα `shippingAddress` και `phone` επιστρέφονται αποκρυπτογραφημένα (όπως στο `OrderResponseDto`). Για ανωνυμοποιημένους χρήστες (`TES-7`) εμφανίζονται κανονικά τα ανωνυμοποιημένα στοιχεία (`username: "deleted_..."`, `email: "deleted_...@anonymized.local"`, `shippingAddress / phone: "[ANONYMIZED]"`).
  - **Frontend Route & E2E (`TES-48`):** `/admin/orders` μέσα σε `<AdminRoute>` & `<AdminLayout>`. E2E coverage: `Frontend/e2e/admin-orders.spec.ts`.

---

## 3. Κανόνες Συγχρονισμού Ομάδας

1. Πριν ανοίξει κάθε μέλος νέο branch: `git checkout main && git pull`.
2. Ο `Track B` μπορεί να ξεκινήσει αμέσως τις οθόνες με βάση τα παραπάνω JSON contracts χωρίς να περιμένει το merge του `Track A`.
3. Αν χρειαστεί αλλαγή σε οποιοδήποτε endpoint ή field name, ενημερώνεται **πρώτα** αυτό το αρχείο (`docs/CONTRACTS.md`) και ειδοποιείται το άλλο μέλος πριν το commit.
4. Μετά από κάθε Sprint καταγράφεται το αντίστοιχο retrospective (`docs/sprints/sprint-X-retrospective.md`) και ενημερώνεται το `docs/AI_USAGE_APPENDIX.md`.