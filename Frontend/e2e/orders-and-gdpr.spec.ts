import { expect, test } from '@playwright/test';

interface CatalogProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
}

interface PaginatedProductsResponse {
  items: CatalogProduct[];
}

interface OrderResponse {
  id: string;
  status: string;
  totalAmount: number;
  shippingAddress: string;
  phone: string;
  createdAt: string;
  items: Array<{
    productId: string;
    productName: string;
    unitPrice: number;
    quantity: number;
  }>;
}

interface UserDataExportResponse {
  profile: {
    userId: string;
    username: string;
    email: string;
    role: string;
    createdAt: string;
  };
  orders: OrderResponse[];
  exportedAt: string;
}

test.describe('Orders History/Cancel & GDPR E2E Flow (TES-7 / US-07)', () => {
  test('Customer δημιουργεί παραγγελία, τη βλέπει στο /orders ως Pending, την ακυρώνει σε Cancelled και επανέρχεται το stock', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const username = `e2e_ord_${uniqueSuffix}`;
    const email = `e2e_ord_${uniqueSuffix}@techstore.gr`;
    const password = 'Password123!';

    // 1. Εγγραφή Customer & φόρτωση καταλόγου (/)
    await page.goto('/register');
    await page.getByLabel('Όνομα χρήστη').fill(username);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Κωδικός πρόσβασης', { exact: true }).fill(password);
    await page.getByLabel('Επιβεβαίωση κωδικού').fill(password);

    const [registerRes, catalogRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/register') &&
          res.request().method() === 'POST',
      ),
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/products') &&
          !res.url().includes('/api/admin/products') &&
          res.request().method() === 'GET' &&
          res.status() === 200,
      ),
      page.getByRole('button', { name: 'Δημιουργία λογαριασμού' }).click(),
    ]);

    expect(
      registerRes.status(),
      `Register API failed: ${await registerRes.text()}`,
    ).toBe(201);
    expect(catalogRes.status()).toBe(200);
    await expect(page).toHaveURL('/');

    // 2. Επιλογή του 2ου διαθέσιμου seeded προϊόντος (αποφυγή σύγκρουσης stock με το checkout.spec.ts)
    const catalogData = (await catalogRes.json()) as PaginatedProductsResponse;
    const eligibleProducts = catalogData.items.filter(
      (p) => !p.name.startsWith('E2E ') && p.stock >= 1,
    );
    const targetProduct =
      eligibleProducts[1] ??
      eligibleProducts[0] ??
      catalogData.items.find((p) => p.stock >= 1);

    expect(
      targetProduct,
      'Δεν βρέθηκε διαθέσιμο προϊόν με stock >= 1 στον κατάλογο.',
    ).toBeTruthy();

    const product = targetProduct!;
    const initialStock = product.stock;

    // 3. Προσθήκη στο καλάθι & ολοκλήρωση παραγγελίας στο /checkout
    const productCard = page
      .locator('article')
      .filter({
        has: page.getByRole('heading', { name: product.name, exact: true }),
      })
      .first();

    await expect(productCard).toBeVisible();
    await productCard
      .getByRole('button', { name: 'Προσθήκη στο καλάθι' })
      .click();
    await expect(page.getByTestId('cart-badge')).toHaveText('1');

    await page.locator('header a[href="/cart"]').click();
    await expect(page).toHaveURL('/cart');
    await page
      .getByRole('button', { name: 'Συνέχεια στην Παραγγελία' })
      .click();

    await expect(page).toHaveURL('/checkout');
    await page.locator('#checkout-street').fill('Πανεπιστημίου 45');
    await page.locator('#checkout-city').fill('Αθήνα');
    await page.locator('#checkout-postal-code').fill('10564');
    await page.locator('#checkout-phone').fill('6987654321');

    const [createOrderRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/orders') &&
          res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Ολοκλήρωση Παραγγελίας' }).click(),
    ]);

    expect(
      createOrderRes.status(),
      `Create Order API failed: ${await createOrderRes.text()}`,
    ).toBe(201);

    const createdOrder = (await createOrderRes.json()) as OrderResponse;
    expect(createdOrder.status).toBe('Pending');
    await expect(
      page.getByRole('heading', {
        name: 'Η παραγγελία σας καταχωρήθηκε επιτυχώς!',
      }),
    ).toBeVisible();

    // 4. Επιβεβαίωση μείωσης αποθέματος κατά 1
    const [afterOrderDetailsRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/products/${product.id}`) &&
          res.request().method() === 'GET',
      ),
      page.goto(`/products/${product.id}`),
    ]);
    expect(afterOrderDetailsRes.status()).toBe(200);
    const productAfterOrder =
      (await afterOrderDetailsRes.json()) as CatalogProduct;
    expect(productAfterOrder.stock).toBe(initialStock - 1);

    // 5. Πλοήγηση στο /orders & επαλήθευση εμφάνισης με status Pending
    const [myOrdersRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/orders/my') &&
          res.request().method() === 'GET',
      ),
      page.locator('header a[href="/orders"]').first().click(),
    ]);

    expect(myOrdersRes.status()).toBe(200);
    await expect(page).toHaveURL('/orders');

    const myOrders = (await myOrdersRes.json()) as OrderResponse[];
    const matchedOrder = myOrders.find((o) => o.id === createdOrder.id);
    expect(matchedOrder).toBeTruthy();
    expect(matchedOrder!.status).toBe('Pending');

    await expect(
      page.getByRole('heading', { name: /Οι Παραγγελίες μου/i }),
    ).toBeVisible();
    await expect(
      page.getByText(new RegExp(createdOrder.id.slice(0, 8), 'i')).first(),
    ).toBeVisible();
    await expect(page.getByText(/Εκκρεμεί|Pending/i).first()).toBeVisible();

    // 6. Ακύρωση μέσω confirmation dialog & επιβεβαίωση αλλαγής σε Cancelled
    const cancelBtn = page
      .getByRole('button', { name: /Ακύρωση Παραγγελίας/i })
      .first();
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('heading', { name: 'Ακύρωση Παραγγελίας' }),
    ).toBeVisible();

    const [cancelRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/orders/${createdOrder.id}/cancel`) &&
          res.request().method() === 'PUT',
      ),
      dialog.getByRole('button', { name: 'Επιβεβαίωση Ακύρωσης' }).click(),
    ]);

    expect(
      cancelRes.status(),
      `Cancel Order API failed: ${await cancelRes.text()}`,
    ).toBe(200);
    const cancelledOrder = (await cancelRes.json()) as OrderResponse;
    expect(cancelledOrder.status).toBe('Cancelled');

    await expect(dialog).toBeHidden();
    await expect(page.getByText(/Ακυρώθηκε|Cancelled/i).first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Ακύρωση Παραγγελίας/i }),
    ).toHaveCount(0);

    // 7. Επιβεβαίωση επαναφοράς αποθέματος στο /products/:id
    const [restoredDetailsRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/products/${product.id}`) &&
          res.request().method() === 'GET',
      ),
      page.goto(`/products/${product.id}`),
    ]);
    expect(restoredDetailsRes.status()).toBe(200);

    const restoredProduct = (await restoredDetailsRes.json()) as CatalogProduct;
    expect(restoredProduct.stock).toBe(initialStock);
    await expect(
      page.getByText(`Διαθέσιμα: ${initialStock} τεμ.`),
    ).toBeVisible();
  });

  test('CookieConsentBanner αποκρύπτει ζωντανά το AdSlot και το /profile/privacy υποστηρίζει αλλαγή cookies, JSON export και διαγραφή λογαριασμού', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const username = `e2e_gdpr_${uniqueSuffix}`;
    const email = `e2e_gdpr_${uniqueSuffix}@techstore.gr`;
    const password = 'Password123!';

    // 1. Αρχική φόρτωση / με καθαρό localStorage -> εμφανίζονται AdSlot & CookieConsentBanner
    await page.goto('/');
    const promoBanner = page.locator('#promo-banner');
    const consentBanner = page.getByTestId('cookie-consent-banner');

    await expect(promoBanner).toBeVisible();
    await expect(consentBanner).toBeVisible();

    // 2. Απόρριψη marketing cookies -> ζωντανή απόκρυψη AdSlot χωρίς reload
    await consentBanner
      .getByRole('button', { name: 'Μόνο απαραίτητα' })
      .click();

    await expect(consentBanner).toBeHidden();
    await expect(promoBanner).toBeHidden();

    const storedConsent = await page.evaluate(() =>
      localStorage.getItem('techstore_cookie_consent'),
    );
    expect(storedConsent).toBe('essential');

    // Διατήρηση επιλογής μετά από reload
    await page.reload();
    await expect(consentBanner).toBeHidden();
    await expect(promoBanner).toBeHidden();

    // 3. Εγγραφή Customer & πλοήγηση στο /profile/privacy
    await page.goto('/register');
    await page.getByLabel('Όνομα χρήστη').fill(username);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Κωδικός πρόσβασης', { exact: true }).fill(password);
    await page.getByLabel('Επιβεβαίωση κωδικού').fill(password);

    const [registerRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/register') &&
          res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Δημιουργία λογαριασμού' }).click(),
    ]);
    expect(registerRes.status()).toBe(201);
    await expect(page).toHaveURL('/');

    await page.locator('header a[href="/profile/privacy"]').first().click();
    await expect(page).toHaveURL('/profile/privacy');
    await expect(
      page.getByRole('heading', { name: 'Απόρρητο & Προσωπικά Δεδομένα' }),
    ).toBeVisible();
    await expect(page.getByTestId('cookie-consent-status')).toContainText(
      'Μόνο απαραίτητα',
    );

    // 4. Εναλλαγή cookies σε "Αποδοχή όλων" -> επανεμφάνιση AdSlot στον κατάλογο
    await page.getByRole('button', { name: 'Αποδοχή όλων' }).click();
    await expect(page.getByTestId('cookie-consent-status')).toContainText(
      'Αποδοχή όλων',
    );

    // 5. Εξαγωγή προσωπικών δεδομένων (JSON export & download)
    const [exportRes, download] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/users/me/export') &&
          res.request().method() === 'GET',
      ),
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Εξαγωγή Δεδομένων (JSON)' }).click(),
    ]);

    expect(exportRes.status()).toBe(200);
    expect(download.suggestedFilename()).toBe('techstore-my-data.json');

    const exportPayload = (await exportRes.json()) as UserDataExportResponse;
    expect(exportPayload.profile.username).toBe(username);
    expect(exportPayload.profile.email).toBe(email);
    expect(Array.isArray(exportPayload.orders)).toBe(true);

    // Επιβεβαίωση ότι το AdSlot επέστρεψε στο /
    await page.locator('header a[href="/"]').first().click();
    await expect(page).toHaveURL('/');
    await expect(promoBanner).toBeVisible();

    // 6. Διαγραφή / ανωνυμοποίηση λογαριασμού με confirmation modal
    await page.locator('header a[href="/profile/privacy"]').first().click();
    await expect(page).toHaveURL('/profile/privacy');

    await page.getByRole('button', { name: 'Διαγραφή Λογαριασμού' }).click();
    const deleteDialog = page.getByRole('dialog');
    await expect(deleteDialog).toBeVisible();

    const confirmDeleteBtn = deleteDialog.getByRole('button', {
      name: 'Οριστική Διαγραφή',
    });
    await expect(confirmDeleteBtn).toBeDisabled();

    await deleteDialog.locator('#delete-account-confirm-input').fill('ΔΙΑΓΡΑΦΗ');
    await expect(confirmDeleteBtn).toBeEnabled();

    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/users/me') &&
          res.request().method() === 'DELETE',
      ),
      confirmDeleteBtn.click(),
    ]);

    expect(deleteRes.status()).toBe(204);
    await expect(page).toHaveURL('/');
    await expect(
      page.locator('header').getByRole('link', { name: 'Σύνδεση' }),
    ).toBeVisible();

    // 7. Επιβεβαίωση ότι ο ανωνυμοποιημένος λογαριασμός δεν μπορεί να ξανασυνδεθεί (401)
    await page.goto('/login');
    await page.locator('#login-username').fill(username);
    await page.locator('#login-password').fill(password);

    const [loginAfterDeleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/login') &&
          res.request().method() === 'POST',
      ),
      page.locator('button[type="submit"]').click(),
    ]);

    expect(loginAfterDeleteRes.status()).toBe(401);
    await expect(page.locator('.alert-error')).toBeVisible();
  });
});