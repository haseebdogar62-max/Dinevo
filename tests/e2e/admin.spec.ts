import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Test@12345678';
const shots = process.env.E2E_SCREENSHOTS;
const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(600); // let page transitions finish
  await page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 70 });
}

async function signUpAndCreateRestaurant(page: Page, restaurant: string) {
  await page.goto('/signup');
  await page.getByLabel('Your name').fill('E2E Owner');
  await page.getByLabel('Email').fill(`e2e-${unique()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Set up your restaurant' })).toBeVisible();
  await page.getByLabel('Restaurant name').fill(restaurant);
  await expect(page.getByLabel('Web address')).not.toHaveValue('');
  await page.getByLabel('City (optional)').fill('Burewala');
  await page.getByRole('button', { name: 'Create restaurant' }).click();
  await expect(page.getByRole('heading', { level: 1, name: restaurant })).toBeVisible();
}

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Dinevo@12345');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('owner signs up, builds a menu, and the data is saved', async ({ page }) => {
  const restaurant = `Lahori Dera ${unique()}`;
  await signUpAndCreateRestaurant(page, restaurant);
  await shot(page, '01-overview-new-owner');

  await page.getByRole('link', { name: 'Menu' }).click();
  await expect(page.getByText('Create a category first, then add products to it.')).toBeVisible();

  // Category
  await page.getByRole('button', { name: 'Add category' }).first().click();
  const categoryDialog = page.getByRole('dialog', { name: 'Add category' });
  await categoryDialog.getByLabel('Name (English)').fill('Burgers');
  await categoryDialog.getByLabel('Name (Urdu) (optional)').fill('برگر');
  await categoryDialog.getByRole('button', { name: 'Save' }).click();
  await expect(categoryDialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Burgers/ })).toBeVisible();

  // Product with two sizes and an add-on
  await page.getByRole('tab', { name: 'Products' }).click();
  await page.getByRole('button', { name: 'Add product' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add product' });
  await dialog.getByLabel('Name (English)').fill('Zinger Burger');
  await dialog.getByLabel('Price', { exact: true }).first().fill('650');
  await dialog.getByRole('button', { name: 'Add size' }).click();
  await dialog.getByLabel('Size name').nth(0).fill('Regular');
  await dialog.getByRole('button', { name: 'Add size' }).click();
  await dialog.getByLabel('Size name').nth(1).fill('Large');
  await dialog.getByLabel('Price', { exact: true }).nth(2).fill('820');
  await dialog.getByRole('button', { name: 'Add add-on' }).click();
  await dialog.getByLabel('Add-on name').fill('Extra cheese');
  await dialog.getByLabel('Price', { exact: true }).nth(3).fill('100');
  await shot(page, '02-product-dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('row', { name: /Zinger Burger/ });
  await expect(row).toContainText('650');
  await expect(row.getByRole('cell').nth(3)).toHaveText('2');

  // Availability switch is saved
  await row.getByRole('switch').click();
  await expect(row.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await expect(
    page.getByRole('row', { name: /Zinger Burger/ }).getByRole('switch'),
  ).toHaveAttribute('aria-checked', 'false');
  await shot(page, '03-menu-products');

  // Edit keeps the sizes and changes the name
  await page.getByRole('button', { name: 'Edit: Zinger Burger' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit product' });
  await expect(edit.getByLabel('Size name').nth(1)).toHaveValue('Large');
  await edit.getByLabel('Name (English)').fill('Zinger Deluxe');
  await edit.getByLabel('Name (English)').press('Control+s');
  await expect(edit).toBeHidden();
  await expect(page.getByRole('row', { name: /Zinger Deluxe/ })).toBeVisible();

  // Search
  await page.getByRole('searchbox').fill('deluxe');
  await expect(page.getByRole('row', { name: /Zinger Deluxe/ })).toBeVisible();
  await page.getByRole('searchbox').fill('nothing-like-this');
  await expect(page.getByText('No products match your search.')).toBeVisible();
  await page.getByRole('searchbox').fill('');

  // A category that has products cannot be deleted (database rule)
  await page.getByRole('tab', { name: /Categories/ }).click();
  await page.getByRole('button', { name: 'Delete: Burgers' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(
    page.getByText('This category still has products. Move or remove them first.'),
  ).toBeVisible();

  // Delete the product
  await page.getByRole('tab', { name: 'Products' }).click();
  await page.getByRole('button', { name: 'Delete: Zinger Deluxe' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No products yet')).toBeVisible();

  // Urdu turns the page right-to-left
  await page.getByRole('radio', { name: 'اردو' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('مینو');
});

test("a second restaurant cannot see the first one's menu", async ({ page, browser }) => {
  const first = `Isolation A ${unique()}`;
  await signUpAndCreateRestaurant(page, first);
  await page.getByRole('link', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Add category' }).first().click();
  await page.getByRole('dialog').getByLabel('Name (English)').fill('Secret Recipes');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Secret Recipes/ })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signUpAndCreateRestaurant(other, `Isolation B ${unique()}`);
  await other.getByRole('link', { name: 'Menu' }).click();
  await expect(other.getByText('Create a category first, then add products to it.')).toBeVisible();
  await other.getByRole('tab', { name: /Categories/ }).click();
  await expect(other.getByText('No categories yet')).toBeVisible();
  await expect(other.getByText('Secret Recipes')).toHaveCount(0);
});

test('demo owner sees the seeded menu; demo cashier gets a read-only menu', async ({ page }) => {
  await signIn(page, 'owner@dinevo.local');
  await expect(page.getByRole('heading', { level: 1, name: 'Dinevo Demo Cafe' })).toBeVisible();
  await page.getByRole('link', { name: 'Menu' }).click();
  await expect(page.getByText('Showing 1–9 of 9')).toBeVisible();
  await shot(page, '04-demo-menu');

  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.getByRole('radio', { name: 'اردو' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await shot(page, '05-demo-menu-dark-urdu');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('radio', { name: 'Light' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await signIn(page, 'cashier@dinevo.local');
  // After signing in the app returns to the page you signed out from.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dinevo Demo Cafe' })).toBeVisible();
  await page.getByRole('link', { name: 'Menu' }).click();
  await expect(
    page.getByText('You can view the menu. Only owners and managers can change it.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add product' })).toHaveCount(0);
  await expect(page.getByRole('switch')).toHaveCount(0);
  await shot(page, '06-cashier-read-only');
});
