import { useMessages, type Messages } from '@dinevo/ui';

/** Keys used as zod error messages; translated when shown. */
export type ValidationKey =
  | 'required'
  | 'tooShort'
  | 'tooLong'
  | 'invalidEmail'
  | 'passwordTooShort'
  | 'passwordsDontMatch'
  | 'invalidSlug'
  | 'invalidPhone'
  | 'invalidPrice'
  | 'invalidMinutes'
  | 'invalidSku'
  | 'invalidBarcode'
  | 'invalidCategory'
  | 'duplicateVariant'
  | 'duplicateAddon'
  | 'invalidQuantity';

const messages: Messages<ValidationKey> = {
  en: {
    required: 'This field is required.',
    tooShort: 'This is too short.',
    tooLong: 'This is too long.',
    invalidEmail: 'Enter a valid email address.',
    passwordTooShort: 'Use at least 8 characters.',
    passwordsDontMatch: 'Passwords do not match.',
    invalidSlug: 'Use 3–50 lowercase letters, numbers and dashes.',
    invalidPhone: 'Enter a valid phone number, e.g. +92 300 1234567.',
    invalidPrice: 'Enter an amount like 450 or 450.50.',
    invalidMinutes: 'Enter whole minutes from 0 to 600.',
    invalidSku: 'Letters, numbers, dot, dash or underscore (max 40).',
    invalidBarcode: '4–48 letters, numbers or dashes.',
    invalidCategory: 'Choose a category.',
    duplicateVariant: 'Two sizes have the same name.',
    duplicateAddon: 'Two add-ons have the same name.',
    invalidQuantity: 'Choose 1 to 20.',
  },
  ur: {
    required: 'یہ خانہ ضروری ہے۔',
    tooShort: 'یہ بہت چھوٹا ہے۔',
    tooLong: 'یہ بہت لمبا ہے۔',
    invalidEmail: 'درست ای میل لکھیں۔',
    passwordTooShort: 'کم از کم 8 حروف استعمال کریں۔',
    passwordsDontMatch: 'دونوں پاس ورڈ ایک جیسے نہیں۔',
    invalidSlug: '3 سے 50 چھوٹے انگریزی حروف، نمبر اور ڈیش استعمال کریں۔',
    invalidPhone: 'درست فون نمبر لکھیں، مثلاً +92 300 1234567۔',
    invalidPrice: 'رقم اس طرح لکھیں: 450 یا 450.50۔',
    invalidMinutes: '0 سے 600 تک پورے منٹ لکھیں۔',
    invalidSku: 'حروف، نمبر، نقطہ، ڈیش یا انڈر اسکور (زیادہ سے زیادہ 40)۔',
    invalidBarcode: '4 سے 48 حروف، نمبر یا ڈیش۔',
    invalidCategory: 'کیٹیگری منتخب کریں۔',
    duplicateVariant: 'دو سائز کا نام ایک جیسا ہے۔',
    duplicateAddon: 'دو ایڈ آن کا نام ایک جیسا ہے۔',
    invalidQuantity: '1 سے 20 تک منتخب کریں۔',
  },
};

export function useValidationText(): (key: string | undefined) => string | undefined {
  const t = useMessages(messages);
  return (key) => (key ? (key in t ? t[key as ValidationKey] : key) : undefined);
}
