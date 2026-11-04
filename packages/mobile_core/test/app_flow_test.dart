import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/fakes.dart';

const staffConfig = CafeAppConfig(appKey: 'admin', access: AppAccess.restaurant, gradient: CafeGradients.royal);
const customerConfig = CafeAppConfig(appKey: 'customer', access: AppAccess.customer, gradient: CafeGradients.brand);

Future<void> pumpApp(WidgetTester tester, CafeAppConfig config, FakeApi api, {MemoryTokenStore? store}) async {
  // A normal phone (360 x 800 dp) instead of the 800 x 600 default of the test window.
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(CafeApp(
    config: config,
    apiBaseUrl: 'http://test.invalid/api/v1',
    api: api,
    tokenStore: store ?? MemoryTokenStore(),
    prefs: PrefsStore.memory(),
    splashDuration: const Duration(milliseconds: 10),
  ));
  // Splash + page transition; the splash spinner animates forever, so settle by time, not by frames.
  await tester.pump(const Duration(milliseconds: 50));
  await tester.pump(const Duration(milliseconds: 400));
  // The welcome screen staggers its text and buttons in over about 1.5 s; let that finish.
  await tester.pump(const Duration(milliseconds: 1500));
}

void main() {
  testWidgets('build without an API address shows the configuration message, not a broken login', (tester) async {
    await tester.pumpWidget(CafeApp(config: staffConfig, apiBaseUrl: '', prefs: PrefsStore.memory()));
    await tester.pump();
    expect(find.textContaining('CAFEOS_API_URL'), findsOneWidget);
  });

  testWidgets('staff: welcome -> login -> MFA -> home shows the restaurant and real counts', (tester) async {
    final api = FakeApi(loginResult: MfaRequired(mfaToken: 'm' * 30, methods: const ['totp', 'backup_code']));
    await pumpApp(tester, staffConfig, api);

    expect(find.text('Sign in'), findsWidgets);
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));

    await tester.enterText(find.byType(TextField).at(0), 'owner@example.test');
    await tester.enterText(find.byType(TextField).at(1), 'correct horse battery');
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.text('Two-step verification'), findsOneWidget);
    // Let the cross-fade finish: while it runs the old sign-in fields are still in the tree.
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(TextField), findsOneWidget, reason: 'only the hidden one-time-code field is left');
    await tester.enterText(find.byType(TextField), '123456');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump(const Duration(milliseconds: 600));

    expect(api.mfaCodes, ['123456']);
    expect(find.text('Hello, Owner One'), findsOneWidget);
    expect(find.text('Test Cafe'), findsOneWidget);
    expect(find.textContaining('Owner'), findsWidgets);
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('2'), findsOneWidget, reason: 'branches from the API');
    expect(find.text('5'), findsOneWidget, reason: 'staff from the API');
  });

  testWidgets('staff without permission to read staff sees an em dash, not a fake zero', (tester) async {
    final api = FakeApi(profile: FakeApi.profileOf(permissions: const ['branches:read']));
    final store = MemoryTokenStore();
    await store.write(const TokenPair(accessToken: 'at-1', refreshToken: 'rt-1'));
    await pumpApp(tester, staffConfig, api, store: store);
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('—'), findsOneWidget);
    expect(find.text('0'), findsNothing);
  });

  testWidgets('wrong password shows a friendly error and stays on the login screen', (tester) async {
    final api = FakeApi()..loginErrors.add(ApiException(status: 401, code: ApiCodes.invalidCredentials, message: 'raw server text'));
    await pumpApp(tester, staffConfig, api);
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.enterText(find.byType(TextField).at(0), 'owner@example.test');
    await tester.enterText(find.byType(TextField).at(1), 'nope');
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Email or password is not correct.'), findsOneWidget);
    expect(find.text('raw server text'), findsNothing);
  });

  testWidgets('after a failed sign-in the email stays readable and only the password is hidden', (tester) async {
    final api = FakeApi()..loginErrors.add(ApiException(status: 401, code: ApiCodes.invalidCredentials, message: 'x'));
    await pumpApp(tester, staffConfig, api);
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.enterText(find.byType(TextField).at(0), 'owner@example.test');
    await tester.enterText(find.byType(TextField).at(1), 'nope');
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Email or password is not correct.'), findsOneWidget);

    final fields = tester.widgetList<TextField>(find.byType(TextField)).toList();
    expect(fields, hasLength(2));
    expect(fields[0].obscureText, isFalse);
    expect(fields[0].controller!.text, 'owner@example.test');
    expect(fields[1].obscureText, isTrue);
    // Only the password field has a show/hide eye.
    expect(find.byIcon(Icons.visibility_outlined), findsOneWidget);
  });

  testWidgets('client-side validation blocks an empty form without calling the server', (tester) async {
    final api = FakeApi();
    await pumpApp(tester, staffConfig, api);
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Enter a valid email address.'), findsOneWidget);
    expect(find.text('Enter your password.'), findsOneWidget);
    expect(api.loginEmails, isEmpty);
  });

  testWidgets('customer app: a signed-in customer sees an honest "ordering is coming" state', (tester) async {
    final api = FakeApi(profile: FakeApi.profileOf(memberships: [], permissions: const []));
    final store = MemoryTokenStore();
    await store.write(const TokenPair(accessToken: 'at-1', refreshToken: 'rt-1'));
    await pumpApp(tester, customerConfig, api, store: store);
    expect(find.text('Ordering is coming soon'), findsOneWidget);
    expect(find.text('owner@example.test'), findsOneWidget);
  });

  testWidgets('staff app: an account without a restaurant is turned away with an explanation', (tester) async {
    final api = FakeApi(
      loginResult: FakeApi.session(memberships: []),
      profile: FakeApi.profileOf(memberships: [], permissions: const []),
    );
    await pumpApp(tester, staffConfig, api);
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.enterText(find.byType(TextField).at(0), 'c@example.test');
    await tester.enterText(find.byType(TextField).at(1), 'some password');
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.textContaining('not a member of any restaurant'), findsOneWidget);
  });

  testWidgets('offline start-up with a saved session shows the retry screen', (tester) async {
    final api = FakeApi()..offline = true;
    final store = MemoryTokenStore();
    await store.write(const TokenPair(accessToken: 'at-1', refreshToken: 'rt-1'));
    await pumpApp(tester, staffConfig, api, store: store);
    expect(find.text('You are offline'), findsOneWidget);
    api.offline = false;
    await tester.tap(find.widgetWithText(CafeButton, 'Try again'));
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Hello, Owner One'), findsOneWidget);
  });

  testWidgets('welcome screen has an English | اردو switch that flips the whole app and back', (tester) async {
    await pumpApp(tester, customerConfig, FakeApi());
    expect(find.text('Your favourite cafes, in one place.'), findsOneWidget);
    expect(find.text('English'), findsOneWidget);
    expect(find.text('اردو'), findsOneWidget);

    await tester.tap(find.text('اردو'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('آپ کے پسندیدہ کیفے، ایک ہی جگہ۔'), findsOneWidget);
    expect(find.text('اکاؤنٹ بنائیں'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byType(WelcomeScreen))), TextDirection.rtl);
    // The switch keeps English on the left and Urdu on the right, also in an Urdu screen.
    expect(tester.getCenter(find.text('English')).dx, lessThan(tester.getCenter(find.text('اردو')).dx));

    await tester.tap(find.text('English'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Your favourite cafes, in one place.'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byType(WelcomeScreen))), TextDirection.ltr);
  });

  testWidgets('the language switch is also on the sign-in screen', (tester) async {
    await pumpApp(tester, customerConfig, FakeApi());
    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Use your email and password.'), findsOneWidget);

    await tester.tap(find.text('اردو'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('اپنی ای میل اور پاس ورڈ استعمال کریں۔'), findsOneWidget);
  });

  testWidgets('sign in and create account use one colour family (indigo) on every entry screen', (tester) async {
    await pumpApp(tester, customerConfig, FakeApi());
    expect(tester.widget<CafeButton>(find.widgetWithText(CafeButton, 'Sign in')).intent, CafeIntent.dashboard);
    expect(tester.widget<CafeSecondaryButton>(find.byType(CafeSecondaryButton)).module, CafeModule.dashboard);

    await tester.tap(find.widgetWithText(CafeButton, 'Sign in'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(tester.widget<CafeButton>(find.widgetWithText(CafeButton, 'Sign in')).intent, CafeIntent.dashboard);
  });

  testWidgets('the welcome picture is described for screen readers', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpApp(tester, customerConfig, FakeApi());
    expect(find.bySemanticsLabel('A cup of coffee with steam rising from it'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('the staff app has no create-account button (staff accounts are made by the owner)', (tester) async {
    await pumpApp(tester, staffConfig, FakeApi());
    expect(find.byType(CafeSecondaryButton), findsNothing);
    expect(find.widgetWithText(CafeButton, 'Sign in'), findsOneWidget);
  });
}
