import { expect, test } from '@playwright/test';
import { api } from '../support/api';
import { loadFixtures } from '../support/seed';

test('real accounts exist for every role (created through real flows)', async () => {
  const fx = loadFixtures();
  for (const a of [fx.superAdmin, fx.owner, fx.otherOwner]) expect(a.secret).toBeTruthy();
  const login = await api<{ status: string }>('POST', '/auth/login', {
    body: { email: fx.manager.email, password: fx.manager.password },
  });
  expect(login.body.status).toBe('AUTHENTICATED');
  const cust = await api<{ status: string }>('POST', '/auth/login', {
    body: { email: fx.customer.email, password: fx.customer.password },
  });
  expect(cust.body.status).toBe('AUTHENTICATED');
});
