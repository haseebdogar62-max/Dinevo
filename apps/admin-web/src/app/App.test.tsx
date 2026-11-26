import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DinevoClient } from '@dinevo/backend-client';
import { App } from './App';

function fakeClient(signIn = vi.fn()) {
  return {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      signInWithPassword: signIn,
    },
  } as unknown as DinevoClient;
}

describe('admin app', () => {
  it('explains how to connect the backend when it is not configured', () => {
    render(<App client={null} />);
    expect(screen.getByRole('heading', { name: 'Connect the Dinevo backend' })).toBeVisible();
    expect(screen.getByText(/never the service_role key/)).toBeVisible();
  });

  it('sends signed-out users to sign in and validates the form before calling the server', async () => {
    const signIn = vi.fn();
    const user = userEvent.setup();
    render(<App client={fakeClient(signIn)} />);

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findAllByText('This field is required.')).toHaveLength(2);
    expect(signIn).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeVisible();
  });

  it('shows a friendly, translated message for a wrong password', async () => {
    const signIn = vi.fn(() =>
      Promise.resolve({
        data: {},
        error: {
          name: 'AuthApiError',
          code: 'invalid_credentials',
          status: 400,
          message: 'Invalid login credentials',
        },
      }),
    );
    const user = userEvent.setup();
    render(<App client={fakeClient(signIn)} />);

    await user.type(await screen.findByLabelText('Email'), 'owner@dinevo.local');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(signIn).toHaveBeenCalledWith({
      email: 'owner@dinevo.local',
      password: 'wrong-password',
    });
  });
});
