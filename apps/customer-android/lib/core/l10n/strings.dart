import 'package:flutter/widgets.dart';

/// Small typed string table for English and Urdu.
class AppStrings {
  const AppStrings._(this._values);

  final Map<String, String> _values;

  static AppStrings of(BuildContext context) {
    final code = Localizations.localeOf(context).languageCode;
    return AppStrings._(code == 'ur' ? _ur : _en);
  }

  String get tagline => _values['tagline']!;
  String get intro => _values['intro']!;
  String get actionColours => _values['actionColours']!;
  String get settings => _values['settings']!;
  String get language => _values['language']!;
  String get theme => _values['theme']!;
  String get themeLight => _values['themeLight']!;
  String get themeDark => _values['themeDark']!;
  String get themeSystem => _values['themeSystem']!;
  String get reduceMotion => _values['reduceMotion']!;
  String get reduceMotionHelp => _values['reduceMotionHelp']!;
  String action(String name) => _values['action.$name']!;

  static const _en = <String, String>{
    'tagline': 'Great food, ordered your way.',
    'intro':
        'This is the Dinevo customer app foundation. Restaurants, menus, cart and order tracking arrive in the coming phases.',
    'actionColours': 'Colour-coded actions',
    'settings': 'Settings',
    'language': 'Language',
    'theme': 'Theme',
    'themeLight': 'Light',
    'themeDark': 'Dark',
    'themeSystem': 'System',
    'reduceMotion': 'Reduce animations',
    'reduceMotionHelp': 'Switch off movement for comfort or battery.',
    'action.save': 'Save',
    'action.add': 'Add',
    'action.edit': 'Edit',
    'action.delete': 'Delete',
    'action.print': 'Print',
    'action.search': 'Search',
    'action.export': 'Export',
    'action.cancel': 'Cancel',
    'action.approve': 'Approve',
  };

  static const _ur = <String, String>{
    'tagline': 'بہترین کھانا، آپ کی مرضی کے مطابق۔',
    'intro':
        'یہ Dinevo کسٹمر ایپ کی بنیاد ہے۔ ریسٹورنٹ، مینو، کارٹ اور آرڈر ٹریکنگ اگلے مراحل میں آئیں گے۔',
    'actionColours': 'رنگوں والے ایکشن',
    'settings': 'ترتیبات',
    'language': 'زبان',
    'theme': 'تھیم',
    'themeLight': 'روشن',
    'themeDark': 'تاریک',
    'themeSystem': 'سسٹم',
    'reduceMotion': 'اینیمیشن کم کریں',
    'reduceMotionHelp': 'آرام یا بیٹری کے لیے حرکت بند کریں۔',
    'action.save': 'محفوظ کریں',
    'action.add': 'شامل کریں',
    'action.edit': 'ترمیم',
    'action.delete': 'حذف کریں',
    'action.print': 'پرنٹ',
    'action.search': 'تلاش',
    'action.export': 'ایکسپورٹ',
    'action.cancel': 'منسوخ',
    'action.approve': 'منظور کریں',
  };
}
