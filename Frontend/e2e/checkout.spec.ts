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

interface CreatedOrderResponse {
  id: string;
  status: string;
  totalAmount: number;
  shippingAddress: string;
  phone: string;
  items: Array<{
    productId: string;
    productName: string;
    unitPrice: number;
    quantity: number;
  }>;
}

test.describe('Cart & Checkout E2E Flow (TES-6 / US-06)', () => {
  test('Customer προσθέτει προϊόν στο καλάθι, ολοκληρώνει παραγγελία και μειώνεται το stock', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const username = `e2e_buyer_${uniqueSuffix}`;
    const email = `e2e_buyer_${uniqueSuffix}@techstore.gr`;
    const password = 'Password123!';

    // 1. Εγγραφή, αυτόματη σύνδεση & φόρτωση καταλόγου (/) χωρίς δεύτερο goto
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

    // 2. Επιλογή διαθέσιμου προϊόντος (προτίμηση σε μη-E2E για αποφυγή σύγκρουσης με άλλους workers)
    const catalogData = (await catalogRes.json()) as PaginatedProductsResponse;
    const targetProduct =
      catalogData.items.find(
        (p) => !p.name.startsWith('E2E ') && p.stock >= 2,
      ) ??
      catalogData.items.find(
        (p) => !p.name.startsWith('E2E ') && p.stock >= 1,
      ) ??
      catalogData.items.find((p) => p.stock >= 2) ??
      catalogData.items.find((p) => p.stock >= 1);

    expect(
      targetProduct,
      'Δεν βρέθηκε διαθέσιμο προϊόν με stock >= 1 στον κατάλογο.',
    ).toBeTruthy();

    const product = targetProduct!;
    const initialStock = product.stock;
    const desiredQty = initialStock >= 2 ? 2 : 1;

    // 3. Προσθήκη προϊόντος από την κάρτα του / και έλεγχος live badge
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

    const cartBadge = page.getByTestId('cart-badge');
    await expect(cartBadge).toHaveText('1');

    // 4. Μετάβαση στο /cart, έλεγχος είδους & αύξηση ποσότητας (αν stock >= 2)
    await page.locator('header a[href="/cart"]').click();
    await expect(page).toHaveURL('/cart');
    await expect(
      page.getByRole('heading', { name: 'Καλάθι Αγορών' }),
    ).toBeVisible();

    const cartItem = page.getByTestId(`cart-item-${product.id}`);
    await expect(cartItem).toBeVisible();
    await expect(cartItem.getByTestId('cart-item-qty')).toHaveText('1');

    if (desiredQty === 2) {
      await cartItem
        .getByRole('button', { name: `Αύξηση ποσότητας για ${product.name}` })
        .click();
      await expect(cartItem.getByTestId('cart-item-qty')).toHaveText('2');
      await expect(cartBadge).toHaveText('2');
    }

    await expect(page.getByTestId('cart-total-price')).toBeVisible();

    // 5. Μετάβαση στο /checkout & συμπλήρωση φόρμας αποστολής
    await page
      .getByRole('button', { name: 'Συνέχεια στην Παραγγελία' })
      .click();
    await expect(page).toHaveURL('/checkout');
    await expect(
      page.getByRole('heading', { name: 'Ολοκλήρωση Παραγγελίας' }),
    ).toBeVisible();

    await page.locator('#checkout-street').fill('Εγνατίας 120');
    await page.locator('#checkout-city').fill('Θεσσαλονίκη');
    await page.locator('#checkout-postal-code').fill('54622');
    await page.locator('#checkout-phone').fill('6912345678');

    // 6. Υποβολή POST /api/orders & έλεγχος 201 Created
    const [orderRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/orders') &&
          res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Ολοκλήρωση Παραγγελίας' }).click(),
    ]);

    expect(
      orderRes.status(),
      `Create Order API failed: ${await orderRes.text()}`,
    ).toBe(201);

    const createdOrder = (await orderRes.json()) as CreatedOrderResponse;
    expect(createdOrder.id).toBeTruthy();
    expect(createdOrder.status).toBe('Pending');
    expect(createdOrder.shippingAddress).toBe(
      'Εγνατίας 120, Θεσσαλονίκη, 54622',
    );
    expect(createdOrder.phone).toBe('6912345678');
    expect(createdOrder.totalAmount).toBeCloseTo(
      product.price * desiredQty,
      2,
    );

    // 7. Επιβεβαίωση οθόνης επιτυχίας & αδειάσματος καλαθιού
    await expect(
      page.getByRole('heading', {
        name: 'Η παραγγελία σας καταχωρήθηκε επιτυχώς!',
      }),
    ).toBeVisible();
    await expect(page.getByTestId('confirmed-order-id')).toHaveText(
      createdOrder.id,
    );
    await expect(
      page.getByText('Εγνατίας 120, Θεσσαλονίκη, 54622'),
    ).toBeVisible();
    await expect(page.getByText('6912345678')).toBeVisible();
    await expect(cartBadge).toHaveText('0');

    // 8. Επιβεβαίωση μείωσης διαθέσιμου αποθέματος στο /products/:id & στο API
    const [detailsRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/products/${product.id}`) &&
          res.request().method() === 'GET',
      ),
      page.goto(`/products/${product.id}`),
    ]);
    expect(detailsRes.status()).toBe(200);

    const updatedProduct = (await detailsRes.json()) as CatalogProduct;
    const expectedStock = initialStock - desiredQty;
    expect(updatedProduct.stock).toBe(expectedStock);

    if (expectedStock > 0) {
      await expect(
        page.getByText(`Διαθέσιμα: ${expectedStock} τεμ.`),
      ).toBeVisible();
    } else {
      await expect(page.getByText('Εξαντλήθηκε').first()).toBeVisible();
    }

    // Το άδειο καλάθι διατηρείται και μετά τη μετάβαση σε νέα σελίδα
    await expect(cartBadge).toHaveText('0');
  });

  test('Guest διατηρεί το καλάθι στο reload και μετά το /login επιστρέφει στο /checkout', async ({
    page,
  }) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const username = `e2e_guest_${uniqueSuffix}`;
    const email = `e2e_guest_${uniqueSuffix}@techstore.gr`;
    const password = 'Password123!';

    // 1. Δημιουργία Customer λογαριασμού & ανάγνωση καταλόγου χωρίς δεύτερο goto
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

    expect(registerRes.status()).toBe(201);
    expect(catalogRes.status()).toBe(200);
    await expect(page).toHaveURL('/');

    const catalogData = (await catalogRes.json()) as PaginatedProductsResponse;
    const product =
      catalogData.items.find(
        (p) => !p.name.startsWith('E2E ') && p.stock >= 1,
      ) ?? catalogData.items.find((p) => p.stock >= 1);
    expect(product).toBeTruthy();

    // Άμεση αποσύνδεση για δοκιμή ως Guest πάνω στον ήδη φορτωμένο κατάλογο
    await page
      .locator('header')
      .getByRole('button', { name: 'Αποσύνδεση' })
      .click();
    await expect(
      page.locator('header').getByRole('link', { name: 'Σύνδεση' }),
    ).toBeVisible();

    // 2. Προσθήκη προϊόντος ως ανώνυμος επισκέπτης
    const productCard = page
      .locator('article')
      .filter({
        has: page.getByRole('heading', { name: product!.name, exact: true }),
      })
      .first();
    await expect(productCard).toBeVisible();
    await productCard
      .getByRole('button', { name: 'Προσθήκη στο καλάθι' })
      .click();

    const cartBadge = page.getByTestId('cart-badge');
    await expect(cartBadge).toHaveText('1');

    // 3. Reload (F5) — το καλάθι διατηρείται στο localStorage
    await page.reload();
    await expect(cartBadge).toHaveText('1');

    // 4. Μετάβαση στο /cart & κλικ «Συνέχεια στην Παραγγελία» -> redirect στο /login
    await page.locator('header a[href="/cart"]').click();
    await expect(page).toHaveURL('/cart');
    await page
      .getByRole('button', { name: 'Συνέχεια στην Παραγγελία' })
      .click();

    await expect(page).toHaveURL('/login');
    await expect(
      page.getByText(
        'Συνδεθείτε για να ολοκληρώσετε την παραγγελία σας. Το καλάθι σας παραμένει αποθηκευμένο.',
      ),
    ).toBeVisible();

    // 5. Σύνδεση -> αυτόματη επιστροφή στο /checkout με το προϊόν ανέπαφο
    await page.locator('#login-username').fill(username);
    await page.locator('#login-password').fill(password);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL('/checkout');
    await expect(
      page.getByRole('heading', { name: 'Ολοκλήρωση Παραγγελίας' }),
    ).toBeVisible();
    await expect(page.getByText(product!.name).first()).toBeVisible();
    await expect(cartBadge).toHaveText('1');
  });
});