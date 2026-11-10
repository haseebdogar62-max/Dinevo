import { motion } from 'motion/react';
import { Globe, Languages, MonitorSmartphone, Paintbrush, SunMoon, Tag } from 'lucide-react';
import { actionNames, tokens } from '@dinevo/design-tokens';
import { locales } from '@dinevo/shared-types';
import { GlassCard, useMessages, type Messages } from '@dinevo/ui';
import { AnimatedNumber } from './AnimatedNumber';
import { useDesktopRuntime } from './useDesktopRuntime';

type Key =
  | 'title'
  | 'subtitle'
  | 'brandColours'
  | 'actionColours'
  | 'languages'
  | 'themes'
  | 'runtime'
  | 'browser'
  | 'desktop'
  | 'checking'
  | 'version'
  | 'build'
  | 'development'
  | 'production'
  | 'phaseNote';

const messages: Messages<Key> = {
  en: {
    title: 'Foundation overview',
    subtitle: 'Live facts about this build. Business modules arrive in the next phases.',
    brandColours: 'Brand and accent colours',
    actionColours: 'Action button colours',
    languages: 'Languages',
    themes: 'Themes',
    runtime: 'Running in',
    browser: 'Web browser',
    desktop: 'Windows desktop app',
    checking: 'Checking…',
    version: 'App version',
    build: 'Build type',
    development: 'Development',
    production: 'Production',
    phaseNote:
      'Phase 1 delivers the shared design system, themes, English/Urdu with right-to-left layout, and the web, desktop and Android shells.',
  },
  ur: {
    title: 'بنیاد کا جائزہ',
    subtitle: 'اس بلڈ کی اصل معلومات۔ کاروباری ماڈیول اگلے مراحل میں آئیں گے۔',
    brandColours: 'برانڈ اور ایکسنٹ رنگ',
    actionColours: 'ایکشن بٹن کے رنگ',
    languages: 'زبانیں',
    themes: 'تھیمز',
    runtime: 'چل رہا ہے',
    browser: 'ویب براؤزر',
    desktop: 'ونڈوز ڈیسک ٹاپ ایپ',
    checking: 'جانچ جاری ہے…',
    version: 'ایپ ورژن',
    build: 'بلڈ کی قسم',
    development: 'ڈیولپمنٹ',
    production: 'پروڈکشن',
    phaseNote:
      'پہلے مرحلے میں مشترکہ ڈیزائن سسٹم، تھیمز، انگریزی/اردو (دائیں سے بائیں) اور ویب، ڈیسک ٹاپ اور اینڈرائیڈ شیل شامل ہیں۔',
  },
};

const colourCount =
  Object.keys(tokens.color.brand).length + Object.keys(tokens.color.accent).length;

export function OverviewPage() {
  const t = useMessages(messages);
  const runtime = useDesktopRuntime();

  const stats = [
    { label: t.brandColours, value: colourCount, icon: Paintbrush, tint: 'text-brand-pink' },
    { label: t.actionColours, value: actionNames.length, icon: Tag, tint: 'text-brand-blue' },
    { label: t.languages, value: locales.length, icon: Languages, tint: 'text-accent-teal' },
    { label: t.themes, value: 2, icon: SunMoon, tint: 'text-accent-orange' },
  ];

  const runtimeLabel =
    runtime.kind === 'browser'
      ? t.browser
      : runtime.kind === 'loading'
        ? t.checking
        : runtime.kind === 'desktop'
          ? `${t.desktop} · ${runtime.info.os} ${runtime.info.arch} · Tauri ${runtime.info.tauriVersion}`
          : runtime.message;

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
        <span className="dv-gradient-text">{t.title}</span>
      </h1>
      <p className="mt-2 max-w-2xl text-ink-muted">{t.subtitle}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tint }, index) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06, duration: 0.3 }}
          >
            <GlassCard className="transition-transform duration-200 hover:-translate-y-1">
              <Icon className={`size-6 ${tint}`} aria-hidden />
              <p className="mt-4 text-4xl font-extrabold">
                <AnimatedNumber value={value} />
              </p>
              <p className="mt-1 text-sm text-ink-muted">{label}</p>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <div className="flex items-center gap-3">
            {runtime.kind === 'browser' ? (
              <Globe className="size-6 text-brand-blue" aria-hidden />
            ) : (
              <MonitorSmartphone className="size-6 text-brand-violet" aria-hidden />
            )}
            <h2 className="text-lg font-bold">{t.runtime}</h2>
          </div>
          <p className="mt-3 text-ink" role="status">
            {runtimeLabel}
          </p>
          <p className="mt-4 text-sm text-ink-muted">{t.phaseNote}</p>
        </GlassCard>

        <GlassCard>
          <dl className="space-y-4">
            <div>
              <dt className="text-sm text-ink-muted">{t.version}</dt>
              <dd className="text-xl font-bold tabular-nums">{__APP_VERSION__}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-muted">{t.build}</dt>
              <dd className="text-xl font-bold">
                {import.meta.env.DEV ? t.development : t.production}
              </dd>
            </div>
          </dl>
        </GlassCard>
      </div>
    </div>
  );
}
