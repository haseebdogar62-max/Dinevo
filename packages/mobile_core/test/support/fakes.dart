import 'package:cafeos_mobile_core/mobile_core.dart';

/// Scriptable fake of the API for tests. It records calls so tests can assert what was sent.
/// This is a test double, not app code: nothing in lib/ imports it.
class FakeApi implements CafeApi {
  FakeApi({this.loginResult, this.profile});

  LoginOutcome? loginResult;
  Profile? profile;

  /// Next errors to throw, consumed in order.
  final List<ApiException> loginErrors = [];
  final List<ApiException> mfaErrors = [];

  /// Access tokens that `me()` / `countItems()` accept. Anything else is a 401.
  final Set<String> validAccess = {'at-1'};
  int refreshCalls = 0;
  int meCalls = 0;
  final List<String> loginEmails = [];
  final List<String> mfaCodes = [];
  final Map<String, int> counts = {'/branches': 2, '/staff': 5};
  Object? countFailure;
  String? lastLogoutToken;
  Authenticated Function(String refreshToken)? onRefresh;
  Duration refreshDelay = Duration.zero;
  bool offline = false;

  static Authenticated session({String at = 'at-1', String rt = 'rt-1', List<Membership>? memberships}) => Authenticated(
        accessToken: at,
        refreshToken: rt,
        expiresInSeconds: 900,
        activeTenantId: 't1',
        memberships: memberships ?? [member()],
      );

  static Membership member({String role = 'OWNER'}) =>
      Membership(tenantId: 't1', tenantName: 'Test Cafe', tenantSlug: 'test-cafe', membershipId: 'm1', roleCodes: [role]);

  static Profile profileOf({List<Membership>? memberships, List<String> permissions = const ['branches:read', 'staff:read']}) => Profile(
        id: 'u1',
        email: 'owner@example.test',
        displayName: 'Owner One',
        locale: 'en',
        mfaEnabled: true,
        platformRole: null,
        memberships: memberships ?? [member()],
        permissions: permissions,
        activeTenantId: memberships != null && memberships.isEmpty ? null : 't1',
      );

  ApiException _unauthorized() => ApiException(status: 401, code: 'unauthenticated', message: 'expired');

  @override
  Future<LoginOutcome> login({required String email, required String password, String? deviceLabel}) async {
    if (offline) throw ApiException.network('offline');
    loginEmails.add(email);
    if (loginErrors.isNotEmpty) throw loginErrors.removeAt(0);
    return loginResult ?? session();
  }

  @override
  Future<Authenticated> verifyMfa({required String mfaToken, String? code, String? backupCode, String? deviceLabel}) async {
    mfaCodes.add(code ?? backupCode ?? '');
    if (mfaErrors.isNotEmpty) throw mfaErrors.removeAt(0);
    return session();
  }

  @override
  Future<Authenticated> refresh(String refreshToken) async {
    refreshCalls++;
    if (offline) throw ApiException.network('offline');
    if (refreshDelay != Duration.zero) await Future<void>.delayed(refreshDelay);
    final make = onRefresh;
    if (make == null) throw ApiException(status: 401, code: 'invalid_refresh_token', message: 'no');
    final a = make(refreshToken);
    validAccess.add(a.accessToken);
    return a;
  }

  @override
  Future<Profile> me(String accessToken) async {
    meCalls++;
    if (offline) throw ApiException.network('offline');
    if (!validAccess.contains(accessToken)) throw _unauthorized();
    return profile ?? profileOf();
  }

  @override
  Future<int> countItems(String accessToken, String path) async {
    if (!validAccess.contains(accessToken)) throw _unauthorized();
    final f = countFailure;
    if (f != null) throw f;
    return counts[path] ?? (throw ApiException(status: 404, code: 'not_found', message: path));
  }

  @override
  Future<void> register({required String email, required String password, required String displayName, String? locale}) async {}

  @override
  Future<void> logout(String accessToken) async {
    lastLogoutToken = accessToken;
  }
}
