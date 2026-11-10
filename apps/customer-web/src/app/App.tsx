import { motion } from 'motion/react';
import { Languages, Smartphone, SunMoon, Wifi, WifiOff } from 'lucide-react';
import {
  ActionPalette,
  GlassCard,
  LocaleControl,
  MotionControl,
  PreferencesProvider,
  ThemeControl,
  cn,
  useMessages,
  useOnlineStatus,
  type Messages,
} from '@dinevo/ui';

type Key =
  | 'skip'
  | 'tagline'
  | 'intro'
  | 'online'
  | 'offline'
  | 'bilingual'
  | 'bilingualText'
  | 'themes'
  | 'themesText'
  | 'responsive'
  | 'responsiveText'
  | 'buttons'
  | 'motion'
  | 'footer';

const messages: Messages<Key> = {
  en: {
    skip: 'Skip to content',
    tagline: 'Great food, ordered your way.',
    intro:
      'This is the Dinevo customer web foundation. Restaurant discovery, menus, cart and order tracking are built on top of it in the coming phases.',
    online: 'You are online',
    offline: 'You are offline',
    bilingual: 'English and Urdu',
    bilingualText: 'Switch language at the top. Urdu turns the whole page right-to-left.',
    themes: 'Light and dark',
    themesText: 'Follows your device by default, or pick one yourself.',
    responsive: 'Phone, tablet, desktop',
    responsiveText: 'One layout that adapts to every screen size.',
    buttons: 'Colour-coded actions',
    motion: 'Animations',
    footer: 'Dinevo customer web · foundation build',
  },
  ur: {
    skip: 'مواد پر جائیں',
    tagline: 'بہترین کھانا، آپ کی مرضی کے مطابق۔',
    intro:
      'یہ Dinevo کسٹمر ویب کی بنیاد ہے۔ ریسٹورنٹ کی تلاش، مینو، کارٹ اور آرڈر ٹریکنگ اگلے مراحل میں اسی پر بنیں گے۔',
    online: 'آپ آن لائن ہیں',
    offline: 'آپ آف لائن ہیں',
    bilingual: 'انگریزی اور اردو',
    bilingualText: 'اوپر سے زبان بدلیں۔ اردو میں پورا صفحہ دائیں سے بائیں ہو جاتا ہے۔',
    themes: 'روشن اور تاریک',
    themesText: 'ڈیفالٹ میں ڈیوائس کے مطابق، یا خود منتخب کریں۔',
    responsive: 'فون، ٹیبلٹ، ڈیسک ٹاپ',
    responsiveText: 'ایک ہی لے آؤٹ جو ہر اسکرین کے مطابق ڈھل جاتا ہے۔',
    buttons: 'رنگوں والے ایکشن بٹن',
    motion: 'اینیمیشن',
    footer: 'Dinevo کسٹمر ویب · بنیادی بلڈ',
  },
};

function HomePage() {
  const t = useMessages(messages);
  const online = useOnlineStatus();
  const features = [
    { title: t.bilingual, text: t.bilingualText, icon: Languages, tint: 'text-brand-pink' },
    { title: t.themes, text: t.themesText, icon: SunMoon, tint: 'text-accent-orange' },
    { title: t.responsive, text: t.responsiveText, icon: Smartphone, tint: 'text-brand-blue' },
  ];

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 md:px-8">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:rounded-md focus:bg-brand-violet focus:px-4 focus:py-2 focus:text-white"
      >
        {t.skip}
      </a>
      <header className="flex flex-wrap items-center gap-3 py-4">
        <img src="/favicon.svg" alt="" className="size-10 rounded-md" />
        <span className="dv-gradient-text me-auto text-2xl font-extrabold tracking-tight">
          Dinevo
        </span>
        <LocaleControl />
        <ThemeControl compact />
      </header>

      <main id="main" className="flex-1 pb-12">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="py-10 md:py-16"
        >
          <span
            role="status"
            className={cn(
              'inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm font-medium',
              online ? 'text-accent-green' : 'text-accent-red',
            )}
          >
            {online ? (
              <Wifi className="size-4" aria-hidden />
            ) : (
              <WifiOff className="size-4" aria-hidden />
            )}
            {online ? t.online : t.offline}
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold tracking-tight md:text-6xl">
            <span className="dv-gradient-text">{t.tagline}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-muted">{t.intro}</p>
        </motion.section>

        <div className="grid gap-4 md:grid-cols-3">
          {features.map(({ title, text, icon: Icon, tint }, index) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + index * 0.07, duration: 0.3 }}
            >
              <GlassCard className="h-full transition-transform duration-200 hover:-translate-y-1">
                <Icon className={`size-7 ${tint}`} aria-hidden />
                <h2 className="mt-4 text-lg font-bold">{title}</h2>
                <p className="mt-1 text-ink-muted">{text}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>

        <GlassCard className="mt-4">
          <h2 className="mb-4 text-lg font-bold">{t.buttons}</h2>
          <ActionPalette />
        </GlassCard>

        <GlassCard className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold">{t.motion}</h2>
          <MotionControl />
        </GlassCard>
      </main>

      <footer className="border-t border-line py-6 text-sm text-ink-muted">{t.footer}</footer>
    </div>
  );
}

export function App() {
  return (
    <PreferencesProvider>
      <HomePage />
    </PreferencesProvider>
  );
}
