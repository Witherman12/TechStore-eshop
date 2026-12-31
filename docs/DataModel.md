# TechStore E-Shop — Data Model, ERD & EF Core ORM Documentation

> **Βάση Δεδομένων:** MySQL 8.0 (`utf8mb4`)  
> **ORM:** Entity Framework Core 9.0 + Pomelo.EntityFrameworkCore.MySql (`Code-First Migrations`)  
> **DbContext:** `TechStore.Api.Data.AppDbContext`  
> **Τελευταία ενημέρωση:** 31 Δεκεμβρίου 2026

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    Users {
        char_36 Id PK
        varchar_50 Username UK "NOT NULL"
        varchar_150 Email UK "NOT NULL"
        varchar_255 PasswordHash "NOT NULL (BCrypt)"
        varchar_20 Role "NOT NULL (Customer|Admin)"
        datetime_6 CreatedAt "NOT NULL (UTC)"
    }

    Categories {
        char_36 Id PK
        varchar_100 Name UK "NOT NULL, utf8mb4_general_ci"
        varchar_500 Description "NOT NULL"
    }

    Products {
        char_36 Id PK
        varchar_150 Name "NOT NULL"
        varchar_1000 Description "NOT NULL"
        decimal_10_2 Price "NOT NULL"
        int Stock "NOT NULL"
        varchar_500 ImageUrl "NOT NULL"
        tinyint_1 IsDeleted "NOT NULL, DEFAULT 0"
        datetime_6 DeletedAt "NULL (UTC)"
        datetime_6 CreatedAt "NOT NULL (UTC)"
        char_36 CategoryId FK "NOT NULL"
    }

    Orders {
        char_36 Id PK
        char_36 UserId FK "NOT NULL"
        decimal_20_2 TotalAmount "NOT NULL"
        varchar_20 Status "NOT NULL (OrderStatus)"
        text ShippingAddress "NOT NULL (AES-256-GCM)"
        text Phone "NOT NULL (AES-256-GCM)"
        datetime_6 CreatedAt "NOT NULL (UTC)"
    }

    OrderItems {
        char_36 Id PK
        char_36 OrderId FK "NOT NULL"
        char_36 ProductId FK "NOT NULL"
        varchar_150 ProductName "NOT NULL (Snapshot)"
        decimal_10_2 UnitPrice "NOT NULL (Snapshot)"
        int Quantity "NOT NULL"
    }

    AdBanners {
        char_36 Id PK
        varchar_150 Title "NOT NULL"
        varchar_500 ImageUrl "NOT NULL"
        varchar_500 TargetUrl "NOT NULL"
        varchar_50 SlotPosition "NOT NULL (top|sidebar)"
        tinyint_1 IsActive "NOT NULL, DEFAULT 1"
    }

    Categories ||--o{ Products : "has (ON DELETE RESTRICT)"
    Users ||--o{ Orders : "places (ON DELETE RESTRICT)"
    Orders ||--|{ OrderItems : "contains (ON DELETE CASCADE)"
    Products ||--o{ OrderItems : "referenced by (ON DELETE RESTRICT)"
```

---

## 2. Αναλυτική Περιγραφή Πινάκων & Entities

### 2.1 `Users` (`TechStore.Api.Entities.User`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID χρήστη (`Guid`) |
| `Username` | `varchar(50)` | Όχι | `UNIQUE INDEX (IX_Users_Username)` | Μοναδικό όνομα χρήστη |
| `Email` | `varchar(150)` | Όχι | `UNIQUE INDEX (IX_Users_Email)` | Μοναδικό email χρήστη |
| `PasswordHash` | `varchar(255)` | Όχι | — | BCrypt hash (ή `User.AnonymizedPasswordHash` μετά από GDPR διαγραφή) |
| `Role` | `varchar(20)` | Όχι | Enum string conversion | `Customer` ή `Admin` (`UserRole`) |
| `CreatedAt` | `datetime(6)` | Όχι | — | Ημερομηνία εγγραφής (UTC) |

### 2.2 `Categories` (`TechStore.Api.Entities.Category`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID κατηγορίας (`Guid`) |
| `Name` | `varchar(100)` | Όχι | `UNIQUE INDEX (IX_Categories_Name)`, collation `utf8mb4_general_ci` | Μοναδικό όνομα (case-insensitive) |
| `Description` | `varchar(500)` | Όχι | — | Περιγραφή κατηγορίας |

### 2.3 `Products` (`TechStore.Api.Entities.Product`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID προϊόντος (`Guid`) |
| `Name` | `varchar(150)` | Όχι | — | Ονομασία προϊόντος |
| `Description` | `varchar(1000)` | Όχι | — | Περιγραφή προϊόντος |
| `Price` | `decimal(10,2)` | Όχι | `HasPrecision(10, 2)` | Τιμή μονάδας σε EUR |
| `Stock` | `int` | Όχι | — | Διαθέσιμο απόθεμα αποθήκης |
| `ImageUrl` | `varchar(500)` | Όχι | — | URL εικόνας προϊόντος |
| `IsDeleted` | `tinyint(1)` | Όχι | `DEFAULT 0` | Σημαία Soft Delete |
| `DeletedAt` | `datetime(6)` | Ναι | — | Timestamp απενεργοποίησης (UTC) |
| `CreatedAt` | `datetime(6)` | Όχι | — | Timestamp δημιουργίας (UTC) |
| `CategoryId` | `char(36)` | Όχι | `FK → Categories.Id (RESTRICT)`, `INDEX (IX_Products_CategoryId)` | Κατηγορία προϊόντος |

### 2.4 `Orders` (`TechStore.Api.Entities.Order`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID παραγγελίας (`Guid`) |
| `UserId` | `char(36)` | Όχι | `FK → Users.Id (RESTRICT)`, `INDEX (IX_Orders_UserId)` | Πελάτης παραγγελίας |
| `TotalAmount` | `decimal(20,2)` | Όχι | `HasPrecision(20, 2)` | Συνολικό ποσό (υπολογισμένο server-side) |
| `Status` | `varchar(20)` | Όχι | Enum string conversion | `Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled` |
| `ShippingAddress` | `text` | Όχι | AES-256-GCM ciphertext (Base64) | Κρυπτογραφημένη διεύθυνση αποστολής |
| `Phone` | `text` | Όχι | AES-256-GCM ciphertext (Base64) | Κρυπτογραφημένο τηλέφωνο επικοινωνίας |
| `CreatedAt` | `datetime(6)` | Όχι | — | Timestamp καταχώρησης (UTC) |

### 2.5 `OrderItems` (`TechStore.Api.Entities.OrderItem`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID γραμμής παραγγελίας (`Guid`) |
| `OrderId` | `char(36)` | Όχι | `FK → Orders.Id (CASCADE)`, `INDEX (IX_OrderItems_OrderId)` | Γονική παραγγελία |
| `ProductId` | `char(36)` | Όχι | `FK → Products.Id (RESTRICT)`, `INDEX (IX_OrderItems_ProductId)` | Προϊόν παραγγελίας |
| `ProductName` | `varchar(150)` | Όχι | — | Snapshot ονόματος προϊόντος κατά την αγορά |
| `UnitPrice` | `decimal(10,2)` | Όχι | `HasPrecision(10, 2)` | Snapshot τιμής μονάδας κατά την αγορά |
| `Quantity` | `int` | Όχι | — | Ποσότητα τεμαχίων |

### 2.6 `AdBanners` (`TechStore.Api.Entities.AdBanner`)
| Στήλη | Τύπος MySQL | Nullable | Περιορισμοί / Indexes | Περιγραφή |
| :--- | :--- | :-: | :--- | :--- |
| `Id` | `char(36)` | Όχι | `PRIMARY KEY` | UUID banner (`Guid`) |
| `Title` | `varchar(150)` | Όχι | — | Τίτλος προωθητικού banner |
| `ImageUrl` | `varchar(500)` | Όχι | — | URL εικόνας |
| `TargetUrl` | `varchar(500)` | Όχι | — | Σύνδεσμος προορισμού |
| `SlotPosition` | `varchar(50)` | Όχι | — | Θέση προβολής (`top` ή `sidebar`) |
| `IsActive` | `tinyint(1)` | Όχι | `DEFAULT 1` | Αν το banner είναι ενεργό |

---

## 3. Σχέσεις (1-N) & Πολιτικές Διαγραφής

| Σχέση | Καρδικότητα | Foreign Key | `OnDelete` | Αιτιολόγηση |
| :--- | :-: | :--- | :--- | :--- |
| `Categories` → `Products` | `1 : N` | `Products.CategoryId` | `Restrict` | Αποτρέπει διαγραφή κατηγορίας με συνδεδεμένα προϊόντα (`409 Conflict`). |
| `Users` → `Orders` | `1 : N` | `Orders.UserId` | `Restrict` | Διατηρεί το ιστορικό παραγγελιών· η διαγραφή λογαριασμού (GDPR) γίνεται με ανωνυμοποίηση. |
| `Orders` → `OrderItems` | `1 : N` | `OrderItems.OrderId` | `Cascade` | Τα `OrderItems` ανήκουν αποκλειστικά στη γονική παραγγελία. |
| `Products` → `OrderItems` | `1 : N` | `OrderItems.ProductId` | `Restrict` | Διατηρεί αναφορική ακεραιότητα ιστορικών παραγγελιών· τα προϊόντα διαγράφονται με Soft Delete. |

---

## 4. EF Core Global Query Filter (Soft Delete)

Στο `AppDbContext.OnModelCreating`:
```csharp
entity.HasQueryFilter(p => !p.IsDeleted);
```
* **Αυτόματη απόκρυψη:** Όλα τα public endpoints (`GET /api/products`, `GET /api/products/{id}`) και το checkout (`GetActiveProductAsync`) αγνοούν αυτόματα soft-deleted προϊόντα.
* **Εξαιρέσεις με `.IgnoreQueryFilters()`:** Χρησιμοποιείται σκόπιμα σε:
  1. `GET /api/admin/products?includeDeleted=true`, `DELETE /api/products/{id}` και `PATCH /api/products/{id}/restore`.
  2. `DELETE /api/categories/{id}` (έλεγχος συνδεδεμένων προϊόντων ώστε να επιστρέφεται `409` αντί `500` από `ON DELETE RESTRICT`).
  3. `OrderRepository.TryRestoreStockAsync` (επαναφορά αποθέματος κατά την ακύρωση παραγγελίας ακόμη κι αν το προϊόν έγινε στο μεταξύ soft-deleted).

---

## 5. Κρυπτογράφηση PII & GDPR Ανωνυμοποίηση

* **AES-256-GCM (`IPiiEncryptionService`):** Οι στήλες `Orders.ShippingAddress` και `Orders.Phone` κρυπτογραφούνται πριν την αποθήκευση με `AesGcm` (12-byte τυχαίο nonce + 16-byte authentication tag, 256-bit Base64 κλειδί από configuration `PiiEncryption:Key`) και αποθηκεύονται ως `text`.
* **GDPR Ανωνυμοποίηση (`DELETE /api/users/me`):** Ενημερώνει in-place την εγγραφή του χρήστη (`Username = "deleted_<shortId>"`, `Email = "deleted_<shortId>@anonymized.local"`, `PasswordHash = User.AnonymizedPasswordHash`) και αντικαθιστά τα `ShippingAddress`/`Phone` όλων των παραγγελιών του με κρυπτογραφημένο `"[ANONYMIZED]"`, διατηρώντας άθικτα τα λογιστικά στοιχεία (`TotalAmount`, `OrderItems`).

---

## 6. Ιστορικό EF Core Migrations (`Backend/TechStore.Api/Data/Migrations/`)

| # | Migration File | Story / Sprint | Αλλαγές Σχήματος |
| :-: | :--- | :--- | :--- |
| 1 | `20261121195630_InitialUserCreate.cs` | `TES-1` (Sprint 1) | Δημιουργία πίνακα `Users` με unique indexes σε `Username` & `Email`. |
| 2 | `20261203125414_AddCatalogAndBanners.cs` | `TES-2` (Sprint 2) | Δημιουργία πινάκων `Categories`, `Products` (FK `CategoryId`, `IsDeleted`) και `AdBanners`. |
| 3 | `20261204132714_AddProductCreatedAt.cs` | `TES-2` (Sprint 2) | Προσθήκη στήλης `Products.CreatedAt` (`datetime(6)`) για ταξινόμηση `newest`. |
| 4 | `20261207133217_UniqueCategoryName.cs` | `TES-3` (Sprint 2) | Προσθήκη unique index `IX_Categories_Name` με collation `utf8mb4_general_ci`. |
| 5 | `20261210133852_AddProductDeletedAt.cs` | `TES-4` / `TES-5` | Προσθήκη nullable στήλης `Products.DeletedAt` (`datetime(6)`) για Soft Delete audit. |
| 6 | `20261215153411_AddOrdersAndOrderItems.cs` | `TES-6` (Sprint 3) | Δημιουργία πινάκων `Orders` (`ShippingAddress`/`Phone` ως `text`, `TotalAmount` `decimal(20,2)`) και `OrderItems`. |

---

## 7. Αρχικά Δεδομένα (`DbSeeder`)

Ο `DbSeeder` εκτελείται idempotently κατά την εκκίνηση της εφαρμογής (μετά το `Database.MigrateAsync()`) και εξασφαλίζει:
* **1 Admin χρήστη:** `username: "admin"`, `email: "admin@techstore.local"`, `role: "Admin"` (κωδικός από `TECHSTORE_ADMIN_PASSWORD`).
* **5 Κατηγορίες:** *Laptops, Smartphones, Monitors, Accessories, Gaming*.
* **10 Προϊόντα** κατανεμημένα στις 5 κατηγορίες.
* **2 Ενεργά Promo Banners:** *TechStore Summer Deals* (`slotPosition: "top"`) και *Gaming Collection* (`slotPosition: "sidebar"`).