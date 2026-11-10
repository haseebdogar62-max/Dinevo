import { expect, test } from '@playwright/test';
import { api } from '../../support/api';
import { ENV, NEW_PASSWORD, PASSWORD } from '../../support/env';
import { loadFixtures } from '../../support/seed';
import { issueToken } from '../../support/totp';
import { apiToken, confirmIfAsked, signIn } from '../../support/ui';

const fx = loadFixtures();
const admin = ENV.apps.admin;

test.describe('restaurant admin: real work against the real API', () => {
  test('owner adds, edits and deletes a branch', async ({ page }) => {
    await signIn(page, 'admin', fx.owner);
    await page.goto(`${admin}/branches`);
    await page.getByRole('button', { name: 'Add branch' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'Add a branch' });
    await dlg.getByLabel(/^Branch name/).fill('Model Town');
    await dlg.getByLabel(/^Branch code/).fill('mt1');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await confirmIfAsked(page, fx.owner);
    const row = page.getByRole('row', { name: /Model Town/ });
    await expect(row).toBeVisible();
    await expect(row).toContainText('MT1');

    await row.getByRole('button', { name: 'Edit' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit branch' });
    await edit.getByLabel(/^Phone/).fill('042 1234567');
    await edit.getByRole('button', { name: 'Save' }).click();
    await confirmIfAsked(page, fx.owner);
    await expect(page.getByRole('row', { name: /Model Town/ })).toContainText('042 1234567');

    await page
      .getByRole('row', { name: /Model Town/ })
      .getByRole('button', { name: 'Delete' })
      .click();
    await page
      .getByRole('dialog', { name: 'Delete this branch?' })
      .getByRole('button', { name: 'Delete' })
      .click();
    await confirmIfAsked(page, fx.owner);
    await expect(page.getByRole('row', { name: /Model Town/ })).toHaveCount(0);
  });

  test('owner invites a team member; the invitee accepts, signs in and sees only what the role allows', async ({
    page,
    browser,
  }) => {
    await signIn(page, 'admin', fx.owner);
    await page.goto(`${admin}/staff`);
    await page.getByRole('button', { name: 'Invite staff' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'Invite a team member' });
    const email = `invitee-${fx.runId}-${Date.now().toString(36)}@e2e.cafeos.dev`;
    await dlg.getByLabel(/^Full name/).fill('Invited Cashier');
    await dlg.getByLabel(/^Email/).fill(email);
    await dlg.getByRole('button', { name: 'Send invitation' }).click();
    await confirmIfAsked(page, fx.owner);
    const row = page.getByRole('row', { name: /Invited Cashier/ });
    await expect(row).toBeVisible();
    await expect(row).toContainText('Invited');

    // The invitee opens the emailed link (the token is prepared directly: mail delivery is a later phase).
    const token = await issueToken(email, 'INVITE');
    const ctx = await browser.newContext();
    const invitee = await ctx.newPage();
    await invitee.goto(`${admin}/accept-invite?token=${token}`);
    await expect(invitee.getByRole('heading', { name: /Set your password/ })).toBeVisible();
    await invitee.getByLabel(/^New password/).fill(PASSWORD);
    await invitee.getByLabel(/^Confirm new password/).fill(PASSWORD);
    await invitee.getByRole('button', { name: 'Activate my account' }).click();
    await expect(invitee.getByRole('heading', { name: 'Password saved' })).toBeVisible();
    await signIn(invitee, 'admin', { email, password: PASSWORD, name: 'Invited Cashier' });
    const nav = invitee.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link', { name: 'Branches' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Roles' })).toHaveCount(0); // default Staff role has no roles:read
    await expect(nav.getByRole('link', { name: 'Staff' })).toHaveCount(0);
    await ctx.close();
  });

  test('settings changes show up in the dashboard checklist', async ({ page }) => {
    await signIn(page, 'admin', fx.owner);
    await page.goto(`${admin}/settings`);
    await page.getByLabel(/^Contact phone/).fill('0300 1112233');
    await page.getByLabel(/^Address/).fill('12 Mall Road, Lahore');
    await page.getByRole('button', { name: 'Save' }).click();
    await confirmIfAsked(page, fx.owner);
    await expect(page.getByText('Settings saved')).toBeVisible();
    await page.goto(`${admin}/`);
    // The checklist lists every step. A finished step stays on the list (struck through) and loses its "Go" button.
    // Waiting for the row first matters: while the dashboard is still loading no row exists, which would make
    // "no Go button" true for the wrong reason (this test used to pass or fail depending on page speed).
    for (const label of ['Add a contact phone number', 'Add the restaurant address']) {
      const row = page.getByRole('listitem').filter({ hasText: label });
      await expect(row).toBeVisible();
      await expect(row.getByRole('link', { name: 'Go' })).toHaveCount(0);
    }
  });

  test('owner changes a role and the change is saved', async ({ page }) => {
    await signIn(page, 'admin', fx.owner);
    await page.goto(`${admin}/roles`);
    const staff = page.getByRole('region', { name: 'Staff' }).or(
      page
        .locator('section, div')
        .filter({ has: page.getByRole('heading', { name: 'Staff', exact: true }) })
        .first(),
    );
    const box = page
      .getByRole('heading', { name: 'Staff', exact: true })
      .locator('xpath=ancestor::*[contains(@class,"cos-card")][1]')
      .getByRole('checkbox', { name: 'View the activity log' });
    await expect(box).not.toBeChecked();
    await box.check();
    await page
      .getByRole('heading', { name: 'Staff', exact: true })
      .locator('xpath=ancestor::*[contains(@class,"cos-card")][1]')
      .getByRole('button', { name: 'Save permissions' })
      .click();
    await confirmIfAsked(page, fx.owner);
    await expect(page.getByText('Permissions saved')).toBeVisible();
    await page.reload();
    await expect(box).toBeChecked();
    expect(staff).toBeTruthy();
  });

  test('switching to Urdu mirrors the whole layout', async ({ page }) => {
    await signIn(page, 'admin', fx.manager);
    await page.getByRole('button', { name: /Language/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(page.getByRole('link', { name: 'ڈیش بورڈ' })).toBeVisible();
    await page.getByRole('button', { name: /زبان/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('devices tab lists this device', async ({ page }) => {
    await signIn(page, 'admin', fx.manager);
    await page.goto(`${admin}/account`);
    await page.getByRole('tab', { name: 'Devices' }).click();
    await expect(page.getByText('This device')).toBeVisible();
  });
});

test.describe('password reset and registration', () => {
  test('forgot password then reset: weak passwords are blocked and the new password works', async ({
    page,
  }) => {
    const email = `reset-${fx.runId}@e2e.cafeos.dev`;
    await api('POST', '/auth/register', {
      body: { email, password: PASSWORD, displayName: 'Reset Person' },
    });
    const customer = ENV.apps.customer;
    await page.goto(`${customer}/forgot-password`);
    await page.getByLabel(/^Email address/).fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

    const token = await issueToken(email, 'RESET');
    await page.goto(`${customer}/reset-password?token=${token}`);
    await page.getByLabel(/^New password/).fill('short');
    await expect(page.getByRole('button', { name: 'Save password' })).toBeDisabled();
    await page.getByLabel(/^New password/).fill(NEW_PASSWORD);
    await page.getByLabel(/^Confirm new password/).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page.getByRole('heading', { name: 'Password saved' })).toBeVisible();

    await signIn(
      page,
      'customer',
      { email, password: NEW_PASSWORD, name: 'Reset Person' },
      { expectUrl: `${customer}/` },
    );
    // A reset link works once only.
    await page.goto(`${customer}/reset-password?token=${token}`);
    await page.getByLabel(/^New password/).fill(PASSWORD);
    await page.getByLabel(/^Confirm new password/).fill(PASSWORD);
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page.locator('p[role=alert]')).toContainText(/no longer valid|not valid/i);
  });

  test('a customer registers, signs in and sees the account page', async ({ page }) => {
    const customer = ENV.apps.customer;
    const email = `register-${fx.runId}-${Date.now().toString(36)}@e2e.cafeos.dev`;
    await page.goto(`${customer}/register`);
    await page.getByLabel(/^Your name/).fill('New Diner');
    await page.getByLabel(/^Email address/).fill(email);
    await page.getByLabel(/^Choose a password/).fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'You are all set' })).toBeVisible();
    await signIn(
      page,
      'customer',
      { email, password: PASSWORD, name: 'New Diner' },
      { expectUrl: `${customer}/` },
    );
    await page.goto(`${customer}/account`);
    await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible();
    await expect(page.getByLabel(/^Display name/)).toHaveValue('New Diner');
  });
});

