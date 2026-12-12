import { test, expect } from '@playwright/test';

test.describe('Catalog Public Flow (US-02)', () => {
  test('φορτώνει τον κατάλογο χωρίς login με seeded προϊόντα και promo banner', async ({ page }) => {
    await page.goto('/');

    // Επαλήθευση βασικού τίτλου και seeded προϊόντων χωρίς αυθεντικοποίηση
    await expect(page.getByRole('heading', { name: 'Κατάλογος Προϊόντων' })).toBeVisible();
    await expect(page.getByText(/Σύνολο: [1-9]\d+ προϊόντα/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PlayStation 5', exact: true })).toBeVisible();

    // Επαλήθευση εμφάνισης ενεργού seeded promo banner από το /api/banners/active
    await expect(page.getByText('TechStore Summer Deals')).toBeVisible();
  });

  test('αναζητά προϊόν με λέξη-κλειδί και φιλτράρει ανά κατηγορία', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeVisible();

    // 1. Αναζήτηση με λέξη-κλειδί
    const searchInput = page.getByPlaceholder('Αναζήτηση προϊόντων...');
    await searchInput.fill('MacBook');

    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PlayStation 5', exact: true })).toBeHidden();

    // Καθαρισμός αναζήτησης
    await searchInput.fill('');
    await expect(page.getByRole('heading', { name: 'PlayStation 5', exact: true })).toBeVisible();

    // 2. Φιλτράρισμα ανά κατηγορία (Gaming)
    const categorySelect = page.locator('select').first();
    await categorySelect.selectOption({ label: 'Gaming' });

    await expect(page.getByRole('heading', { name: 'PlayStation 5', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Xbox Wireless Controller', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeHidden();
  });

  test('πλοηγείται στο /products/:id και εμφανίζει τίτλο, περιγραφή και τιμή', async ({ page }) => {
    await page.goto('/');

    // Απομόνωση ενός συγκεκριμένου seeded προϊόντος για σταθερό κλικ
    const searchInput = page.getByPlaceholder('Αναζήτηση προϊόντων...');
    await searchInput.fill('MacBook Air M3');
    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PlayStation 5', exact: true })).toBeHidden();

    // Κλικ στο link/κουμπί λεπτομερειών της κάρτας
    const detailsTrigger = page
      .locator('a[href^="/products/"], button:has-text("Λεπτομέρειες"), button:has-text("Προβολή")')
      .first();
    await detailsTrigger.click();

    // Επαλήθευση URL και βασικών στοιχείων προϊόντος
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+/i);
    await expect(page.getByRole('heading', { name: 'MacBook Air M3', exact: true })).toBeVisible();
    await expect(page.getByText('MacBook Air M3').nth(1)).toBeVisible();
    await expect(page.getByText(/1\.?199[,.]00\s*€/).first()).toBeVisible();
  });
});