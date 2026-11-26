import type { ErrorKey } from '@dinevo/backend-client';
import { toErrorKey } from '@dinevo/backend-client';
import { useMessages, type Messages } from '@dinevo/ui';

const messages: Messages<ErrorKey> = {
  en: {
    network: 'Cannot reach the server. Check your internet connection and try again.',
    invalidCredentials: 'Email or password is incorrect.',
    emailTaken: 'An account with this email already exists. Try signing in.',
    weakPassword: 'Please choose a stronger password.',
    emailNotConfirmed: 'Please confirm your email first, using the link we sent you.',
    rateLimited: 'Too many attempts. Please wait a minute and try again.',
    sessionExpired: 'Your session has expired. Please sign in again.',
    slugTaken: 'This web address is already taken. Try another one.',
    duplicateName: 'An item with this name already exists here.',
    duplicateSku: 'Another product already uses this SKU.',
    duplicateBarcode: 'Another product already uses this barcode.',
    categoryHasProducts: 'This category still has products. Move or remove them first.',
    oneDefaultVariant: 'Only one size can be the default.',
    restaurantLimit: 'You have reached the limit of 10 restaurants per account.',
    permissionDenied: 'You do not have permission to do this.',
    notFound: 'This item no longer exists. It may have been removed.',
    invalidInput: 'Some values are not valid. Please check the form.',
    unknown: 'Something went wrong. Please try again.',
  },
  ur: {
    network: 'سرور تک رسائی نہیں ہو رہی۔ انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔',
    invalidCredentials: 'ای میل یا پاس ورڈ درست نہیں۔',
    emailTaken: 'اس ای میل سے اکاؤنٹ پہلے سے موجود ہے۔ سائن اِن کریں۔',
    weakPassword: 'براہ کرم مضبوط پاس ورڈ منتخب کریں۔',
    emailNotConfirmed: 'پہلے بھیجے گئے لنک سے اپنی ای میل کی تصدیق کریں۔',
    rateLimited: 'بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کوشش کریں۔',
    sessionExpired: 'سیشن ختم ہو گیا۔ دوبارہ سائن اِن کریں۔',
    slugTaken: 'یہ ویب ایڈریس پہلے سے استعمال میں ہے۔ کوئی اور آزمائیں۔',
    duplicateName: 'اس نام کی چیز یہاں پہلے سے موجود ہے۔',
    duplicateSku: 'یہ SKU کسی اور پروڈکٹ میں استعمال ہو رہا ہے۔',
    duplicateBarcode: 'یہ بارکوڈ کسی اور پروڈکٹ میں استعمال ہو رہا ہے۔',
    categoryHasProducts: 'اس کیٹیگری میں ابھی پروڈکٹس ہیں۔ پہلے انہیں منتقل یا حذف کریں۔',
    oneDefaultVariant: 'صرف ایک سائز ڈیفالٹ ہو سکتا ہے۔',
    restaurantLimit: 'ایک اکاؤنٹ میں زیادہ سے زیادہ 10 ریسٹورنٹ بن سکتے ہیں۔',
    permissionDenied: 'آپ کو یہ کام کرنے کی اجازت نہیں۔',
    notFound: 'یہ چیز اب موجود نہیں، شاید حذف ہو چکی ہے۔',
    invalidInput: 'کچھ معلومات درست نہیں۔ فارم چیک کریں۔',
    unknown: 'کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔',
  },
};

/** Returns a function that turns any backend error into a translated, user-safe sentence. */
export function useErrorText(): (error: unknown) => string {
  const t = useMessages(messages);
  return (error) => t[toErrorKey(error)];
}
