import { test, expect } from '@playwright/test';

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = process.env.TECHSTORE_ADMIN_PASSWORD ?? 'Admin123!';

test.describe('Admin Soft Delete & Restore Προϊόντος (TES-5 / US-05)', () => {
  test('Απενεργοποίηση προϊόντος, απόκρυψη από κατάλογο/details, επαναφορά και επανεμφάνιση', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const productName = `E2E SoftDelete ${uniqueSuffix}`;
    const productDescription = 'Προϊόν δοκιμής για ροή soft delete και επαναφοράς';

    // 1. Σύνδεση ως Admin
    await page.goto('/login');
    await page.locator('#login-username').fill(ADMIN_USERNAME);
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).not.toHaveURL(/\/login$/);

    // 2. Μετάβαση στο /admin/inventory & δημιουργία νέου προϊόντος
    await page.goto('/admin/inventory');
    await expect(
      page.getByRole('heading', { name: 'Αποθήκη Προϊόντων' })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Νέο Προϊόν' }).click();
    const formDialog = page.getByRole('dialog', { name: 'Νέο Προϊόν' });
    await expect(formDialog).toBeVisible();

    const categorySelect = formDialog.locator('#product-category');
    await expect(categorySelect.locator('option')).not.toHaveCount(1);
    const firstRealCategoryId = await categorySelect
      .locator('option')
      .nth(1)
      .getAttribute('value');
    expect(firstRealCategoryId).toBeTruthy();

    await formDialog.locator('#product-name').fill(productName);
    await categorySelect.selectOption(firstRealCategoryId!);
    await formDialog.locator('#product-price').fill('149.90');
    await formDialog.locator('#product-stock').fill('7');
    await formDialog.locator('#product-description').fill(productDescription);

    const createResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/products') &&
        res.request().method() === 'POST'
    );
    await formDialog.getByRole('button', { name: 'Δημιουργία' }).click();
    const createResponse = await createResponsePromise;
    expect(createResponse.status()).toBe(201);

    const createdProduct = (await createResponse.json()) as { id: string };
    expect(createdProduct.id).toBeTruthy();

    // 3. Επαλήθευση ότι εμφανίζεται ενεργό στον πίνακα του Admin
    const productRow = page.locator('tbody tr', { hasText: productName });
    await expect(productRow).toBeVisible();
    await expect(productRow).toContainText('Ενεργό');

    // 4. Απενεργοποίηση (Soft Delete) μέσω confirmation modal
    await productRow.getByRole('button', { name: 'Απενεργοποίηση' }).click();
    const deleteDialog = page.getByRole('dialog', {
      name: 'Απενεργοποίηση Προϊόντος',
    });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toContainText(productName);

    const deleteResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/products/${createdProduct.id}`) &&
        res.request().method() === 'DELETE'
    );
    await deleteDialog.getByRole('button', { name: 'Απενεργοποίηση' }).click();
    const deleteResponse = await deleteResponsePromise;
    expect(deleteResponse.status()).toBe(204);

    // Επιβεβαίωση μηνύματος επιτυχίας & εξαφάνισης από την default λίστα ενεργών
    await expect(page.getByRole('status')).toContainText(
      `Το προϊόν «${productName}» απενεργοποιήθηκε επιτυχώς.`
    );
    await expect(productRow).toHaveCount(0);

    // 5. Επιβεβαίωση εξαφάνισης από τον δημόσιο κατάλογο (/)
    const publicCatalogAfterDelete = page.waitForResponse(
      (res) =>
        res.url().includes('/api/products') &&
        !res.url().includes('/api/admin/products') &&
        res.request().method() === 'GET'
    );
    await page.goto('/');
    const catalogDeleteRes = await publicCatalogAfterDelete;
    expect(catalogDeleteRes.status()).toBe(200);
    await expect(page.getByText(productName)).toHaveCount(0);

    // 6. Επιβεβαίωση 404 & μηνύματος «δεν βρέθηκε» στο /products/:id
    const detailsAfterDelete = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/products/${createdProduct.id}`) &&
        res.request().method() === 'GET'
    );
    await page.goto(`/products/${createdProduct.id}`);
    const detailsDeleteRes = await detailsAfterDelete;
    expect(detailsDeleteRes.status()).toBe(404);
    await expect(page.getByText(productName)).toHaveCount(0);
    await expect(page.getByText(/δεν βρέθηκε/i).first()).toBeVisible();

    // 7. Επιστροφή στο /admin/inventory, ενεργοποίηση φίλτρου διαγραμμένων & επαναφορά
    await page.goto('/admin/inventory');
    await expect(
      page.getByRole('heading', { name: 'Αποθήκη Προϊόντων' })
    ).toBeVisible();

    const includeDeletedToggle = page.locator('#toggle-include-deleted');
    const includeDeletedResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/admin/products') &&
        res.url().includes('includeDeleted=true') &&
        res.request().method() === 'GET'
    );
    await includeDeletedToggle.check();
    const includeDeletedRes = await includeDeletedResponsePromise;
    expect(includeDeletedRes.status()).toBe(200);

    await page.locator('#inventory-search').fill(productName);
    await expect(productRow).toBeVisible();
    await expect(productRow).toContainText('Διαγραμμένο');

    const restoreResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/products/${createdProduct.id}/restore`) &&
        res.request().method() === 'PATCH'
    );
    await productRow.getByRole('button', { name: 'Επαναφορά' }).click();
    const restoreResponse = await restoreResponsePromise;
    expect(restoreResponse.status()).toBe(200);

    await expect(page.getByRole('status')).toContainText(
      `Το προϊόν «${productName}» επαναφέρθηκε επιτυχώς στον κατάλογο.`
    );
    await expect(productRow).toContainText('Ενεργό');

    // Ξετικάρισμα του φίλτρου — το επαναφερμένο προϊόν παραμένει ορατό ως ενεργό
    await includeDeletedToggle.uncheck();
    await expect(productRow).toBeVisible();
    await expect(productRow).toContainText('Ενεργό');

    // 8. Επιβεβαίωση επανεμφάνισης στον δημόσιο κατάλογο (/) και στο /products/:id
    const publicCatalogAfterRestore = page.waitForResponse(
      (res) =>
        res.url().includes('/api/products') &&
        !res.url().includes('/api/admin/products') &&
        res.request().method() === 'GET'
    );
    await page.goto('/');
    const catalogRestoreRes = await publicCatalogAfterRestore;
    expect(catalogRestoreRes.status()).toBe(200);
    await expect(page.getByText(productName).first()).toBeVisible();

    const detailsAfterRestore = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/products/${createdProduct.id}`) &&
        res.request().method() === 'GET'
    );
    await page.goto(`/products/${createdProduct.id}`);
    const detailsRestoreRes = await detailsAfterRestore;
    expect(detailsRestoreRes.status()).toBe(200);
    await expect(page.getByText(productName).first()).toBeVisible();
  });
});