import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  defaultUiPreferences,
  type Locale,
  type MotionMode,
  type ThemeMode,
  type UiPreferences,
} from '@dinevo/shared-types';
import { parseUiPreferences } from '@dinevo/validation';

export const PREFERENCES_STORAGE_KEY = 'dinevo.ui-preferences';

interface PreferencesState extends UiPreferences {
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  setMotion: (motion: MotionMode) => void;
  toggleSidebar: () => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ...defaultUiPreferences,
      setLocale: (locale) => {
        set({ locale });
      },
      setTheme: (theme) => {
        set({ theme });
      },
      setMotion: (motion) => {
        set({ motion });
      },
      toggleSidebar: () => {
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
      },
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      version: 1,
      partialize: ({ locale, theme, motion, sidebarCollapsed }) => ({
        locale,
        theme,
        motion,
        sidebarCollapsed,
      }),
      // Stored data is untrusted: validate it before it reaches the app.
      merge: (persisted, current) => ({ ...current, ...parseUiPreferences(persisted) }),
    },
  ),
);
