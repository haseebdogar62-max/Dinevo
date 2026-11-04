import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Widget host(Widget child, {bool disableAnimations = false, Brightness brightness = Brightness.light, bool urdu = false}) {
  return MaterialApp(
    locale: Locale(urdu ? 'ur' : 'en'),
    theme: brightness == Brightness.light ? CafeTheme.light(urdu: urdu) : CafeTheme.dark(urdu: urdu),
    // MaterialApp builds its own MediaQuery, so the override must go in `builder`.
    builder: (ctx, app) => MediaQuery(
      data: MediaQuery.of(ctx).copyWith(disableAnimations: disableAnimations),
      child: app!,
    ),
    home: Scaffold(body: Center(child: child)),
  );
}

void main() {
  group('CafeButton', () {
    testWidgets('calls onPressed when tapped', (tester) async {
      var taps = 0;
      await tester.pumpWidget(host(CafeButton(intent: CafeIntent.save, label: 'Save', onPressed: () => taps++)));
      await tester.tap(find.text('Save'));
      expect(taps, 1);
    });

    testWidgets('is disabled and silent when onPressed is null', (tester) async {
      await tester.pumpWidget(host(const CafeButton(intent: CafeIntent.save, label: 'Save', onPressed: null)));
      final ink = tester.widget<InkWell>(find.descendant(of: find.byType(CafeButton), matching: find.byType(InkWell)));
      expect(ink.onTap, isNull);
    });

    testWidgets('does not fire while loading', (tester) async {
      var taps = 0;
      await tester.pumpWidget(host(CafeButton(intent: CafeIntent.save, label: 'Save', loading: true, onPressed: () => taps++)));
      await tester.tap(find.byType(CafeButton), warnIfMissed: false);
      expect(taps, 0);
    });

    testWidgets('is at least 48 dp tall', (tester) async {
      await tester.pumpWidget(host(CafeButton(intent: CafeIntent.add, label: 'Add', onPressed: () {})));
      expect(tester.getSize(find.byType(CafeButton)).height, greaterThanOrEqualTo(CafeLayout.touchTarget));
    });

    testWidgets('uses the fill colour of its intent', (tester) async {
      await tester.pumpWidget(host(CafeButton(intent: CafeIntent.delete, label: 'Delete', onPressed: () {})));
      final material = tester.widget<Material>(find.descendant(of: find.byType(CafeButton), matching: find.byType(Material)).first);
      expect(material.color, CafeIntents.styles[CafeIntent.delete]!.fill);
    });
  });

  group('StatCard', () {
    testWidgets('shows an em dash and a spoken hint when the value is unavailable', (tester) async {
      final semantics = tester.ensureSemantics(); // semantic labels exist only while semantics are on
      await tester.pumpWidget(host(const StatCard(label: 'Staff', value: null, module: CafeModule.staff, icon: Icons.groups_2_outlined, unavailableHint: 'Not available')));
      expect(find.text('—'), findsOneWidget);
      expect(find.bySemanticsLabel('Staff: Not available'), findsOneWidget);
      semantics.dispose(); // must happen inside the test body: the framework checks it before tear-downs run
    });

    testWidgets('counts up to the real value', (tester) async {
      await tester.pumpWidget(host(const StatCard(label: 'Branches', value: 12, module: CafeModule.tables, icon: Icons.store)));
      await tester.pump(CafeDurations.emphasized + const Duration(milliseconds: 50));
      expect(find.text('12'), findsOneWidget);
    });

    testWidgets('jumps straight to the value when animations are disabled', (tester) async {
      await tester.pumpWidget(host(const StatCard(label: 'Branches', value: 12, module: CafeModule.tables, icon: Icons.store), disableAnimations: true));
      await tester.pump();
      expect(find.text('12'), findsOneWidget);
    });
  });

  group('StatusBadge', () {
    testWidgets('shows icon and label in English and Urdu', (tester) async {
      await tester.pumpWidget(host(const StatusBadge(status: CafeStatus.preparing)));
      expect(find.text(CafeStatuses.styles[CafeStatus.preparing]!.labelEn), findsOneWidget);
      expect(find.byType(Icon), findsOneWidget);
      await tester.pumpWidget(host(const StatusBadge(status: CafeStatus.preparing, urdu: true), urdu: true));
      expect(find.text(CafeStatuses.styles[CafeStatus.preparing]!.labelUr), findsOneWidget);
    });
  });

  group('CafeOtpField', () {
    testWidgets('fires onCompleted once when 6 digits are entered, ignoring non-digits', (tester) async {
      final done = <String>[];
      await tester.pumpWidget(host(CafeOtpField(label: 'Code', onCompleted: done.add)));
      await tester.enterText(find.byType(TextField), '12a3b456');
      await tester.pump();
      expect(done, ['123456']);
    });

    testWidgets('does not fire for fewer than 6 digits', (tester) async {
      final done = <String>[];
      await tester.pumpWidget(host(CafeOtpField(label: 'Code', onCompleted: done.add)));
      await tester.enterText(find.byType(TextField), '12345');
      await tester.pump();
      expect(done, isEmpty);
    });
  });

  group('CafeTextField', () {
    testWidgets('shows the error with an icon and toggles password visibility', (tester) async {
      final ctl = TextEditingController(text: 'secret');
      await tester.pumpWidget(host(CafeTextField(label: 'Password', controller: ctl, obscure: true, error: 'Enter your password.')));
      expect(find.text('Enter your password.'), findsOneWidget);
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(tester.widget<TextField>(find.byType(TextField)).obscureText, isTrue);
      await tester.tap(find.byIcon(Icons.visibility_outlined));
      await tester.pump();
      expect(tester.widget<TextField>(find.byType(TextField)).obscureText, isFalse);
    });

    // Found on a real phone: after a failed sign-in the error banner was inserted above the
    // form, Flutter handed the password field's State to the email field, and the email
    // showed as dots with no eye icon. The field must follow its own `obscure` setting.
    testWidgets('a plain field that takes over a password field\'s position is not left hidden', (tester) async {
      final email = TextEditingController(text: 'owner@example.test');
      final password = TextEditingController(text: 'secret');
      // A ListView matches children by position (like the real sign-in page), which is what
      // lets a State be handed to a different field when something is inserted above.
      Widget form({required bool banner}) => host(
            SizedBox(
              height: 600,
              child: ListView(
                children: [
                  if (banner) const Text('banner'),
                  CafeTextField(label: 'Email', controller: email),
                  CafeTextField(label: 'Password', controller: password, obscure: true),
                ],
              ),
            ),
          );

      await tester.pumpWidget(form(banner: false));
      await tester.pumpWidget(form(banner: true));

      final fields = tester.widgetList<TextField>(find.byType(TextField)).toList();
      expect(fields[0].obscureText, isFalse, reason: 'email must stay readable');
      expect(fields[1].obscureText, isTrue, reason: 'password must stay hidden');
    });
  });

  group('theme', () {
    testWidgets('exposes neutrals for both brightnesses and uses Urdu line height', (tester) async {
      await tester.pumpWidget(host(const SizedBox(), brightness: Brightness.dark));
      final ctx = tester.element(find.byType(SizedBox));
      expect(ctx.cafe.isDark, isTrue);
      expect(ctx.cafe.bg, CafeNeutrals.dark.bg);

      await tester.pumpWidget(host(const SizedBox(), urdu: true));
      await tester.pumpAndSettle(); // MaterialApp animates theme changes; wait for the Urdu theme to be in place
      final urduCtx = tester.element(find.byType(SizedBox));
      expect(Theme.of(urduCtx).textTheme.bodyMedium!.height, CafeType.lineHeightUrdu);
    });
  });

  group('CafeSecondaryButton', () {
    testWidgets('shows its label and calls onPressed', (tester) async {
      var taps = 0;
      await tester.pumpWidget(host(CafeSecondaryButton(label: 'Create account', onPressed: () => taps++)));
      expect(find.text('Create account'), findsOneWidget);
      await tester.tap(find.text('Create account'));
      expect(taps, 1);
    });

    testWidgets('is silent when onPressed is null and is at least 48 dp tall', (tester) async {
      await tester.pumpWidget(host(const CafeSecondaryButton(label: 'Create account', onPressed: null)));
      final ink = tester.widget<InkWell>(find.descendant(of: find.byType(CafeSecondaryButton), matching: find.byType(InkWell)));
      expect(ink.onTap, isNull);
      expect(tester.getSize(find.byType(CafeSecondaryButton)).height, greaterThanOrEqualTo(CafeLayout.touchTarget));
    });

    testWidgets('is readable in dark mode too (text uses the dark ink, not the plain accent)', (tester) async {
      await tester.pumpWidget(host(CafeSecondaryButton(label: 'Create account', onPressed: () {}), brightness: Brightness.dark));
      final text = tester.widget<Text>(find.text('Create account'));
      expect(text.style!.color, CafeModules.styles[CafeModule.dashboard]!.inkDark);
    });
  });

  group('CafeLanguageToggle', () {
    testWidgets('reports the language that was tapped and ignores a tap on the current one', (tester) async {
      final tapped = <String>[];
      await tester.pumpWidget(host(CafeLanguageToggle(languageCode: 'en', onChanged: tapped.add)));
      await tester.tap(find.text('English'));
      expect(tapped, isEmpty);
      await tester.tap(find.text('اردو'));
      expect(tapped, ['ur']);
    });

    testWidgets('every segment is at least 44 dp tall', (tester) async {
      await tester.pumpWidget(host(CafeLanguageToggle(languageCode: 'en', onChanged: (_) {})));
      expect(tester.getSize(find.byType(InkWell).first).height, greaterThanOrEqualTo(44));
      expect(tester.getSize(find.byType(InkWell).last).height, greaterThanOrEqualTo(44));
    });
  });

  group('WelcomeArt', () {
    testWidgets('the steam stops by itself, so no endless animation keeps running', (tester) async {
      await tester.pumpWidget(host(const WelcomeArt(size: 240, semanticLabel: 'art')));
      await tester.pump();
      expect(tester.binding.hasScheduledFrame, isTrue, reason: 'the intro is animating');
      // pumpAndSettle fails (times out) if something animates forever; about 8 s are needed here.
      await tester.pumpAndSettle(const Duration(milliseconds: 100), EnginePhase.sendSemanticsUpdate, const Duration(seconds: 20));
      expect(tester.binding.hasScheduledFrame, isFalse);
    });

    testWidgets('with "Remove animations" the picture is complete at once and nothing animates', (tester) async {
      await tester.pumpWidget(host(const WelcomeArt(size: 240, semanticLabel: 'art'), disableAnimations: true));
      await tester.pump();
      expect(tester.binding.hasScheduledFrame, isFalse);
      expect(find.byType(CustomPaint), findsWidgets);
    });

    testWidgets('draws in dark mode as well', (tester) async {
      await tester.pumpWidget(host(const WelcomeArt(size: 240, semanticLabel: 'art'), brightness: Brightness.dark));
      await tester.pumpAndSettle(const Duration(milliseconds: 100), EnginePhase.sendSemanticsUpdate, const Duration(seconds: 20));
      expect(tester.takeException(), isNull);
    });
  });
}
