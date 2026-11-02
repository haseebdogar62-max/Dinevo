import 'package:flutter/material.dart';

import 'generated/cafe_tokens.dart';

const String kFontPackage = 'cafeos_mobile_core';

/// Neutral colours of the active theme, exposed as a [ThemeExtension] so widgets
/// never hardcode colours: `context.cafe.text`, `context.cafe.border` ...
@immutable
class CafeColors extends ThemeExtension<CafeColors> {
  const CafeColors({required this.n, required this.isDark});

  final CafeNeutrals n;
  final bool isDark;

  static const CafeColors light = CafeColors(n: CafeNeutrals.light, isDark: false);
  static const CafeColors dark = CafeColors(n: CafeNeutrals.dark, isDark: true);

  Color get bg => n.bg;
  Color get surface1 => n.surface1;
  Color get surface2 => n.surface2;
  Color get overlay => n.overlay;
  Color get text => n.text;
  Color get textSecondary => n.textSecondary;
  Color get textMuted => n.textMuted;
  Color get border => n.border;
  Color get borderStrong => n.borderStrong;
  Color get focus => n.focus;
  Color get scrim => n.scrim;
  Color get shimmer => n.shimmer;
  List<BoxShadow> get shadows => isDark ? CafeShadows.dark : CafeShadows.light;

  /// Status colours for the active brightness.
  Color statusFg(CafeStatus s) => isDark ? CafeStatuses.styles[s]!.darkFg : CafeStatuses.styles[s]!.lightFg;
  Color statusBg(CafeStatus s) => isDark ? CafeStatuses.styles[s]!.darkBg : CafeStatuses.styles[s]!.lightBg;

  /// Module accent ink (text/icon) and chip background for the active brightness.
  Color moduleInk(CafeModule m) => isDark ? CafeModules.styles[m]!.inkDark : CafeModules.styles[m]!.inkLight;
  Color moduleChip(CafeModule m) => isDark ? CafeModules.styles[m]!.chipDark : CafeModules.styles[m]!.chipLight;

  @override
  CafeColors copyWith({CafeNeutrals? n, bool? isDark}) => CafeColors(n: n ?? this.n, isDark: isDark ?? this.isDark);

  @override
  CafeColors lerp(ThemeExtension<CafeColors>? other, double t) => t < 0.5 ? this : (other as CafeColors? ?? this);
}

extension CafeThemeContext on BuildContext {
  CafeColors get cafe => Theme.of(this).extension<CafeColors>() ?? CafeColors.light;
}

abstract final class CafeTheme {
  static ThemeData light({bool urdu = false}) => _build(Brightness.light, urdu);
  static ThemeData dark({bool urdu = false}) => _build(Brightness.dark, urdu);

  static ThemeData _build(Brightness brightness, bool urdu) {
    final isDark = brightness == Brightness.dark;
    final c = isDark ? CafeColors.dark : CafeColors.light;
    final save = CafeIntents.styles[CafeIntent.add]!; // blue: the primary "action" colour
    final scheme = ColorScheme(
      brightness: brightness,
      primary: isDark ? CafePalette.violet : CafePalette.purple,
      onPrimary: CafePalette.light,
      secondary: CafePalette.blue,
      onSecondary: save.label,
      error: CafeIntents.styles[CafeIntent.delete]!.fill,
      onError: CafeIntents.styles[CafeIntent.delete]!.label,
      surface: c.surface1,
      onSurface: c.text,
      surfaceContainerHighest: c.surface2,
      outline: c.borderStrong,
      outlineVariant: c.border,
      scrim: c.scrim,
    );

    TextStyle ts(double size, FontWeight w) => TextStyle(
          fontFamily: CafeFonts.latin,
          // Urdu glyphs come from the Nastaliq family; Latin glyphs stay Plus Jakarta Sans.
          fontFamilyFallback: const [CafeFonts.urdu],
          package: kFontPackage,
          fontSize: size,
          fontWeight: w,
          height: urdu ? CafeType.lineHeightUrdu : CafeType.lineHeightLatin,
          color: c.text,
        );

    final textTheme = TextTheme(
      displaySmall: ts(36, CafeType.extrabold),
      headlineMedium: ts(30, CafeType.extrabold),
      headlineSmall: ts(24, CafeType.extrabold),
      titleLarge: ts(20, CafeType.extrabold),
      titleMedium: ts(18, CafeType.semibold),
      titleSmall: ts(16, CafeType.semibold),
      bodyLarge: ts(16, CafeType.regular),
      bodyMedium: ts(14, CafeType.regular),
      bodySmall: ts(12, CafeType.regular).copyWith(color: c.textMuted),
      labelLarge: ts(16, CafeType.semibold),
      labelMedium: ts(14, CafeType.semibold),
      labelSmall: ts(12, CafeType.semibold),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: c.bg,
      canvasColor: c.bg,
      textTheme: textTheme,
      fontFamily: CafeFonts.latin,
      package: kFontPackage,
      extensions: <ThemeExtension<dynamic>>[c],
      // Ripple is "off" under reduced motion (catalogue) - widgets that need a ripple opt in.
      splashFactory: InkRipple.splashFactory,
      dividerColor: c.border,
      focusColor: c.focus,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      appBarTheme: AppBarTheme(
        backgroundColor: c.bg,
        foregroundColor: c.text,
        elevation: 0,
        scrolledUnderElevation: 0,
        titleTextStyle: textTheme.titleLarge,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: c.overlay,
        contentTextStyle: textTheme.bodyMedium,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(CafeRadius.md)),
      ),
    );
  }
}
