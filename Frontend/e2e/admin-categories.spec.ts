import { test, expect } from '@playwright/test';

const ADMIN_USERNAME = process.env.TECHSTORE_ADMIN_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.TECHSTORE_ADMIN_PASSWORD ?? 'Admin123!';

test.describe('Admin Categories & RBAC Flow (US-03)', () => {
  test('RBAC: μπλοκάρει Guest (redirect /login) και Customer (redirect /) από το /admin/categories', async ({
    page,
  }) => {
    // 1. Ανώνυμος επισκέπτης (Guest) -> redirect στο /login
    await page.goto('/admin/categories');
    await expect(page).toHaveURL(/\/login$/);

    // 2. Εγγραφή νέου Customer
    const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const customerUsername = `cust_${uniqueSuffix}`;
    const customerEmail = `${customerUsername}@techstore.test`;

    await page.goto('/register');
    await page.locator('#register-username').fill(customerUsername);
    await page.locator('#register-email').fill(customerEmail);
    await page.locator('#register-password').fill('Customer123!');
    await page.locator('#register-confirm-password').fill('Customer123!');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Admin Panel' })).toBeHidden();

    // 3. Απόπειρα πρόσβασης του Customer στο /admin/categories -> μπλοκάρισμα από AdminRoute
    await page.goto('/admin/categories');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Διαχείριση Κατηγοριών' })).toBeHidden();
    await expect(
      page.getByText('Δεν έχετε δικαιώματα διαχειριστή για αυτή τη σελίδα.')
    ).toBeVisible();
  });

  test('Admin: δημιουργεί κατηγορία, την επεξεργάζεται, τη βλέπει στα φίλτρα του / και τη διαγράφει', async ({
    page,
  }) => {
    const suffix = Date.now();
    const initialName = `E2E Cat ${suffix}`;
    const updatedName = `E2E Edited ${suffix}`;
    const initialDesc = 'Προσωρινή κατηγορία δοκιμής E2E';
    const updatedDesc = 'Ενημερωμένη περιγραφή δοκιμής E2E';

    // 1. Σύνδεση ως Admin
    await page.goto('/login');
    await page.locator('#login-username').fill(ADMIN_USERNAME);
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Admin Panel' })).toBeVisible();

    // 2. Πλοήγηση στο /admin/categories μέσω Admin Panel
    await page.getByRole('link', { name: 'Admin Panel' }).click();
    await expect(page).toHaveURL(/\/admin\/categories$/);
    await expect(page.getByRole('heading', { name: 'Διαχείριση Κατηγοριών' })).toBeVisible();

    // 3. Δημιουργία νέας κατηγορίας
    await page.getByRole('button', { name: 'Νέα Κατηγορία' }).click();
    await page.locator('#category-name').fill(initialName);
    await page.locator('#category-description').fill(initialDesc);
    await page.getByRole('button', { name: 'Δημιουργία' }).click();

    await expect(page.getByRole('status')).toContainText(initialName);
    const createdRow = page.locator('tr', { hasText: initialName });
    await expect(createdRow).toBeVisible();

    // 4. Επεξεργασία της κατηγορίας
    await createdRow.getByRole('button', { name: 'Επεξεργασία' }).click();
    await page.locator('#category-name').fill(updatedName);
    await page.locator('#category-description').fill(updatedDesc);
    await page.getByRole('button', { name: 'Αποθήκευση Αλλαγών' }).click();

    await expect(page.getByRole('status')).toContainText(updatedName);
    const updatedRow = page.locator('tr', { hasText: updatedName });
    await expect(updatedRow).toBeVisible();

    // 5. Επιβεβαίωση εμφάνισης στα φίλτρα του δημόσιου καταλόγου (/)
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Κατάλογος Προϊόντων' })).toBeVisible();
    const categorySelect = page.locator('select').first();
    await expect(categorySelect.locator('option', { hasText: updatedName })).toHaveCount(1);

    // 6. Επιστροφή στο /admin/categories και έλεγχος 409 σε κατηγορία με προϊόντα (Laptops)
    await page.goto('/admin/categories');
    const laptopsRow = page.locator('tr', { hasText: 'Laptops' });
    await laptopsRow.getByRole('button', { name: 'Διαγραφή' }).click();
    await page.getByRole('button', { name: 'Επιβεβαίωση Διαγραφής' }).click();
    await expect(page.locator('.alert-error')).toBeVisible();
    await expect(laptopsRow).toBeVisible();

    // 7. Διαγραφή της δοκιμαστικής κατηγορίας (χωρίς προϊόντα)
    const rowToDelete = page.locator('tr', { hasText: updatedName });
    await rowToDelete.getByRole('button', { name: 'Διαγραφή' }).click();
    await page.getByRole('button', { name: 'Επιβεβαίωση Διαγραφής' }).click();

    await expect(page.getByRole('status')).toContainText(updatedName);
    await expect(page.locator('tr', { hasText: updatedName })).toHaveCount(0);
  });
});