test.describe('super admin', () => {
  test('creates a restaurant, then suspends and reactivates it', async ({ page }) => {
    await signIn(page, 'super', fx.superAdmin);
    await page.goto(`${ENV.apps.super}/tenants`);
    await page.getByRole('button', { name: 'Add restaurant' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'Add a restaurant' });
    const name = `UI Cafe ${Date.now().toString(36)}`;
    await dlg.getByLabel(/^Restaurant name/).fill(name);
    await dlg.getByLabel(/^Owner full name/).fill('UI Owner');
    await dlg.getByLabel(/^Owner email/).fill(`ui-owner-${Date.now().toString(36)}@e2e.cafeos.dev`);
    await dlg.getByRole('button', { name: 'Create and invite owner' }).click();
    await confirmIfAsked(page, fx.superAdmin);
    await expect(page.getByRole('row', { name: new RegExp(name) })).toBeVisible();

    await page
      .getByRole('row', { name: new RegExp(name) })
      .getByRole('link', { name: /Open/ })
      .click();
    await page.getByRole('button', { name: 'Suspend restaurant' }).click();
    const modal = page.getByRole('dialog', { name: 'Suspend this restaurant?' });
    await expect(modal.getByRole('button', { name: 'Suspend restaurant' })).toBeDisabled(); // a reason is required
    await modal.getByLabel(/^Reason/).fill('E2E test suspension');
    await modal.getByRole('button', { name: 'Suspend restaurant' }).click();
    await confirmIfAsked(page, fx.superAdmin);
    await expect(page.getByText('This restaurant is running normally.')).toHaveCount(0);
    await expect(page.getByText('E2E test suspension')).toBeVisible();

    await page.getByRole('button', { name: 'Reactivate restaurant' }).click();
    await page
      .getByRole('dialog', { name: 'Reactivate this restaurant?' })
      .getByRole('button', { name: 'Reactivate restaurant' })
      .click();
    await confirmIfAsked(page, fx.superAdmin);
    await expect(page.getByText('This restaurant is running normally.')).toBeVisible();
  });

  test('platform activity shows real events', async ({ page }) => {
    await signIn(page, 'super', fx.superAdmin);
    await page.goto(`${ENV.apps.super}/audit`);
    await expect(page.getByRole('table', { name: 'Activity log' })).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toBeVisible();
  });
});

test('API token helper works (sanity for fixtures)', async () => {
  expect((await apiToken(fx.owner)).length).toBeGreaterThan(20);
});
