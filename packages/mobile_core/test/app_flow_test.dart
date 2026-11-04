import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/fakes.dart';

const staffConfig = CafeAppConfig(appKey: 'admin', access: AppAccess.restaurant, gradient: CafeGradients.royal);
const customerConfig = CafeAppConfig(appKey: 'customer', access: AppAccess.customer, gradient: CafeGradients.brand);

Future<void> pumpApp(WidgetTester tester, CafeAppConfig config, FakeApi api, {MemoryTokenStore? store}) async {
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
    await tester.tap(find.widgetWithText(CafeGradientButton, 'Sign in'));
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
    await tester.tap(find.widgetWithText(CafeGradientButton, 'Sign in'));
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
    await tester.tap(find.widgetWithText(CafeGradientButton, 'Sign in'));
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
    await tester.tap(find.widgetWithText(CafeGradientButton, 'Sign in'));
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
    await tester.tap(find.widgetWithText(CafeGradientButton, 'Sign in'));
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
}
