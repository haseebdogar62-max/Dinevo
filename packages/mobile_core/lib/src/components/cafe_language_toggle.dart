import 'dart:async';

import 'package:flutter/material.dart';

import '../app/app_settings.dart';
import '../l10n/strings.dart';
import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';

/// Gives the signed-out screens access to the language setting without every screen having to
/// pass it down. Screens that are built without a scope (for example in a unit test) simply show
/// no language switch.
class LanguageScope extends InheritedNotifier<AppSettings> {
  const LanguageScope({super.key, required AppSettings settings, required super.child}) : super(notifier: settings);

  static AppSettings? maybeOf(BuildContext context) => context.dependOnInheritedWidgetOfExactType<LanguageScope>()?.notifier;
}

/// The language switch shown on the welcome and sign-in screens: "English | اردو".
/// The two labels always stay in their own script and on the same sides (English left, Urdu
/// right), whatever the current language is, so a reader who cannot read the current
/// language can still find their own.
class CafeLanguageToggle extends StatelessWidget {
  const CafeLanguageToggle({super.key, required this.languageCode, required this.onChanged});

  final String languageCode;
  final ValueChanged<String> onChanged;

  /// Convenience: the switch wired to the app's settings, or nothing when there is no scope.
  static Widget? fromScope(BuildContext context) {
    final settings = LanguageScope.maybeOf(context);
    if (settings == null) return null;
    return CafeLanguageToggle(
      languageCode: settings.locale.languageCode,
      onChanged: (code) => unawaited(settings.setLanguage(code)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final s = CafeStrings.of(context);
    return Semantics(
      container: true,
      label: s.t('settings.language'),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: c.surface1,
            borderRadius: BorderRadius.circular(CafeRadius.full),
            border: Border.all(color: c.borderStrong),
          ),
          child: Padding(
            padding: const EdgeInsets.all(2),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                _Segment(label: 'English', fontFamily: CafeFonts.latin, selected: languageCode == 'en', onTap: () => onChanged('en')),
                _Segment(label: 'اردو', fontFamily: CafeFonts.urdu, selected: languageCode == 'ur', onTap: () => onChanged('ur')),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({required this.label, required this.fontFamily, required this.selected, required this.onTap});

  final String label;
  final String fontFamily;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final style = CafeIntents.styles[CafeIntent.dashboard]!;
    final reduced = CafeMotion.reduced(context);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: AnimatedContainer(
        duration: CafeMotion.duration(context, CafeDurations.base),
        curve: CafeCurves.standard,
        decoration: BoxDecoration(
          color: selected ? style.fill : Colors.transparent,
          borderRadius: BorderRadius.circular(CafeRadius.full),
        ),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: BorderRadius.circular(CafeRadius.full),
            onTap: selected ? null : onTap,
            splashFactory: reduced ? NoSplash.splashFactory : InkRipple.splashFactory,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: CafeLayout.touchTarget - 4, minWidth: CafeLayout.touchTarget + 16),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: CafeSpace.x16),
                child: Center(
                  widthFactor: 1,
                  heightFactor: 1,
                  child: Text(
                    label,
                    style: TextStyle(
                      fontFamily: fontFamily,
                      fontSize: 14,
                      height: fontFamily == CafeFonts.urdu ? 1.9 : 1.4,
                      fontWeight: selected ? CafeType.bold : CafeType.semibold,
                      color: selected ? style.label : c.textSecondary,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
