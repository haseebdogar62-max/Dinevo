import {
  GlassCard,
  LocaleControl,
  MotionControl,
  ThemeControl,
  useMessages,
  type Messages,
} from '@dinevo/ui';

type Key =
  | 'title'
  | 'subtitle'
  | 'theme'
  | 'themeHelp'
  | 'language'
  | 'languageHelp'
  | 'motion'
  | 'motionHelp';

const messages: Messages<Key> = {
  en: {
    title: 'Settings',
    subtitle: 'Saved on this device and applied immediately.',
    theme: 'Theme',
    themeHelp: 'Light, dark, or follow the device.',
    language: 'Language',
    languageHelp: 'Urdu switches the whole layout to right-to-left.',
    motion: 'Animations',
    motionHelp: 'Choose Reduced to switch off movement, for comfort or a slower POS machine.',
  },
  ur: {
    title: 'ترتیبات',
    subtitle: 'اسی ڈیوائس پر محفوظ ہوتی ہیں اور فوراً لاگو ہوتی ہیں۔',
    theme: 'تھیم',
    themeHelp: 'روشن، تاریک، یا ڈیوائس کے مطابق۔',
    language: 'زبان',
    languageHelp: 'اردو منتخب کرنے پر پورا لے آؤٹ دائیں سے بائیں ہو جاتا ہے۔',
    motion: 'اینیمیشن',
    motionHelp: 'حرکت بند کرنے کے لیے "کم" منتخب کریں — آرام یا سست POS مشین کے لیے۔',
  },
};

export function SettingsPage() {
  const t = useMessages(messages);
  const rows = [
    { title: t.theme, help: t.themeHelp, control: <ThemeControl /> },
    { title: t.language, help: t.languageHelp, control: <LocaleControl /> },
    { title: t.motion, help: t.motionHelp, control: <MotionControl /> },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
        <span className="dv-gradient-text">{t.title}</span>
      </h1>
      <p className="mt-2 text-ink-muted">{t.subtitle}</p>
      <GlassCard className="mt-6 divide-y divide-line p-0">
        {rows.map((row) => (
          <section
            key={row.title}
            className="flex flex-wrap items-center justify-between gap-4 p-5"
          >
            <div className="min-w-0">
              <h2 className="font-bold">{row.title}</h2>
              <p className="text-sm text-ink-muted">{row.help}</p>
            </div>
            {row.control}
          </section>
        ))}
      </GlassCard>
    </div>
  );
}
