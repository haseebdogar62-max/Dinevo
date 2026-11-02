import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/fakes.dart';

AuthController make(FakeApi api, {AppAccess access = AppAccess.restaurant, MemoryTokenStore? store}) =>
    AuthController(api: api, store: store ?? MemoryTokenStore(), access: access);

void main() {
  group('sign in', () {
    test('password only: stores tokens, loads the profile, ends signed in', () async {
      final api = FakeApi(loginResult: FakeApi.session());
      final store = MemoryTokenStore();
      final auth = make(api, store: store);
      await auth.signIn('  owner@example.test ', 'pw');
      expect(auth.phase, AuthPhase.signedIn);
      expect(auth.profile!.displayName, 'Owner One');
      expect(api.loginEmails, ['owner@example.test'], reason: 'email is trimmed');
      expect((await store.read())!.refreshToken, 'rt-1');
    });

    test('MFA required: asks for the code, then completes with it', () async {
      final api = FakeApi(loginResult: MfaRequired(mfaToken: 'm' * 30, methods: ['totp', 'backup_code']));
      final auth = make(api);
      await auth.signIn('o@example.test', 'pw');
      expect(auth.phase, AuthPhase.mfaRequired);
      expect(auth.allowsBackupCode, isTrue);
      expect(auth.profile, isNull, reason: 'no profile before MFA is complete');

      await auth.submitMfa(code: '123456');
      expect(api.mfaCodes, ['123456']);
      expect(auth.phase, AuthPhase.signedIn);
    });

    test('wrong MFA code keeps the MFA step and reports the error', () async {
      final api = FakeApi(loginResult: MfaRequired(mfaToken: 'm' * 30, methods: ['totp']));
      api.mfaErrors.add(ApiException(status: 401, code: ApiCodes.mfaInvalidCode, message: 'x'));
      final auth = make(api);
      await auth.signIn('o@example.test', 'pw');
      await auth.submitMfa(code: '000000');
      expect(auth.phase, AuthPhase.mfaRequired);
      expect(auth.error!.code, ApiCodes.mfaInvalidCode);
      expect(auth.busy, isFalse);
    });

    test('expired MFA token sends the user back to the start', () async {
      final api = FakeApi(loginResult: MfaRequired(mfaToken: 'm' * 30, methods: ['totp']));
      api.mfaErrors.add(ApiException(status: 401, code: 'invalid_token', message: 'expired'));
      final auth = make(api);
      await auth.signIn('o@example.test', 'pw');
      await auth.submitMfa(code: '111111');
      expect(auth.phase, AuthPhase.signedOut);
    });

    test('wrong password stays signed out with the error', () async {
      final api = FakeApi();
      api.loginErrors.add(ApiException(status: 401, code: ApiCodes.invalidCredentials, message: 'x'));
      final auth = make(api);
      await auth.bootstrap(); // as the app does at start-up: no stored session -> signed out
      await auth.signIn('o@example.test', 'bad');
      expect(auth.phase, AuthPhase.signedOut);
      expect(auth.error!.code, ApiCodes.invalidCredentials);
    });

    test('MFA enrolment required is reported as an access issue, not an error', () async {
      final api = FakeApi(loginResult: const MfaEnrollmentRequired());
      final auth = make(api);
      await auth.signIn('o@example.test', 'pw');
      expect(auth.phase, AuthPhase.signedOut);
      expect(auth.issue, AccessIssue.mfaEnrollmentRequired);
    });

    test('staff app refuses an account that belongs to no restaurant, and signs it out of the server', () async {
      final api = FakeApi(loginResult: FakeApi.session(memberships: []), profile: FakeApi.profileOf(memberships: [], permissions: []));
      final store = MemoryTokenStore();
      final auth = make(api, store: store);
      await auth.signIn('c@example.test', 'pw');
      expect(auth.phase, AuthPhase.signedOut);
      expect(auth.issue, AccessIssue.notAMember);
      expect(await store.read(), isNull, reason: 'tokens are removed');
      expect(api.lastLogoutToken, 'at-1', reason: 'server session is revoked');
    });

    test('customer app accepts an account without a restaurant', () async {
      final api = FakeApi(loginResult: FakeApi.session(memberships: []), profile: FakeApi.profileOf(memberships: [], permissions: []));
      final auth = make(api, access: AppAccess.customer);
      await auth.signIn('c@example.test', 'pw');
      expect(auth.phase, AuthPhase.signedIn);
    });

    test('ignores a second sign-in while one is running', () async {
      final api = FakeApi();
      final auth = make(api);
      final a = auth.signIn('o@example.test', 'pw');
      final b = auth.signIn('o@example.test', 'pw');
      await Future.wait([a, b]);
      expect(api.loginEmails.length, 1);
    });
  });

  group('start-up', () {
    test('no stored tokens -> signed out', () async {
      final auth = make(FakeApi());
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.signedOut);
    });

    test('valid stored session -> signed in without asking for a password', () async {
      final store = MemoryTokenStore();
      await store.write(const TokenPair(accessToken: 'at-1', refreshToken: 'rt-1'));
      final auth = make(FakeApi(), store: store);
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.signedIn);
    });

    test('expired access token is refreshed once and the new tokens are stored', () async {
      final api = FakeApi()..onRefresh = (rt) => FakeApi.session(at: 'at-2', rt: 'rt-2');
      final store = MemoryTokenStore();
      await store.write(const TokenPair(accessToken: 'stale', refreshToken: 'rt-1'));
      final auth = make(api, store: store);
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.signedIn);
      expect(api.refreshCalls, 1);
      expect((await store.read())!.refreshToken, 'rt-2');
    });

    test('rejected refresh token -> signed out and tokens cleared', () async {
      final api = FakeApi(); // refresh throws 401
      final store = MemoryTokenStore();
      await store.write(const TokenPair(accessToken: 'stale', refreshToken: 'rt-old'));
      final auth = make(api, store: store);
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.signedOut);
      expect(await store.read(), isNull);
    });

    test('offline at start-up keeps the tokens and offers a retry', () async {
      final api = FakeApi()..offline = true;
      final store = MemoryTokenStore();
      await store.write(const TokenPair(accessToken: 'at-1', refreshToken: 'rt-1'));
      final auth = make(api, store: store);
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.unreachable);
      expect(await store.read(), isNotNull);

      api.offline = false;
      await auth.bootstrap();
      expect(auth.phase, AuthPhase.signedIn);
    });
  });

  group('refresh', () {
    test('concurrent 401s share one refresh request (refresh tokens are single-use)', () async {
      final api = FakeApi()
        ..refreshDelay = const Duration(milliseconds: 20)
        ..onRefresh = (rt) => FakeApi.session(at: 'at-2', rt: 'rt-2');
      final store = MemoryTokenStore();
      await store.write(const TokenPair(accessToken: 'stale', refreshToken: 'rt-1'));
      final auth = make(api, store: store);
      await auth.bootstrap(); // uses 1 refresh
      expect(api.refreshCalls, 1);

      // Expire the current access token, then fire three calls at once.
      api.validAccess
        ..clear()
        ..add('at-3');
      api.onRefresh = (rt) => FakeApi.session(at: 'at-3', rt: 'rt-3');
      final results = await Future.wait([
        auth.authed((t) => api.countItems(t, '/branches')),
        auth.authed((t) => api.countItems(t, '/staff')),
        auth.authed((t) => api.countItems(t, '/branches')),
      ]);
      expect(results, [2, 5, 2]);
      expect(api.refreshCalls, 2, reason: 'one refresh for bootstrap + one shared by the three calls');
      expect(auth.debugTokens!.refreshToken, 'rt-3');
    });

    test('a failed refresh signs the user out', () async {
      final api = FakeApi();
      final store = MemoryTokenStore();
      final auth = make(api, store: store);
      await auth.signIn('o@example.test', 'pw');
      api.validAccess.clear();
      final r = await auth.authed((t) => api.countItems(t, '/branches'));
      expect(r, isNull);
      expect(auth.phase, AuthPhase.signedOut);
      expect(await store.read(), isNull);
    });

    test('non-401 errors are passed through, not retried', () async {
      final api = FakeApi()..countFailure = ApiException(status: 500, code: 'internal_error', message: 'boom');
      final auth = make(api);
      await auth.signIn('o@example.test', 'pw');
      await expectLater(auth.authed((t) => api.countItems(t, '/branches')), throwsA(isA<ApiException>()));
      expect(api.refreshCalls, 0);
    });
  });

  group('sign out', () {
    test('clears tokens and tells the server', () async {
      final api = FakeApi();
      final store = MemoryTokenStore();
      final auth = make(api, store: store);
      await auth.signIn('o@example.test', 'pw');
      await auth.signOut();
      expect(auth.phase, AuthPhase.signedOut);
      expect(auth.profile, isNull);
      expect(await store.read(), isNull);
      expect(api.lastLogoutToken, 'at-1');
    });
  });

  group('response parsing', () {
    test('rejects a response with a missing field instead of building a half-empty object', () {
      expect(() => LoginOutcome.fromJson({'status': 'AUTHENTICATED', 'accessToken': 'a'}), throwsA(isA<ApiException>()));
      expect(() => LoginOutcome.fromJson({'status': 'SOMETHING_NEW'}), throwsA(isA<ApiException>()));
      expect(() => Profile.fromJson('nope'), throwsA(isA<ApiException>()));
    });

    test('parses MFA_REQUIRED', () {
      final o = LoginOutcome.fromJson({'status': 'MFA_REQUIRED', 'mfaToken': 'x' * 30, 'methods': ['totp']});
      expect(o, isA<MfaRequired>());
      expect((o as MfaRequired).allowsBackupCode, isFalse);
    });
  });
}
