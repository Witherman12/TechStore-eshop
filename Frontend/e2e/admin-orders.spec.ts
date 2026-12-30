import { expect, test, type Locator } from '@playwright/test';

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
}

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = process.env.TECHSTORE_ADMIN_PASSWORD ?? 'Admin123!';

async function getSelectOptionValues(
  select: Locator,
): Promise<(string | null)[]> {
  const options = await select.locator('option').all();
  return Promise.all(options.map((opt) => opt.getAttribute('value')));
}

test.describe('Admin Orders Management & State Machine E2E (TES-8 / US-08)', () => {
  test('Admin βλέπει νέα παραγγελία στο /admin/orders, τη μεταβάλλει σε Processing → Shipped → Delivered και ο πελάτης τη βλέπει στο /orders', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const customerUsername = `e2e_admord_${uniqueSuffix}`;
    const customerEmail = `e2e_admord_${uniqueSuffix}@techstore.gr`;
    const customerPassword = 'Password123!';

    // 1. Εγγραφή Customer & δημιουργία νέας παραγγελίας (Pending)
    await page.goto('/register');
    await page.getByLabel('Όνομα χρήστη').fill(customerUsername);
    await page.getByLabel('Email').fill(customerEmail);
    await page
      .getByLabel('Κωδικός πρόσβασης', { exact: true })
      .fill(customerPassword);
    await page.getByLabel('Επιβεβαίωση κωδικού').fill(customerPassword);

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

    expect(registerRes.status()).toBe(201);
    expect(catalogRes.status()).toBe(200);
    await expect(page).toHaveURL('/');

    // Επιλογή 3ου διαθέσιμου seeded προϊόντος (αποφυγή σύγκρουσης stock με checkout & orders-and-gdpr)
    const catalogData = (await catalogRes.json()) as PaginatedProductsResponse;
    const eligibleProducts = catalogData.items.filter(
      (p) => !p.name.startsWith('E2E ') && p.stock >= 1,
    );
    const targetProduct =
      eligibleProducts[2] ??
      eligibleProducts[0] ??
      catalogData.items.find((p) => p.stock >= 1);

    expect(
      targetProduct,
      'Δεν βρέθηκε διαθέσιμο προϊόν με stock >= 1 στον κατάλογο.',
    ).toBeTruthy();

    const productCard = page
      .locator('article')
      .filter({
        has: page.getByRole('heading', {
          name: targetProduct!.name,
          exact: true,
        }),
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
    await page.locator('#checkout-street').fill('Σταδίου 88');
    await page.locator('#checkout-city').fill('Αθήνα');
    await page.locator('#checkout-postal-code').fill('10561');
    await page.locator('#checkout-phone').fill('6944556677');

    const [createOrderRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/orders') &&
          !res.url().includes('/api/admin/orders') &&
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

    // 2. Αποσύνδεση Customer από public σελίδα (χωρίς state.from=/checkout) & Σύνδεση ως Admin
    await page.goto('/');
    await page
      .locator('header')
      .getByRole('button', { name: 'Αποσύνδεση' })
      .click();
    await page.locator('header').getByRole('link', { name: 'Σύνδεση' }).click();
    await expect(page).toHaveURL('/login');
    await page.locator('#login-username').fill(ADMIN_USERNAME);
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();

    // 3. Πλοήγηση στο /admin/orders & εντοπισμός της νέας παραγγελίας
    await page
      .locator('header')
      .getByRole('link', { name: 'Admin Panel' })
      .click();

    const [adminOrdersRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/orders') &&
          res.request().method() === 'GET',
      ),
      page.locator('aside a[href="/admin/orders"]').click(),
    ]);

    expect(adminOrdersRes.status()).toBe(200);
    await expect(page).toHaveURL('/admin/orders');
    await expect(
      page.getByRole('heading', { name: 'Διαχείριση Παραγγελιών' }),
    ).toBeVisible();

    const orderRow = page.getByTestId(`admin-order-row-${createdOrder.id}`);
    await expect(orderRow).toBeVisible();
    await expect(orderRow).toContainText(customerUsername);

    const statusBadge = page.getByTestId(
      `admin-order-status-${createdOrder.id}`,
    );
    const statusSelect = page.getByTestId(
      `order-status-select-${createdOrder.id}`,
    );

    await expect(statusBadge).toContainText('Pending');
    await expect(statusSelect).toBeEnabled();

    // Έλεγχος modal λεπτομερειών
    await orderRow.getByRole('button', { name: 'Λεπτομέρειες' }).click();
    const detailsDialog = page.getByRole('dialog');
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog).toContainText(customerEmail);
    await expect(detailsDialog).toContainText('Σταδίου 88, Αθήνα, 10561');
    await expect(detailsDialog).toContainText('6944556677');
    await detailsDialog.getByRole('button', { name: 'Κλείσιμο', exact: true }).click();
    await expect(detailsDialog).toBeHidden();

    // 4. Έλεγχος επιτρεπτών μεταβάσεων για Pending -> αλλαγή σε Processing
    const pendingOptions = await getSelectOptionValues(statusSelect);
    expect(pendingOptions).toEqual(['Pending', 'Processing', 'Cancelled']);

    const [toProcessingRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/admin/orders/${createdOrder.id}/status`) &&
          res.request().method() === 'PUT',
      ),
      statusSelect.selectOption('Processing'),
    ]);
    expect(toProcessingRes.status()).toBe(200);
    await expect(statusBadge).toContainText('Processing');

    // 5. Processing -> Shipped
    const processingOptions = await getSelectOptionValues(statusSelect);
    expect(processingOptions).toEqual(['Processing', 'Shipped', 'Cancelled']);

    const [toShippedRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/admin/orders/${createdOrder.id}/status`) &&
          res.request().method() === 'PUT',
      ),
      statusSelect.selectOption('Shipped'),
    ]);
    expect(toShippedRes.status()).toBe(200);
    await expect(statusBadge).toContainText('Shipped');

    // 6. Shipped -> Delivered (και απενεργοποίηση dropdown σε τελική κατάσταση)
    const shippedOptions = await getSelectOptionValues(statusSelect);
    expect(shippedOptions).toEqual(['Shipped', 'Delivered']);

    const [toDeliveredRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/admin/orders/${createdOrder.id}/status`) &&
          res.request().method() === 'PUT',
      ),
      statusSelect.selectOption('Delivered'),
    ]);
    expect(toDeliveredRes.status()).toBe(200);
    await expect(statusBadge).toContainText('Delivered');
    await expect(statusSelect).toBeDisabled();

    // 7. Έλεγχος φίλτρου κατάστασης (Delivered tab)
    const [filteredDeliveredRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/orders') &&
          res.url().includes('status=Delivered') &&
          res.request().method() === 'GET',
      ),
      page.getByTestId('status-filter-Delivered').click(),
    ]);
    expect(filteredDeliveredRes.status()).toBe(200);
    await expect(orderRow).toBeVisible();

    // 8. Αποσύνδεση Admin, επανασύνδεση Customer & έλεγχος στο /orders
    // 8. Αποσύνδεση Admin από public σελίδα, επανασύνδεση Customer & έλεγχος στο /orders
    await page.goto('/');
    await page
      .locator('header')
      .getByRole('button', { name: 'Αποσύνδεση' })
      .click();
    await page.locator('header').getByRole('link', { name: 'Σύνδεση' }).click();
    await expect(page).toHaveURL('/login');
    await page.locator('#login-username').fill(customerUsername);
    await page.locator('#login-password').fill(customerPassword);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL('/');

    const [customerOrdersRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/orders/my') &&
          res.request().method() === 'GET',
      ),
      page.locator('header a[href="/orders"]').first().click(),
    ]);
    expect(customerOrdersRes.status()).toBe(200);
    await expect(page).toHaveURL('/orders');

    const customerOrderCard = page.getByTestId(`order-card-${createdOrder.id}`);
    await expect(customerOrderCard).toBeVisible();
    await expect(
      customerOrderCard.getByTestId('order-status-badge'),
    ).toContainText('Delivered');
    await expect(
      customerOrderCard.getByRole('button', { name: /Ακύρωση Παραγγελίας/i }),
    ).toHaveCount(0);
  });
});