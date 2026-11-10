import { useEffect, useState } from 'react';
import {
  Ban,
  BadgeCheck,
  Check,
  Download,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { actionNames, tokens, type ActionName } from '@dinevo/design-tokens';
import { Button } from './Button';
import { useMessages, type Messages } from './i18n';

const icons: Record<ActionName, LucideIcon> = {
  save: Save,
  add: Plus,
  edit: Pencil,
  delete: Trash2,
  print: Printer,
  search: Search,
  export: Download,
  cancel: Ban,
  approve: BadgeCheck,
};

const messages: Messages<ActionName | 'copied' | 'hint' | 'copyFailed'> = {
  en: {
    save: 'Save',
    add: 'Add',
    edit: 'Edit',
    delete: 'Delete',
    print: 'Print',
    search: 'Search',
    export: 'Export',
    cancel: 'Cancel',
    approve: 'Approve',
    copied: 'Copied',
    hint: 'Click a button to copy its colour code.',
    copyFailed: 'Could not copy. Colour code:',
  },
  ur: {
    save: 'محفوظ کریں',
    add: 'شامل کریں',
    edit: 'ترمیم',
    delete: 'حذف کریں',
    print: 'پرنٹ',
    search: 'تلاش',
    export: 'ایکسپورٹ',
    cancel: 'منسوخ',
    approve: 'منظور کریں',
    copied: 'کاپی ہو گیا',
    hint: 'رنگ کا کوڈ کاپی کرنے کے لیے بٹن دبائیں۔',
    copyFailed: 'کاپی نہیں ہو سکا۔ رنگ کا کوڈ:',
  },
};

type Feedback = { name: ActionName; ok: boolean } | null;

/** The colour-coded action buttons. Clicking one copies its hex code to the clipboard. */
export function ActionPalette() {
  const t = useMessages(messages);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => {
      setFeedback(null);
    }, 1600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [feedback]);

  const copy = async (name: ActionName) => {
    try {
      await navigator.clipboard.writeText(tokens.color.action[name]);
      setFeedback({ name, ok: true });
    } catch {
      setFeedback({ name, ok: false });
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {actionNames.map((name) => {
          const Icon = feedback?.name === name && feedback.ok ? Check : icons[name];
          return (
            <Button key={name} variant={name} onClick={() => void copy(name)}>
              <Icon className="size-4" aria-hidden />
              {feedback?.name === name && feedback.ok ? t.copied : t[name]}
            </Button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-ink-muted" role="status">
        {feedback && !feedback.ok
          ? `${t.copyFailed} ${tokens.color.action[feedback.name]}`
          : t.hint}
      </p>
    </div>
  );
}
