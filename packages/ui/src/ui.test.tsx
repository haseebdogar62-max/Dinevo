import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Button,
  LocaleControl,
  PREFERENCES_STORAGE_KEY,
  PreferencesProvider,
  ThemeControl,
  usePreferences,
} from './index';

describe('Button', () => {
  it('uses the colour class of its action and is a real button', () => {
    render(<Button variant="delete">Delete</Button>);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button.className).toContain('bg-action-delete');
  });
});

describe('preferences', () => {
  it('switching to Urdu makes the document right-to-left and is saved', async () => {
    const user = userEvent.setup();
    render(
      <PreferencesProvider>
        <LocaleControl />
      </PreferencesProvider>,
    );
    expect(document.documentElement.dir).toBe('ltr');
    await user.click(screen.getByRole('radio', { name: 'اردو' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ur');
    expect(localStorage.getItem(PREFERENCES_STORAGE_KEY)).toContain('"locale":"ur"');
    act(() => {
      usePreferences.getState().setLocale('en');
    });
  });

  it('choosing dark theme sets data-theme on the document', async () => {
    const user = userEvent.setup();
    render(
      <PreferencesProvider>
        <ThemeControl />
      </PreferencesProvider>,
    );
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => {
      usePreferences.getState().setTheme('system');
    });
  });
});
