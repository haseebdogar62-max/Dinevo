import { Monitor, Moon, Sun } from 'lucide-react';
import { useMessages, type Messages } from './i18n';
import { usePreferences } from './preferences';
import { SegmentedControl } from './SegmentedControl';

type Key =
  | 'theme'
  | 'light'
  | 'dark'
  | 'system'
  | 'language'
  | 'motion'
  | 'motionSystem'
  | 'motionReduced'
  | 'motionFull';

const messages: Messages<Key> = {
  en: {
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    language: 'Language',
    motion: 'Animations',
    motionSystem: 'Follow device',
    motionReduced: 'Reduced',
    motionFull: 'Full',
  },
  ur: {
    theme: 'تھیم',
    light: 'روشن',
    dark: 'تاریک',
    system: 'سسٹم',
    language: 'زبان',
    motion: 'اینیمیشن',
    motionSystem: 'ڈیوائس کے مطابق',
    motionReduced: 'کم',
    motionFull: 'مکمل',
  },
};

export function ThemeControl({ compact = false }: { compact?: boolean }) {
  const t = useMessages(messages);
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  return (
    <SegmentedControl
      label={t.theme}
      value={theme}
      onChange={setTheme}
      compact={compact}
      options={[
        { value: 'light', label: t.light, icon: <Sun className="size-4" aria-hidden /> },
        { value: 'dark', label: t.dark, icon: <Moon className="size-4" aria-hidden /> },
        { value: 'system', label: t.system, icon: <Monitor className="size-4" aria-hidden /> },
      ]}
    />
  );
}

export function LocaleControl() {
  const t = useMessages(messages);
  const locale = usePreferences((state) => state.locale);
  const setLocale = usePreferences((state) => state.setLocale);
  return (
    <SegmentedControl
      label={t.language}
      value={locale}
      onChange={setLocale}
      options={[
        { value: 'en', label: 'English' },
        { value: 'ur', label: 'اردو' },
      ]}
    />
  );
}

export function MotionControl() {
  const t = useMessages(messages);
  const motion = usePreferences((state) => state.motion);
  const setMotion = usePreferences((state) => state.setMotion);
  return (
    <SegmentedControl
      label={t.motion}
      value={motion}
      onChange={setMotion}
      options={[
        { value: 'system', label: t.motionSystem },
        { value: 'reduced', label: t.motionReduced },
        { value: 'full', label: t.motionFull },
      ]}
    />
  );
}
