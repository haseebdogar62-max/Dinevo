import { motion } from 'motion/react';
import { CheckCircle2, FolderTree, Globe, MonitorSmartphone, Soup, Star } from 'lucide-react';
import { GlassCard, Skeleton, useMessages, type Messages } from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { useMenuStats } from '../menu/api';
import { useRestaurant } from '../restaurants/RestaurantContext';
import { AnimatedNumber } from './AnimatedNumber';
import { useDesktopRuntime } from './useDesktopRuntime';

type Key =
  | 'title'
  | 'subtitle'
  | 'categories'
  | 'products'
  | 'available'
  | 'featured'
  | 'role'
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
    title: 'Overview',
    subtitle: 'Live numbers from your menu. Sales and orders arrive with the POS phase.',
    categories: 'Categories',
    products: 'Products',
    available: 'Available now',
    featured: 'Featured',
    role: 'Your role',
    runtime: 'Running in',
    browser: 'Web browser',
    desktop: 'Windows desktop app',
    checking: 'Checking…',
    version: 'App version',
    build: 'Build type',
    development: 'Development',
    production: 'Production',
    phaseNote:
      'Phase 2 adds accounts, restaurants, team roles and menu management on a secure database.',
  },
  ur: {
    title: 'جائزہ',
    subtitle: 'آپ کے مینو کے اصل اعداد۔ سیلز اور آرڈرز POS والے مرحلے میں آئیں گے۔',
    categories: 'کیٹیگریز',
    products: 'پروڈکٹس',
    available: 'ابھی دستیاب',
    featured: 'نمایاں',
    role: 'آپ کا کردار',
    runtime: 'چل رہا ہے',
    browser: 'ویب براؤزر',
    desktop: 'ونڈوز ڈیسک ٹاپ ایپ',
    checking: 'جانچ جاری ہے…',
    version: 'ایپ ورژن',
    build: 'بلڈ کی قسم',
    development: 'ڈیولپمنٹ',
    production: 'پروڈکشن',
    phaseNote:
      'دوسرے مرحلے میں اکاؤنٹس، ریسٹورنٹ، ٹیم کے کردار اور مینو مینجمنٹ محفوظ ڈیٹا بیس پر شامل ہوئے۔',
  },
};

export function OverviewPage() {
  const t = useMessages(messages);
  const runtime = useDesktopRuntime();
  const errorText = useErrorText();
  const { membership } = useRestaurant();
  const menu = useMenuStats(membership.restaurant.id);

  const stats = [
    {
      label: t.categories,
      value: menu.data?.categories,
      icon: FolderTree,
      tint: 'text-brand-blue',
    },
    { label: t.products, value: menu.data?.products, icon: Soup, tint: 'text-brand-pink' },
    {
      label: t.available,
      value: menu.data?.available,
      icon: CheckCircle2,
      tint: 'text-accent-green',
    },
    { label: t.featured, value: menu.data?.featured, icon: Star, tint: 'text-accent-orange' },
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
        <span className="dv-brand-text">{membership.restaurant.name}</span>
      </h1>
      <p className="mt-2 max-w-2xl text-ink-muted">
        {t.title} · {t.subtitle}
      </p>
      {menu.isError ? (
        <p role="alert" className="mt-3 text-sm font-medium text-action-delete">
          {errorText(menu.error)}
        </p>
      ) : null}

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
                {value === undefined ? (
                  <Skeleton className="h-10 w-16" />
                ) : (
                  <AnimatedNumber value={value} />
                )}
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
              <dt className="text-sm text-ink-muted">{t.role}</dt>
              <dd className="text-xl font-bold capitalize">{membership.roleKey}</dd>
            </div>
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
