import { PlugZap } from 'lucide-react';
import { GlassCard, LocaleControl, ThemeControl, useMessages, type Messages } from '@dinevo/ui';

type Key = 'title' | 'text' | 'step1' | 'step2' | 'step3' | 'docs';

const messages: Messages<Key> = {
  en: {
    title: 'Connect the Dinevo backend',
    text: 'The admin app needs a Supabase database (free cloud plan, self-hosted, or local). It is not connected yet.',
    step1: 'Copy apps/admin-web/.env.example to apps/admin-web/.env',
    step2:
      'Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (the anon / public key, never the service_role key).',
    step3: 'Restart "pnpm dev:admin".',
    docs: 'Full steps: docs/deployment/setup.md',
  },
  ur: {
    title: 'Dinevo بیک اینڈ جوڑیں',
    text: 'ایڈمن ایپ کو Supabase ڈیٹا بیس چاہیے (مفت کلاؤڈ پلان، اپنا سرور، یا لوکل)۔ ابھی جڑا ہوا نہیں۔',
    step1: 'apps/admin-web/.env.example کو apps/admin-web/.env کے نام سے کاپی کریں',
    step2:
      'VITE_SUPABASE_URL اور VITE_SUPABASE_ANON_KEY لکھیں (anon / public key، کبھی service_role key نہیں)۔',
    step3: '"pnpm dev:admin" دوبارہ چلائیں۔',
    docs: 'مکمل طریقہ: docs/deployment/setup.md',
  },
};

export function BackendSetupPage() {
  const t = useMessages(messages);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end gap-3 px-4 py-3 md:px-8">
        <LocaleControl />
        <ThemeControl compact />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-10">
        <GlassCard className="w-full max-w-xl p-7">
          <PlugZap className="size-9 text-brand-violet dark:text-brand-purple" aria-hidden />
          <h1 className="mt-4 text-2xl font-extrabold">{t.title}</h1>
          <p className="mt-2 text-ink-muted">{t.text}</p>
          <ol className="mt-5 list-decimal space-y-2 ps-5 text-sm">
            <li>{t.step1}</li>
            <li>{t.step2}</li>
            <li>{t.step3}</li>
          </ol>
          <p className="mt-5 text-sm text-ink-muted" dir="ltr">
            {t.docs}
          </p>
        </GlassCard>
      </main>
    </div>
  );
}
