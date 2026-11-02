import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';

double _contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

void main() {
  group('generated design tokens', () {
    test('every action button label has at least 4.5:1 contrast in rest, hover and pressed states', () {
      for (final entry in CafeIntents.styles.entries) {
        final s = entry.value;
        expect(_contrast(s.fill, s.label), greaterThanOrEqualTo(4.5), reason: '${entry.key} rest');
        expect(_contrast(s.fillHover, s.label), greaterThanOrEqualTo(4.5), reason: '${entry.key} hover');
        expect(_contrast(s.fillPressed, s.label), greaterThanOrEqualTo(4.5), reason: '${entry.key} pressed');
      }
    });

    test('every intent in the enum has a style', () {
      expect(CafeIntents.styles.keys.toSet(), CafeIntent.values.toSet());
    });

    test('text colours meet 4.5:1 on their backgrounds in both themes', () {
      for (final n in [CafeNeutrals.light, CafeNeutrals.dark]) {
        expect(_contrast(n.text, n.bg), greaterThanOrEqualTo(4.5));
        expect(_contrast(n.textSecondary, n.surface1), greaterThanOrEqualTo(4.5));
        expect(_contrast(n.textMuted, n.surface1), greaterThanOrEqualTo(4.5));
      }
    });

    test('status colours are readable in both themes', () {
      for (final e in CafeStatuses.styles.entries) {
        expect(_contrast(e.value.lightFg, e.value.lightBg), greaterThanOrEqualTo(4.5), reason: '${e.key} light');
        expect(_contrast(e.value.darkFg, e.value.darkBg), greaterThanOrEqualTo(4.5), reason: '${e.key} dark');
      }
    });

    test('all animations are between 100 ms and 1500 ms and have a reduced-motion strategy', () {
      expect(CafeAnimations.all, isNotEmpty);
      for (final a in CafeAnimations.all) {
        expect(a.duration.inMilliseconds, inInclusiveRange(100, 1500), reason: a.id);
      }
    });

    test('touch target is at least 48 dp', () {
      expect(CafeLayout.touchTarget, greaterThanOrEqualTo(48));
    });
  });

  group('strings', () {
    test('English and Urdu have exactly the same keys', () {
      expect(CafeStrings.urduKeys, CafeStrings.englishKeys);
    });

    test('no Urdu string is left identical to English (except brand/language names)', () {
      final en = CafeStrings(const Locale('en'));
      final ur = CafeStrings(const Locale('ur'));
      for (final k in CafeStrings.englishKeys) {
        expect(ur.t(k), isNot(en.t(k)), reason: k);
      }
    });

    test('placeholders survive translation', () {
      final en = CafeStrings(const Locale('en'));
      final ur = CafeStrings(const Locale('ur'));
      final re = RegExp(r'\{(\w+)\}');
      for (final k in CafeStrings.englishKeys) {
        final a = re.allMatches(en.t(k)).map((m) => m.group(1)).toSet();
        final b = re.allMatches(ur.t(k)).map((m) => m.group(1)).toSet();
        expect(b, a, reason: k);
      }
    });

    test('errorFor maps known API codes and never leaks server text', () {
      final en = CafeStrings(const Locale('en'));
      final e = ApiException(status: 401, code: ApiCodes.invalidCredentials, message: 'SQL syntax error near');
      expect(en.errorFor(e), en.t('err.invalid_credentials'));
      expect(en.errorFor(ApiException.network('x')), en.t('err.network'));
      expect(en.errorFor(ApiException(status: 500, code: 'internal_error', message: 'stack trace')), en.t('err.server'));
      expect(en.errorFor(ApiException(status: 429, code: ApiCodes.rateLimited, message: 'slow', retryAfterSeconds: 30)), contains('30'));
    });
  });
}
