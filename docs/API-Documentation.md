# TechStore E-Shop — REST API Documentation

> **Έκδοση API:** v1 (ASP.NET Core 10 Web API)  
> **Σύμβαση JSON:** `camelCase` (`System.Text.Json`)  
> **Ημερομηνίες:** UTC ISO 8601 (π.χ. `2026-12-30T17:39:00Z`)  
> **Αναγνωριστικά (IDs):** `Guid` / UUID (`string`)  
> **Τελευταία ενημέρωση:** 31 Δεκεμβρίου 2026

---

## 1. Γενικές Πληροφορίες & Ασφάλεια

### Base URLs
| Περιβάλλον | Base URL | Εκκίνηση / Προφίλ |
| :--- | :--- | :--- |
| **Τοπικά (HTTPS — default Frontend)** | `https://localhost:7207/api` | `dotnet run --launch-profile https` *(ακούει σε `7207` & `5251`)* |
| **Τοπικά (HTTP — default `dotnet run`)** | `http://localhost:5251/api` | `dotnet run` *(απαιτεί `VITE_API_BASE_URL=http://localhost:5251/api`)* |
| **CI / Playwright E2E** | `http://localhost:5000/api` | GitHub Actions (`--urls http://localhost:5000`) |

### Αυθεντικοποίηση & Ρόλοι (JWT + RBAC)
* Τα προστατευμένα endpoints απαιτούν HTTP header:
  ```http
  Authorization: Bearer <jwt_token>
  ```
* Ρόλοι συστήματος: **`Customer`** και **`Admin`**.
* Σε κάθε authenticated request, το `JwtBearerEvents.OnTokenValidated` ελέγχει ενεργό λογαριασμό (`IsActiveAsync`), απορρίπτοντας άμεσα με **`401 Unauthorized`** tokens ανωνυμοποιημένων χρηστών (GDPR).

### Rate Limiting & reCAPTCHA
* **Policy `"Auth"`** (`AuthController`): Fixed Window **10 req/min** ανά `action:ip`.
* **Policy `"Orders"`** (`POST /api/orders`): Fixed Window **5 req/min** ανά `userId` (ή IP fallback).
* Υπερβάσεις επιστρέφουν **`429 Too Many Requests`**.
* Τα `POST /api/auth/register` και `POST /api/auth/login` δέχονται προαιρετικό `recaptchaToken` (Google reCAPTCHA v2). Όταν `Recaptcha:Enabled = true`, αποτυχία επαλήθευσης επιστρέφει **`400 Bad Request`**.

### Τυποποιημένη Μορφή Σφαλμάτων
* **Επιχειρησιακά σφάλματα (`400`, `401`, `403`, `404`, `409`):** `ErrorResponseDto`
  ```json
  {
    "message": "Περιγραφικό μήνυμα σφάλματος."
  }
  ```
* **Validation σφάλματα πεδίων (`400`):** ASP.NET Core `ValidationProblemDetails`
  ```json
  {
    "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
    "title": "One or more validation errors occurred.",
    "status": 400,
    "errors": {
      "CategoryId": ["Η επιλεγμένη κατηγορία δεν υπάρχει."]
    }
  }
  ```

---

## 2. Συνοπτικός Πίνακας Endpoints (22 REST Endpoints)

| # | Μέθοδος | Route | Πρόσβαση | Rate Limit | Status Codes |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `POST` | `/api/auth/register` | Public | `Auth` | `201`, `400`, `409`, `429` |
| 2 | `POST` | `/api/auth/login` | Public | `Auth` | `200`, `400`, `401`, `429` |
| 3 | `GET` | `/api/auth/me` | Authenticated | `Auth` | `200`, `401`, `429` |
| 4 | `GET` | `/api/banners/active` | Public | — | `200` |
| 5 | `GET` | `/api/categories` | Public | — | `200` |
| 6 | `POST` | `/api/categories` | `Admin` | — | `201`, `400`, `401`, `403`, `409` |
| 7 | `PUT` | `/api/categories/{id}` | `Admin` | — | `200`, `400`, `401`, `403`, `404`, `409` |
| 8 | `DELETE` | `/api/categories/{id}` | `Admin` | — | `204`, `401`, `403`, `404`, `409` |
| 9 | `GET` | `/api/products` | Public | — | `200`, `400` |
| 10 | `GET` | `/api/products/{id}` | Public | — | `200`, `404` |
| 11 | `GET` | `/api/admin/products` | `Admin` | — | `200`, `401`, `403` |
| 12 | `POST` | `/api/products` | `Admin` | — | `201`, `400`, `401`, `403` |
| 13 | `PUT` | `/api/products/{id}` | `Admin` | — | `200`, `400`, `401`, `403`, `404` |
| 14 | `DELETE` | `/api/products/{id}` | `Admin` | — | `204`, `401`, `403`, `404` |
| 15 | `PATCH` | `/api/products/{id}/restore` | `Admin` | — | `200`, `401`, `403`, `404` |
| 16 | `POST` | `/api/orders` | Authenticated | `Orders` | `201`, `400`, `401`, `429` |
| 17 | `GET` | `/api/orders/my` | Authenticated | — | `200`, `401` |
| 18 | `PUT` | `/api/orders/{id}/cancel` | Authenticated | — | `200`, `400`, `401`, `403`, `404` |
| 19 | `GET` | `/api/admin/orders` | `Admin` | — | `200`, `400`, `401`, `403` |
| 20 | `PUT` | `/api/admin/orders/{id}/status` | `Admin` | — | `200`, `400`, `401`, `403`, `404` |
| 21 | `GET` | `/api/users/me/export` | Authenticated | — | `200`, `401` |
| 22 | `DELETE` | `/api/users/me` | Authenticated | — | `204`, `400`, `401` |

