import 'package:flutter/material.dart';

import 'dinevo_tokens.g.dart';

abstract final class AppTheme {
  static ThemeData light() => _build(Brightness.light);

  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final scheme = ColorScheme.fromSeed(
      seedColor: DinevoTokens.brandViolet,
      brightness: brightness,
    ).copyWith(
      primary: DinevoTokens.brandViolet,
      onPrimary: Colors.white,
      secondary: DinevoTokens.brandPink,
      tertiary: DinevoTokens.brandBlue,
      error: DinevoTokens.accentRed,
      surface: isDark
          ? DinevoTokens.backgroundDark
          : DinevoTokens.backgroundLight,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        foregroundColor: scheme.onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(DinevoTokens.radiusMd),
          ),
        ),
      ),
    );
  }

  /// Brand gradient used for hero areas.
  static const brandGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [
      DinevoTokens.brandViolet,
      DinevoTokens.brandPink,
      DinevoTokens.brandBlue,
    ],
  );
}
