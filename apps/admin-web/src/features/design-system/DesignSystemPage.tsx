import { tokens } from '@dinevo/design-tokens';
import { ActionPalette, GlassCard, useMessages, type Messages } from '@dinevo/ui';

type Key = 'title' | 'subtitle' | 'actions' | 'brand' | 'accent' | 'background' | 'type' | 'sample';

const messages: Messages<Key> = {
  en: {
    title: 'Design system',
    subtitle: 'One token file feeds the web apps, the desktop app and the Android app.',
    actions: 'Action buttons',
    brand: 'Brand colours',
    accent: 'Accent colours',
    background: 'Backgrounds',
    type: 'Typography',
    sample: 'Fresh food, fast service, happy customers.',
  },
  ur: {
    title: 'ڈیزائن سسٹم',
    subtitle: 'ایک ہی ٹوکن فائل ویب، ڈیسک ٹاپ اور اینڈرائیڈ ایپ کو رنگ اور سائز دیتی ہے۔',
    actions: 'ایکشن بٹن',
    brand: 'برانڈ رنگ',
    accent: 'ایکسنٹ رنگ',
    background: 'پس منظر',
    type: 'ٹائپوگرافی',
    sample: 'تازہ کھانا، تیز سروس، خوش گاہک۔',
  },
};

function Swatches({ colours }: { colours: Record<string, string> }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {Object.entries(colours).map(([name, hex]) => (
        <li key={name} className="overflow-hidden rounded-md border border-line">
          <div className="h-16" style={{ backgroundColor: hex }} />
          <div className="bg-surface-raised px-3 py-2">
            <p className="text-sm font-semibold capitalize">{name}</p>
            <p className="font-mono text-xs text-ink-muted" dir="ltr">
              {hex}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DesignSystemPage() {
  const t = useMessages(messages);
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
          <span className="dv-gradient-text">{t.title}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">{t.subtitle}</p>
      </div>

      <GlassCard>
        <h2 className="mb-4 text-lg font-bold">{t.actions}</h2>
        <ActionPalette />
      </GlassCard>

      <GlassCard>
        <h2 className="mb-4 text-lg font-bold">{t.brand}</h2>
        <Swatches colours={tokens.color.brand} />
      </GlassCard>

      <GlassCard>
        <h2 className="mb-4 text-lg font-bold">{t.accent}</h2>
        <Swatches colours={tokens.color.accent} />
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-4 text-lg font-bold">{t.background}</h2>
          <Swatches colours={tokens.color.background} />
        </GlassCard>
        <GlassCard>
          <h2 className="mb-4 text-lg font-bold">{t.type}</h2>
          <p className="text-2xl font-extrabold">{t.sample}</p>
          <p className="mt-2 text-ink-muted">{t.sample}</p>
        </GlassCard>
      </div>
    </div>
  );
}
