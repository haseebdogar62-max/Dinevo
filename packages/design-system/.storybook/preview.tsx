import type { Decorator, Preview } from '@storybook/react-vite';
import '../src/fonts';
import '@cafeos/design-tokens/tokens.css';
import '../src/styles/styles.css';
import '../src/stories/stories.css';
import { ThemeProvider, ToastProvider, type Locale, type ThemeChoice } from '../src';

const withCafeOS: Decorator = (Story, context) => {
  const theme = (context.globals.theme as ThemeChoice) ?? 'light';
  const locale = (context.globals.locale as Locale) ?? 'en';
  return (
    <ThemeProvider key={`${theme}-${locale}`} initialTheme={theme} initialLocale={locale}>
      <ToastProvider>
        <div className="story-canvas">
          <Story />
        </div>
      </ToastProvider>
    </ThemeProvider>
  );
};

const preview: Preview = {
  decorators: [withCafeOS],
  globalTypes: {
    theme: {
      description: 'Theme',
      toolbar: { title: 'Theme', icon: 'paintbrush', items: ['light', 'dark'], dynamicTitle: true },
    },
    locale: {
      description: 'Language and direction',
      toolbar: { title: 'Language', icon: 'globe', items: ['en', 'ur'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light', locale: 'en' },
  parameters: {
    layout: 'fullscreen',
    controls: { expanded: true },
    a11y: { test: 'error' },
  },
};

export default preview;
