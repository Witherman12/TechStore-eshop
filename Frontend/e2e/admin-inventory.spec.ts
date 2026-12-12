import { test, expect } from '@playwright/test';

const ADMIN_USERNAME = process.env.TECHSTORE_ADMIN_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.TECHSTORE_ADMIN_PASSWORD ?? 'Admin123!';

test.describe('Admin Inventory Flow (US-04)', () => {
  test('Admin: δημιουργεί προϊόν, ενημερώνει τιμή/απόθεμα και το βλέπει στον δημόσιο κατάλογο (/)', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const initialName = `E2E Mouse ${uniqueSuffix}`;
    const updatedName = `E2E Mouse Pro ${uniqueSuffix}`;

    // 1. Σύνδεση ως Admin
    await page.goto('/login');
    await page.locator('#login-username').fill(ADMIN_USERNAME);
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Admin Panel' })).toBeVisible();

    // 2. Πλοήγηση στο /admin/inventory και επιβεβαίωση φόρτωσης πίνακα
    await page.goto('/admin/inventory');
    await expect(
      page.getByRole('heading', { name: 'Αποθήκη Προϊόντων' })
    ).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();

    // 3. Άνοιγμα modal "Νέο Προϊόν" & έλεγχος client-side validation (τιμή = 0)
    await page.getByRole('button', { name: /Νέο Προϊόν/ }).click();
    await expect(
      page.getByRole('heading', { name: 'Νέο Προϊόν' })
    ).toBeVisible();

    const categorySelect = page.locator('#product-category');
    await expect(
      categorySelect.locator('option', { hasText: 'Accessories' })
    ).toBeAttached();
    await categorySelect.selectOption({ label: 'Accessories' });

    await page.locator('#product-name').fill(initialName);
    await page.locator('#product-price').fill('0');
    await page.locator('#product-stock').fill('12');
    await page.getByRole('button', { name: 'Δημιουργία' }).click();

    await expect(page.locator('.alert-error')).toContainText(
      'αυστηρά μεγαλύτερος από 0'
    );

    // 4. Δημιουργία έγκυρου προϊόντος
    await page.locator('#product-price').fill('149.90');
    await page.locator('#product-description').fill('Ασύρματο ποντίκι E2E δοκιμής');
    await page.getByRole('button', { name: 'Δημιουργία' }).click();

    await expect(page.getByRole('status')).toContainText(initialName);

    // Αναζήτηση στον πίνακα αποθήκης (επιβεβαίωση αποθήκευσης στη βάση)
    const searchAfterCreate = page.waitForResponse(
      (res) =>
        res.url().includes('/api/admin/products') &&
        res.url().includes(uniqueSuffix) &&
        res.status() === 200
    );
    await page.locator('#inventory-search').fill(initialName);
    await searchAfterCreate;

    const createdRow = page.locator('tbody tr', { hasText: initialName });
    await expect(createdRow).toBeVisible();
    await expect(createdRow).toContainText(/149[.,]90/);
    await expect(createdRow).toContainText('12 τεμ.');

    // 5. Επεξεργασία ονόματος, τιμής και αποθέματος (χαμηλό stock <= 5)
    await createdRow.getByRole('button', { name: /Επεξεργασία/ }).click();
    await expect(
      page.getByRole('heading', { name: 'Επεξεργασία Προϊόντος' })
    ).toBeVisible();

    await page.locator('#product-name').fill(updatedName);
    await page.locator('#product-price').fill('199.50');
    await page.locator('#product-stock').fill('3');
    await page.getByRole('button', { name: 'Αποθήκευση Αλλαγών' }).click();

    await expect(page.getByRole('status')).toContainText(updatedName);

    const searchAfterUpdate = page.waitForResponse(
      (res) =>
        res.url().includes('/api/admin/products') &&
        res.url().includes(uniqueSuffix) &&
        res.status() === 200
    );
    await page.locator('#inventory-search').fill(updatedName);
    await searchAfterUpdate;

    const updatedRow = page.locator('tbody tr', { hasText: updatedName });
    await expect(updatedRow).toBeVisible();
    await expect(updatedRow).toContainText(/199[.,]50/);
    await expect(updatedRow).toContainText('Χαμηλό (3)');

    // 6. Επιβεβαίωση ότι το ενημερωμένο προϊόν εμφανίζεται στον δημόσιο κατάλογο (/)
    await page.goto('/');
    await expect(page.getByText(updatedName).first()).toBeVisible();
    const publicProductCard = page
      .locator('article, a, div')
      .filter({ hasText: updatedName })
      .filter({ hasText: /199[.,]50/ })
      .first();
    await expect(publicProductCard).toBeVisible();
  });
});