---

## 3. Αναλυτική Τεκμηρίωση ανά Ενότητα

### 3.1 Authentication (`AuthController` — `/api/auth`)

#### `POST /api/auth/register`
Δημιουργία νέου λογαριασμού με ρόλο `Customer` και BCrypt hashing κωδικού.
* **Request (`RegisterRequestDto`):**
  ```json
  {
    "username": "panos",
    "email": "panos@techstore.gr",
    "password": "Password123!",
    "recaptchaToken": "optional-token"
  }
  ```
* **Response `201 Created` (`AuthResponseDto`):**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "username": "panos",
    "email": "panos@techstore.gr",
    "role": "Customer"
  }
  ```
* **Errors:** `400` (validation / αποτυχία reCAPTCHA), `409` (υπάρχει ήδη username ή email), `429`.

#### `POST /api/auth/login`
Είσοδος χρήστη και έκδοση JWT token.
* **Request (`LoginRequestDto`):**
  ```json
  {
    "username": "panos",
    "password": "Password123!",
    "recaptchaToken": "optional-token"
  }
  ```
* **Response `200 OK`:** `AuthResponseDto` (ίδια δομή με `register`).
* **Errors:** `400` (validation / reCAPTCHA), `401` (λάθος διαπιστευτήρια ή ανωνυμοποιημένος λογαριασμός), `429`.

#### `GET /api/auth/me`
Επιστρέφει τα claims του συνδεδεμένου χρήστη.
* **Response `200 OK`:**
  ```json
  {
    "userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "username": "panos",
    "email": "panos@techstore.gr",
    "role": "Customer"
  }
  ```

---

### 3.2 Promo Banners (`BannersController` — `/api/banners`)

#### `GET /api/banners/active`
Επιστρέφει όλα τα ενεργά (`IsActive == true`) διαφημιστικά banners.
* **Response `200 OK` (`AdBannerDto[]`):**
  ```json
  [
    {
      "id": "b1f2c3d4-1111-2222-3333-444455556666",
      "title": "TechStore Summer Deals",
      "imageUrl": "",
      "targetUrl": "/",
      "slotPosition": "top"
    }
  ]
  ```

---

### 3.3 Categories (`CategoriesController` — `/api/categories`)

#### `GET /api/categories`
Επιστρέφει όλες τις κατηγορίες με το πλήθος ενεργών προϊόντων (`productCount`).
* **Response `200 OK` (`CategoryDto[]`):**
  ```json
  [
    {
      "id": "a1b2c3d4-1111-2222-3333-444455556666",
      "name": "Laptops",
      "description": "Products in the Laptops category",
      "productCount": 2
    }
  ]
  ```

#### `POST /api/categories` *(Admin)*
Δημιουργία νέας κατηγορίας (`name` υποχρεωτικό, μοναδικό case-insensitive, `MaxLength(100)`· `description` προαιρετικό, `MaxLength(500)`).
* **Request (`CategoryRequestDto`):**
  ```json
  {
    "name": "Monitors",
    "description": "Gaming & Office οθόνες"
  }
  ```
* **Response `201 Created`:** `CategoryDto` (με `productCount: 0`).
* **Errors:** `400`, `401`, `403`, `409` (διπλότυπο όνομα).

#### `PUT /api/categories/{id:guid}` *(Admin)*
Ενημέρωση υφιστάμενης κατηγορίας (`CategoryRequestDto` → `200 OK` `CategoryDto`).
* **Errors:** `400`, `401`, `403`, `404`, `409` (διπλότυπο όνομα).

#### `DELETE /api/categories/{id:guid}` *(Admin)*
Διαγραφή κατηγορίας. Ελέγχει με `IgnoreQueryFilters()` αν υπάρχουν συνδεδεμένα προϊόντα (ακόμη και soft-deleted).
* **Response:** `204 No Content`.
* **Errors:** `401`, `403`, `404`, `409` («Η κατηγορία έχει συνδεδεμένα προϊόντα και δεν μπορεί να διαγραφεί.»).

---

### 3.4 Products (`ProductsController` — `/api/products` & `/api/admin/products`)

#### `GET /api/products` *(Public)*
Ανάκτηση ενεργών προϊόντων (`!IsDeleted` μέσω Global Query Filter) με αναζήτηση, φιλτράρισμα, ταξινόμηση και pagination.
* **Query Parameters (`ProductQueryDto`):**
  * `search` *(string, προαιρετικό)*: αναζήτηση σε όνομα/περιγραφή.
  * `categoryId` *(Guid, προαιρετικό)*: φιλτράρισμα ανά κατηγορία.
  * `sortBy` *(string, προαιρετικό)*: `"newest"` *(default)*, `"price_asc"`, `"price_desc"`, `"name_asc"`.
  * `page` *(int, default `1`)*, `pageSize` *(int, default `12`)*.
* **Response `200 OK` (`PaginatedResponse<ProductDto>`):**
  ```json
  {
    "items": [
      {
        "id": "d1e2f3a4-1111-2222-3333-444455556666",
        "name": "MacBook Air M3",
        "description": "MacBook Air M3",
        "price": 1199.00,
        "stock": 10,
        "imageUrl": "",
        "categoryId": "a1b2c3d4-1111-2222-3333-444455556666",
        "categoryName": "Laptops",
        "createdAt": "2026-12-03T10:00:00Z"
      }
    ],
    "totalCount": 10,
    "page": 1,
    "pageSize": 12,
    "totalPages": 1
  }
  ```

#### `GET /api/products/{id:guid}` *(Public)*
Λεπτομέρειες ενεργού προϊόντος → `200 OK` (`ProductDto`) | `404 Not Found` (ανύπαρκτο ή soft-deleted).

#### `GET /api/admin/products` *(Admin)*
Πλήρης λίστα αποθήκης με query `search` και `includeDeleted` (`bool`, default `false`).
* **Response `200 OK` (`AdminProductDto[]`):** Περιέχει όλα τα πεδία του `ProductDto` επιπλέον των `isDeleted` (`bool`) και `deletedAt` (`string | null`).

#### `POST /api/products` & `PUT /api/products/{id:guid}` *(Admin)*
Δημιουργία (`201 Created`) ή ενημέρωση (`200 OK`) προϊόντος.
* **Request (`CreateProductRequestDto` / `UpdateProductRequestDto`):**
  ```json
  {
    "name": "Gaming Mouse Pro",
    "description": "Wireless 26000 DPI",
    "price": 69.90,
    "stock": 25,
    "imageUrl": "https://example.com/mouse.png",
    "categoryId": "a1b2c3d4-1111-2222-3333-444455556666"
  }
  ```
* **Errors:** `400` (`ValidationProblemDetails` για `price <= 0`, `stock < 0`, ανύπαρκτο `categoryId`, άκυρο URL), `401`, `403`, `404` (μόνο στο `PUT`).

#### `DELETE /api/products/{id:guid}` *(Admin — Soft Delete)*
Θέτει `IsDeleted = true` και `DeletedAt = DateTime.UtcNow` χωρίς φυσική διαγραφή.
* **Response:** `204 No Content` | `401` | `403` | `404`.

#### `PATCH /api/products/{id:guid}/restore` *(Admin — Restore)*
Επαναφέρει soft-deleted προϊόν (`IsDeleted = false`, `DeletedAt = null`).
* **Response:** `200 OK` (`AdminProductDto`) | `401` | `403` | `404`.

---

### 3.5 Orders (`OrdersController` — `/api/orders` & `/api/admin/orders`)

#### `POST /api/orders` *(Authenticated, Rate Limit `"Orders"`)*
Δημιουργία παραγγελίας σε `ReadCommitted` DB transaction με ατομική αφαίρεση αποθέματος, υπολογισμό συνόλου από τιμές βάσης, αποθήκευση price snapshots και AES-256-GCM κρυπτογράφηση PII (`shippingAddress`, `phone`).
* **Request (`CreateOrderRequestDto`):**
  ```json
  {
    "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
    "phone": "6912345678",
    "items": [
      { "productId": "d1e2f3a4-1111-2222-3333-444455556666", "quantity": 2 }
    ]
  }
  ```
* **Response `201 Created` (`OrderResponseDto`):**
  ```json
  {
    "id": "7eb6af23-1111-2222-3333-444455556666",
    "status": "Pending",
    "totalAmount": 178.00,
    "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
    "phone": "6912345678",
    "createdAt": "2026-12-30T15:39:00Z",
    "items": [
      {
        "productId": "d1e2f3a4-1111-2222-3333-444455556666",
        "productName": "Keychron K2",
        "unitPrice": 89.00,
        "quantity": 2
      }
    ]
  }
  ```
* **Errors:** `400` (κενό καλάθι, ανεπαρκές stock, soft-deleted προϊόν), `401`, `429`.

#### `GET /api/orders/my` *(Authenticated)*
Ιστορικό παραγγελιών του συνδεδεμένου χρήστη (`CreatedAt DESC, Id DESC`, αποκρυπτογραφημένα PII) → `200 OK` (`OrderResponseDto[]`) | `401`.

#### `PUT /api/orders/{id:guid}/cancel` *(Authenticated)*
Ακύρωση δικής του παραγγελίας **μόνο** σε κατάσταση `Pending`, με ατομική επαναφορά αποθέματος (`IgnoreQueryFilters()`).
* **Response:** `200 OK` (`OrderResponseDto` με `status: "Cancelled"`).
* **Errors:** `400` (όχι `Pending`), `401`, `403` (ξένη παραγγελία), `404`.

#### `GET /api/admin/orders` *(Admin)*
Ανάκτηση όλων των παραγγελιών με προαιρετικό φίλτρο κατάστασης και pagination (`CreatedAt DESC, Id DESC`).
* **Query Parameters:** `status` (`Pending|Processing|Shipped|Delivered|Cancelled`), `page` (`>= 1`, default `1`), `pageSize` (`1..100`, default `10`).
* **Response `200 OK` (`PaginatedResponse<AdminOrderDto>`):**
  ```json
  {
    "items": [
      {
        "id": "7eb6af23-1111-2222-3333-444455556666",
        "username": "panos",
        "email": "panos@techstore.gr",
        "status": "Processing",
        "totalAmount": 178.00,
        "shippingAddress": "Εγνατίας 120, Θεσσαλονίκη, 54622",
        "phone": "6912345678",
        "createdAt": "2026-12-30T15:39:00Z",
        "items": [
          {
            "productId": "d1e2f3a4-1111-2222-3333-444455556666",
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
  ```
* **Errors:** `400` (άκυρο `status` / `page` / `pageSize`), `401`, `403`.

#### `PUT /api/admin/orders/{id:guid}/status` *(Admin)*
Ενημέρωση κατάστασης παραγγελίας βάσει του αυστηρού State Machine (`Pending → Processing/Cancelled`, `Processing → Shipped/Cancelled`, `Shipped → Delivered`· τελικές οι `Delivered` & `Cancelled`). Η μετάβαση σε `Cancelled` επαναφέρει ατομικά το απόθεμα.
* **Request (`UpdateOrderStatusRequestDto`):**
  ```json
  {
    "status": "Processing"
  }
  ```
* **Response `200 OK`:** `AdminOrderDto`.
* **Errors:** `400` (άκυρη κατάσταση, μη επιτρεπτή μετάβαση ή concurrency conflict), `401`, `403`, `404`.

---

### 3.6 Users & GDPR (`UsersController` — `/api/users`)

#### `GET /api/users/me/export` *(Authenticated, `Cache-Control: no-store`)*
Εξαγωγή προσωπικών δεδομένων (δικαίωμα φορητότητας GDPR) σε μορφή JSON.
* **Response `200 OK` (`UserDataExportDto`):**
  ```json
  {
    "profile": {
      "userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "username": "panos",
      "email": "panos@techstore.gr",
      "role": "Customer",
      "createdAt": "2026-11-25T10:00:00Z"
    },
    "orders": [],
    "exportedAt": "2026-12-30T17:00:00Z"
  }
  ```
* **Errors:** `401`.

#### `DELETE /api/users/me` *(Authenticated)*
Δικαίωμα στη λήθη (GDPR): ανωνυμοποιεί τον λογαριασμό (`deleted_<shortId>`, `deleted_<shortId>@anonymized.local`, `AnonymizedPasswordHash`) και αντικαθιστά τα PII των παραγγελιών με κρυπτογραφημένο `"[ANONYMIZED]"`, ακυρώνοντας άμεσα τα υφιστάμενα JWT tokens.
* **Response:** `204 No Content`.
* **Errors:** `400` (απαγόρευση αυτο-διαγραφής `Admin`), `401`.