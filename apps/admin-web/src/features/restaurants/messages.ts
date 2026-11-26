import type { Messages } from '@dinevo/ui';

type Key =
  | 'onboardingTitle'
  | 'onboardingSubtitle'
  | 'name'
  | 'namePlaceholder'
  | 'slug'
  | 'slugHint'
  | 'phone'
  | 'city'
  | 'optional'
  | 'create'
  | 'created'
  | 'signOut'
  | 'switchRestaurant'
  | 'addRestaurant'
  | 'loadFailed'
  | 'retry'
  | 'suspended'
  | 'role.owner'
  | 'role.manager'
  | 'role.cashier'
  | 'role.waiter'
  | 'role.kitchen'
  | 'role.rider';

export const restaurantMessages: Messages<Key> = {
  en: {
    onboardingTitle: 'Set up your restaurant',
    onboardingSubtitle: 'You can add more restaurants and branches later.',
    name: 'Restaurant name',
    namePlaceholder: 'e.g. Lahori Dera Cafe',
    slug: 'Web address',
    slugHint: 'Customers will find you at /{slug}. Lowercase letters, numbers and dashes.',
    phone: 'Phone',
    city: 'City',
    optional: '(optional)',
    create: 'Create restaurant',
    created: 'Restaurant created. A main branch was added for you.',
    signOut: 'Sign out',
    switchRestaurant: 'Restaurant',
    addRestaurant: 'Add another restaurant',
    loadFailed: 'Could not load your restaurants.',
    retry: 'Try again',
    suspended: 'This restaurant is suspended. Everything is read-only. Contact Dinevo support.',
    'role.owner': 'Owner',
    'role.manager': 'Manager',
    'role.cashier': 'Cashier',
    'role.waiter': 'Waiter',
    'role.kitchen': 'Kitchen',
    'role.rider': 'Rider',
  },
  ur: {
    onboardingTitle: 'اپنا ریسٹورنٹ ترتیب دیں',
    onboardingSubtitle: 'مزید ریسٹورنٹ اور برانچیں بعد میں شامل کر سکتے ہیں۔',
    name: 'ریسٹورنٹ کا نام',
    namePlaceholder: 'مثلاً لاہوری ڈیرہ کیفے',
    slug: 'ویب ایڈریس',
    slugHint: 'گاہک آپ کو /{slug} پر پائیں گے۔ چھوٹے انگریزی حروف، نمبر اور ڈیش۔',
    phone: 'فون',
    city: 'شہر',
    optional: '(اختیاری)',
    create: 'ریسٹورنٹ بنائیں',
    created: 'ریسٹورنٹ بن گیا۔ ایک مین برانچ بھی بنا دی گئی ہے۔',
    signOut: 'سائن آؤٹ',
    switchRestaurant: 'ریسٹورنٹ',
    addRestaurant: 'ایک اور ریسٹورنٹ شامل کریں',
    loadFailed: 'آپ کے ریسٹورنٹ لوڈ نہیں ہو سکے۔',
    retry: 'دوبارہ کوشش کریں',
    suspended: 'یہ ریسٹورنٹ معطل ہے۔ سب کچھ صرف دیکھنے کے لیے ہے۔ Dinevo سپورٹ سے رابطہ کریں۔',
    'role.owner': 'مالک',
    'role.manager': 'مینیجر',
    'role.cashier': 'کیشیئر',
    'role.waiter': 'ویٹر',
    'role.kitchen': 'کچن',
    'role.rider': 'رائیڈر',
  },
};
