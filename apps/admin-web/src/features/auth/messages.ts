import type { Messages } from '@dinevo/ui';

type Key =
  | 'signInTitle'
  | 'signInSubtitle'
  | 'signUpTitle'
  | 'signUpSubtitle'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | 'fullName'
  | 'signIn'
  | 'signUp'
  | 'noAccount'
  | 'haveAccount'
  | 'forgot'
  | 'forgotTitle'
  | 'forgotSubtitle'
  | 'sendLink'
  | 'linkSent'
  | 'backToSignIn'
  | 'resetTitle'
  | 'resetSubtitle'
  | 'newPassword'
  | 'savePassword'
  | 'passwordSaved'
  | 'resetExpired'
  | 'checkEmailTitle'
  | 'checkEmailText'
  | 'passwordHint'
  | 'loading';

export const authMessages: Messages<Key> = {
  en: {
    signInTitle: 'Welcome back',
    signInSubtitle: 'Sign in to manage your restaurant.',
    signUpTitle: 'Create your account',
    signUpSubtitle: 'Free to start. No card or payment needed.',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm password',
    fullName: 'Your name',
    signIn: 'Sign in',
    signUp: 'Create account',
    noAccount: 'New to Dinevo?',
    haveAccount: 'Already have an account?',
    forgot: 'Forgot password?',
    forgotTitle: 'Reset your password',
    forgotSubtitle: 'We will email you a link to choose a new password.',
    sendLink: 'Send reset link',
    linkSent: 'If an account exists for this email, a reset link is on its way.',
    backToSignIn: 'Back to sign in',
    resetTitle: 'Choose a new password',
    resetSubtitle: 'You opened a password reset link.',
    newPassword: 'New password',
    savePassword: 'Save password',
    passwordSaved: 'Password changed. You are signed in.',
    resetExpired: 'This reset link is invalid or has expired. Request a new one.',
    checkEmailTitle: 'Check your email',
    checkEmailText:
      'We sent a confirmation link to {email}. Open it to activate your account, then sign in.',
    passwordHint: 'At least 8 characters.',
    loading: 'Loading…',
  },
  ur: {
    signInTitle: 'خوش آمدید',
    signInSubtitle: 'اپنا ریسٹورنٹ سنبھالنے کے لیے سائن اِن کریں۔',
    signUpTitle: 'اپنا اکاؤنٹ بنائیں',
    signUpSubtitle: 'شروع کرنا مفت ہے۔ کوئی کارڈ یا ادائیگی نہیں۔',
    email: 'ای میل',
    password: 'پاس ورڈ',
    confirmPassword: 'پاس ورڈ دوبارہ',
    fullName: 'آپ کا نام',
    signIn: 'سائن اِن',
    signUp: 'اکاؤنٹ بنائیں',
    noAccount: 'Dinevo پر نئے ہیں؟',
    haveAccount: 'پہلے سے اکاؤنٹ ہے؟',
    forgot: 'پاس ورڈ بھول گئے؟',
    forgotTitle: 'پاس ورڈ ری سیٹ کریں',
    forgotSubtitle: 'ہم آپ کو نیا پاس ورڈ رکھنے کا لنک ای میل کریں گے۔',
    sendLink: 'ری سیٹ لنک بھیجیں',
    linkSent: 'اگر اس ای میل کا اکاؤنٹ ہے تو ری سیٹ لنک بھیج دیا گیا ہے۔',
    backToSignIn: 'سائن اِن پر واپس',
    resetTitle: 'نیا پاس ورڈ منتخب کریں',
    resetSubtitle: 'آپ نے پاس ورڈ ری سیٹ کا لنک کھولا ہے۔',
    newPassword: 'نیا پاس ورڈ',
    savePassword: 'پاس ورڈ محفوظ کریں',
    passwordSaved: 'پاس ورڈ بدل گیا۔ آپ سائن اِن ہیں۔',
    resetExpired: 'یہ لنک درست نہیں یا پرانا ہو گیا ہے۔ نیا لنک منگوائیں۔',
    checkEmailTitle: 'اپنی ای میل دیکھیں',
    checkEmailText:
      'ہم نے {email} پر تصدیقی لنک بھیجا ہے۔ اسے کھول کر اکاؤنٹ فعال کریں، پھر سائن اِن کریں۔',
    passwordHint: 'کم از کم 8 حروف۔',
    loading: 'لوڈ ہو رہا ہے…',
  },
};
