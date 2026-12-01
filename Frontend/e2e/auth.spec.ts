import { expect, test } from '@playwright/test';

test.describe('Authentication E2E Flow', () => {
  test('register, persist session on reload, logout, handle wrong login and login again', async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-6);
    const username = `e2e_${uniqueSuffix}`;
    const email = `e2e_${uniqueSuffix}@techstore.gr`;
    const password = 'Password123!';

    // 1. Εγγραφή νέου χρήστη (με άμεσο έλεγχο του HTTP 201 από το API)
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

    expect(
      registerRes.status(),
      `Register API failed: ${await registerRes.text()}`,
    ).toBe(201);

    await expect(page).toHaveURL('/');
    await expect(
      page.getByText(`Ο λογαριασμός "${username}" δημιουργήθηκε με επιτυχία!`),
    ).toBeVisible();
    await expect(page.locator('header')).toContainText(username);
    await expect(page.locator('header')).toContainText('Customer');

    // 2. Διατήρηση συνεδρίας μετά από refresh (/api/auth/me)
    await page.reload();
    await expect(page.locator('header')).toContainText(username);
    await expect(page.locator('header')).toContainText('Customer');

    // 3. Αποσύνδεση
    await page.locator('header').getByRole('button', { name: 'Αποσύνδεση' }).click();
    await expect(
      page.locator('header').getByRole('link', { name: 'Σύνδεση' }),
    ).toBeVisible();

    // 4. Αποτυχημένη σύνδεση με λάθος κωδικό
    await page.goto('/login');
    await page.getByLabel('Όνομα χρήστη').fill(username);
    await page.getByLabel('Κωδικός πρόσβασης').fill('WrongPass!');
    await page.getByRole('button', { name: 'Σύνδεση' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // 5. Επιτυχής σύνδεση με τα σωστά στοιχεία
    await page.getByLabel('Κωδικός πρόσβασης').fill(password);

    const [loginRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/login') &&
          res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Σύνδεση' }).click(),
    ]);

    expect(
      loginRes.status(),
      `Login API failed: ${await loginRes.text()}`,
    ).toBe(200);

    await expect(page).toHaveURL('/');
    await expect(
      page.getByText(`Επιτυχής σύνδεση! Καλώς ήρθες, ${username}.`),
    ).toBeVisible();
    await expect(page.locator('header')).toContainText(username);
  });
});