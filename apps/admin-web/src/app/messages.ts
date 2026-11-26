import type { Messages } from '@dinevo/ui';

type Key =
  | 'overview'
  | 'menu'
  | 'signOut'
  | 'restaurant'
  | 'addRestaurant'
  | 'suspended'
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
    menu: 'Menu',
    signOut: 'Sign out',
    restaurant: 'Restaurant',
    addRestaurant: '+ Add another restaurant',
    suspended:
      'This restaurant is suspended, so everything is read-only. Please contact Dinevo support.',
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
    menu: 'مینو',
    signOut: 'سائن آؤٹ',
    restaurant: 'ریسٹورنٹ',
    addRestaurant: '+ ایک اور ریسٹورنٹ شامل کریں',
    suspended:
      'یہ ریسٹورنٹ معطل ہے، اس لیے سب کچھ صرف دیکھنے کے لیے ہے۔ Dinevo سپورٹ سے رابطہ کریں۔',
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
