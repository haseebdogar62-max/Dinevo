import 'package:flutter/widgets.dart';

import '../auth/auth_models.dart';

/// UI text in English and Urdu. Keys are the same in both maps (checked by a unit test), so a
/// missing translation fails CI instead of showing an English word in the Urdu UI.
class CafeStrings {
  CafeStrings(this.locale) : _m = locale.languageCode == 'ur' ? _ur : _en;

  final Locale locale;
  final Map<String, String> _m;

  bool get isUrdu => locale.languageCode == 'ur';

  String t(String key) => _m[key] ?? (throw ArgumentError('Missing string: $key'));

  /// Replaces {name} placeholders.
  String f(String key, Map<String, String> values) {
    var out = t(key);
    values.forEach((k, v) => out = out.replaceAll('{$k}', v));
    return out;
  }

  static CafeStrings of(BuildContext context) => CafeStrings(Localizations.localeOf(context));

  /// Human text for an API failure. Never shows raw server text for expected cases.
  String errorFor(ApiException e) {
    if (e.isNetwork) return t('err.network');
    switch (e.code) {
      case ApiCodes.invalidCredentials:
        return t('err.invalid_credentials');
      case ApiCodes.mfaInvalidCode:
        return t('err.mfa_invalid');
      case ApiCodes.rateLimited:
        final s = e.retryAfterSeconds;
        return s == null ? t('err.rate_limited') : f('err.rate_limited_in', {'s': '$s'});
      case ApiCodes.tenantSuspended:
        return t('err.tenant_suspended');
      case ApiCodes.weakPassword:
        return t('err.weak_password');
      case ApiCodes.conflict:
        return t('err.conflict');
      default:
        return e.status >= 500 ? t('err.server') : t('err.generic');
    }
  }

  static Set<String> get englishKeys => _en.keys.toSet();
  static Set<String> get urduKeys => _ur.keys.toSet();

  static const Map<String, String> _en = {
    'app.restaurant': 'CafeOS Staff',
    'app.customer': 'CafeOS',
    'tagline.restaurant': 'Run your restaurant from your pocket.',
    'tagline.customer': 'Your favourite cafes, in one place.',
    'welcome.title': 'Welcome',
    'welcome.art': 'A cup of coffee with steam rising from it',
    'welcome.body.customer': 'Sign in to see your account. Ordering opens up in a later release.',
    'welcome.body.restaurant': 'Sign in with the account your restaurant owner created for you.',
    'action.sign_in': 'Sign in',
    'action.create_account': 'Create account',
    'action.sign_out': 'Sign out',
    'action.continue': 'Continue',
    'action.verify': 'Verify',
    'action.back': 'Back',
    'action.retry': 'Try again',
    'action.show': 'Show',
    'action.hide': 'Hide',
    'field.email': 'Email',
    'field.password': 'Password',
    'field.name': 'Your name',
    'field.code': 'Authenticator code',
    'field.backup_code': 'Backup code',
    'login.title': 'Sign in',
    'login.subtitle': 'Use your email and password.',
    'mfa.title': 'Two-step verification',
    'mfa.subtitle': 'Enter the 6-digit code from your authenticator app.',
    'mfa.use_backup': 'Use a backup code instead',
    'mfa.use_code': 'Use the authenticator code instead',
    'register.title': 'Create your account',
    'register.done': 'Account created. Check your email to verify the address, then sign in.',
    'validation.email': 'Enter a valid email address.',
    'validation.password_required': 'Enter your password.',
    'validation.password_new': 'Use at least 12 characters.',
    'validation.name': 'Enter your name.',
    'validation.code': 'Enter all 6 digits.',
    'validation.backup': 'Enter your backup code.',
    'issue.not_a_member': 'This account is not a member of any restaurant, so it cannot use the staff app.',
    'issue.mfa_enrollment': 'This account must set up two-step verification first. Open the CafeOS web portal, finish the setup there, then sign in here.',
    'err.network': 'Cannot reach the server. Check your internet connection and try again.',
    'err.invalid_credentials': 'Email or password is not correct.',
    'err.mfa_invalid': 'That code is not correct. Try the next code from your app.',
    'err.rate_limited': 'Too many attempts. Please wait a moment and try again.',
    'err.rate_limited_in': 'Too many attempts. Try again in {s} seconds.',
    'err.tenant_suspended': 'This restaurant is suspended. Contact CafeOS support.',
    'err.weak_password': 'That password is too easy to guess. Choose a longer, less common one.',
    'err.conflict': 'An account with this email already exists.',
    'err.server': 'Something went wrong on our side. Please try again shortly.',
    'err.generic': 'That did not work. Please check the details and try again.',
    'home.hello': 'Hello, {name}',
    'home.restaurant': 'Restaurant',
    'home.roles': 'Your role',
    'home.branches': 'Branches',
    'home.staff': 'Staff',
    'home.unavailable': 'Not available',
    'home.stats_failed': 'Some numbers could not be loaded.',
    'home.customer_title': 'Your account',
    'home.customer_empty_title': 'Ordering is coming soon',
    'home.customer_empty_body': 'Menus and ordering are not part of this release. Your account is ready for when they arrive.',
    'home.no_restaurant': 'No restaurant selected',
    'settings.title': 'Settings',
    'settings.theme': 'Appearance',
    'settings.theme.system': 'System',
    'settings.theme.light': 'Light',
    'settings.theme.dark': 'Dark',
    'settings.language': 'Language',
    'unreachable.title': 'You are offline',
    'unreachable.body': 'We could not reach the server. Your session is safe; try again when you are back online.',
    'booting.label': 'Loading',
  };

