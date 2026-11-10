import type { Messages } from '@dinevo/ui';

type Key =
  | 'overview'
  | 'designSystem'
  | 'settings'
  | 'collapse'
  | 'expand'
  | 'online'
  | 'offline'
  | 'mainNav'
  | 'notFound'
  | 'backHome';

export const shellMessages: Messages<Key> = {
  en: {
    overview: 'Overview',
    designSystem: 'Design system',
    settings: 'Settings',
    collapse: 'Collapse sidebar',
    expand: 'Expand sidebar',
    online: 'Online',
    offline: 'Offline',
    mainNav: 'Main navigation',
    notFound: 'This page does not exist.',
    backHome: 'Back to overview',
  },
  ur: {
    overview: 'جائزہ',
    designSystem: 'ڈیزائن سسٹم',
    settings: 'ترتیبات',
    collapse: 'سائیڈبار چھوٹا کریں',
    expand: 'سائیڈبار بڑا کریں',
    online: 'آن لائن',
    offline: 'آف لائن',
    mainNav: 'مرکزی نیویگیشن',
    notFound: 'یہ صفحہ موجود نہیں۔',
    backHome: 'جائزہ پر واپس',
  },
};
