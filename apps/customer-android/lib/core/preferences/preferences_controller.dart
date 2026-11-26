import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

@immutable
class Preferences {
  const Preferences({
    this.locale = const Locale('en'),
    this.themeMode = ThemeMode.system,
    this.reduceMotion = false,
  });

  static const supportedLocales = [Locale('en'), Locale('ur')];

  final Locale locale;
  final ThemeMode themeMode;
  final bool reduceMotion;

  Preferences copyWith({
    Locale? locale,
    ThemeMode? themeMode,
    bool? reduceMotion,
  }) {
    return Preferences(
      locale: locale ?? this.locale,
      themeMode: themeMode ?? this.themeMode,
      reduceMotion: reduceMotion ?? this.reduceMotion,
    );
  }
}

/// Holds language, theme and motion settings for the running app.
/// Phase 1 keeps them in memory; saving them on the device comes with the
/// local database in Phase 2.
class PreferencesController extends Notifier<Preferences> {
  @override
  Preferences build() => const Preferences();

  void setLocale(Locale locale) {
    if (Preferences.supportedLocales.contains(locale)) {
      state = state.copyWith(locale: locale);
    }
  }

  void setThemeMode(ThemeMode mode) => state = state.copyWith(themeMode: mode);

  void setReduceMotion(bool value) =>
      state = state.copyWith(reduceMotion: value);
}

final preferencesProvider =
    NotifierProvider<PreferencesController, Preferences>(
  PreferencesController.new,
);