  static const Map<String, String> _ur = {
    'app.restaurant': 'کیفے او ایس سٹاف',
    'app.customer': 'کیفے او ایس',
    'tagline.restaurant': 'اپنا ریستوران اپنی جیب سے چلائیں۔',
    'tagline.customer': 'آپ کے پسندیدہ کیفے، ایک ہی جگہ۔',
    'welcome.title': 'خوش آمدید',
    'welcome.art': 'کافی کا کپ جس سے بھاپ اٹھ رہی ہے',
    'welcome.body.customer': 'اپنا اکاؤنٹ دیکھنے کے لیے سائن اِن کریں۔ آرڈر کی سہولت آئندہ ریلیز میں آئے گی۔',
    'welcome.body.restaurant': 'اُس اکاؤنٹ سے سائن اِن کریں جو آپ کے ریستوران کے مالک نے بنایا ہے۔',
    'action.sign_in': 'سائن اِن',
    'action.create_account': 'اکاؤنٹ بنائیں',
    'action.sign_out': 'سائن آؤٹ',
    'action.continue': 'آگے بڑھیں',
    'action.verify': 'تصدیق کریں',
    'action.back': 'واپس',
    'action.retry': 'دوبارہ کوشش کریں',
    'action.show': 'دکھائیں',
    'action.hide': 'چھپائیں',
    'field.email': 'ای میل',
    'field.password': 'پاس ورڈ',
    'field.name': 'آپ کا نام',
    'field.code': 'تصدیقی کوڈ',
    'field.backup_code': 'بیک اپ کوڈ',
    'login.title': 'سائن اِن',
    'login.subtitle': 'اپنی ای میل اور پاس ورڈ استعمال کریں۔',
    'mfa.title': 'دو مرحلوں میں تصدیق',
    'mfa.subtitle': 'اپنی تصدیقی ایپ کا 6 ہندسوں والا کوڈ درج کریں۔',
    'mfa.use_backup': 'اس کے بجائے بیک اپ کوڈ استعمال کریں',
    'mfa.use_code': 'اس کے بجائے تصدیقی ایپ کا کوڈ استعمال کریں',
    'register.title': 'اپنا اکاؤنٹ بنائیں',
    'register.done': 'اکاؤنٹ بن گیا۔ ای میل کی تصدیق کے لیے اپنی ای میل دیکھیں، پھر سائن اِن کریں۔',
    'validation.email': 'درست ای میل پتہ درج کریں۔',
    'validation.password_required': 'اپنا پاس ورڈ درج کریں۔',
    'validation.password_new': 'کم از کم 12 حروف استعمال کریں۔',
    'validation.name': 'اپنا نام درج کریں۔',
    'validation.code': 'تمام 6 ہندسے درج کریں۔',
    'validation.backup': 'اپنا بیک اپ کوڈ درج کریں۔',
    'issue.not_a_member': 'یہ اکاؤنٹ کسی ریستوران کا رکن نہیں، اس لیے سٹاف ایپ استعمال نہیں کر سکتا۔',
    'issue.mfa_enrollment': 'اس اکاؤنٹ کو پہلے دو مرحلوں والی تصدیق سیٹ اپ کرنی ہوگی۔ کیفے او ایس ویب پورٹل کھولیں، وہاں سیٹ اپ مکمل کریں، پھر یہاں سائن اِن کریں۔',
    'err.network': 'سرور تک رسائی نہیں ہو سکی۔ انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔',
    'err.invalid_credentials': 'ای میل یا پاس ورڈ درست نہیں۔',
    'err.mfa_invalid': 'یہ کوڈ درست نہیں۔ اپنی ایپ کا اگلا کوڈ آزمائیں۔',
    'err.rate_limited': 'بہت زیادہ کوششیں۔ تھوڑی دیر انتظار کریں اور دوبارہ کوشش کریں۔',
    'err.rate_limited_in': 'بہت زیادہ کوششیں۔ {s} سیکنڈ بعد دوبارہ کوشش کریں۔',
    'err.tenant_suspended': 'یہ ریستوران معطل ہے۔ کیفے او ایس سپورٹ سے رابطہ کریں۔',
    'err.weak_password': 'یہ پاس ورڈ بہت آسان ہے۔ لمبا اور کم عام پاس ورڈ چنیں۔',
    'err.conflict': 'اس ای میل سے اکاؤنٹ پہلے سے موجود ہے۔',
    'err.server': 'ہماری طرف سے کوئی مسئلہ ہوا۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    'err.generic': 'یہ نہیں ہو سکا۔ تفصیلات چیک کر کے دوبارہ کوشش کریں۔',
    'home.hello': 'السلام علیکم، {name}',
    'home.restaurant': 'ریستوران',
    'home.roles': 'آپ کا کردار',
    'home.branches': 'برانچیں',
    'home.staff': 'سٹاف',
    'home.unavailable': 'دستیاب نہیں',
    'home.stats_failed': 'کچھ اعداد لوڈ نہیں ہو سکے۔',
    'home.customer_title': 'آپ کا اکاؤنٹ',
    'home.customer_empty_title': 'آرڈر کی سہولت جلد آ رہی ہے',
    'home.customer_empty_body': 'مینو اور آرڈر اس ریلیز کا حصہ نہیں۔ آپ کا اکاؤنٹ ان کے آنے پر تیار ہے۔',
    'home.no_restaurant': 'کوئی ریستوران منتخب نہیں',
    'settings.title': 'سیٹنگز',
    'settings.theme': 'ظاہری شکل',
    'settings.theme.system': 'سسٹم',
    'settings.theme.light': 'روشن',
    'settings.theme.dark': 'تاریک',
    'settings.language': 'زبان',
    'unreachable.title': 'آپ آف لائن ہیں',
    'unreachable.body': 'سرور تک رسائی نہیں ہو سکی۔ آپ کا سیشن محفوظ ہے؛ انٹرنیٹ واپس آنے پر دوبارہ کوشش کریں۔',
    'booting.label': 'لوڈ ہو رہا ہے',
  };
}
