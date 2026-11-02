import 'package:flutter/material.dart';

import '../auth/token_store.dart';

/// Theme mode and language, remembered between launches. Default language is English;
/// the app never guesses a language from the network.
class AppSettings extends ChangeNotifier {
  AppSettings({required this.prefs});

  final PrefsStore prefs;

  ThemeMode _themeMode = ThemeMode.system;
  Locale _locale = const Locale('en');

  ThemeMode get themeMode => _themeMode;
  Locale get locale => _locale;
  bool get isUrdu => _locale.languageCode == 'ur';

  Future<void> load() async {
    final theme = await prefs.get('theme');
    final lang = await prefs.get('lang');
    _themeMode = switch (theme) {
      'light' => ThemeMode.light,
      'dark' => ThemeMode.dark,
      _ => ThemeMode.system,
    };
    _locale = Locale(lang == 'ur' ? 'ur' : 'en');
    notifyListeners();
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    _themeMode = mode;
    notifyListeners();
    await prefs.set('theme', mode.name);
  }

  Future<void> setLanguage(String code) async {
    _locale = Locale(code == 'ur' ? 'ur' : 'en');
    notifyListeners();
    await prefs.set('lang', _locale.languageCode);
  }
}
