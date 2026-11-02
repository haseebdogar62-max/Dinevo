/// Typed views of the API responses the mobile apps use. They mirror the Zod response
/// schemas in packages/validation/src/responses.ts. A response that does not have the
/// expected shape throws [ApiException.malformed] instead of producing half-empty objects.
library;

/// Stable machine-readable codes of the API (packages/shared-types ERROR_CODES).
abstract final class ApiCodes {
  static const invalidCredentials = 'invalid_credentials';
  static const mfaInvalidCode = 'mfa_invalid_code';
  static const rateLimited = 'rate_limited';
  static const tenantSuspended = 'tenant_suspended';
  static const validationFailed = 'validation_failed';
  static const conflict = 'conflict';
  static const weakPassword = 'weak_password';
}

class ApiException implements Exception {
  ApiException({required this.status, required this.code, required this.message, this.retryAfterSeconds, this.requestId});

  /// HTTP status (0 = no response at all: offline, DNS, TLS, timeout).
  final int status;

  /// Machine-readable code from the problem+json body (for example `invalid_credentials`).
  final String code;
  final String message;
  final int? retryAfterSeconds;
  final String? requestId;

  bool get isNetwork => status == 0;
  bool get isUnauthorized => status == 401;
  bool get isRateLimited => status == 429;

  factory ApiException.network(String detail) => ApiException(status: 0, code: 'network_error', message: detail);
  factory ApiException.malformed(String what) => ApiException(status: 0, code: 'malformed_response', message: 'Unexpected response from server ($what)');

  @override
  String toString() => 'ApiException($status, $code, $message)';
}

Map<String, dynamic> asMap(Object? v, String what) {
  if (v is Map<String, dynamic>) return v;
  throw ApiException.malformed(what);
}

String reqString(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v is String) return v;
  throw ApiException.malformed(key);
}

String? optString(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v == null) return null;
  if (v is String) return v;
  throw ApiException.malformed(key);
}

bool reqBool(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v is bool) return v;
  throw ApiException.malformed(key);
}

int reqInt(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v is int) return v;
  if (v is double && v == v.roundToDouble()) return v.toInt();
  throw ApiException.malformed(key);
}

List<Object?> reqList(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v is List<Object?>) return v;
  throw ApiException.malformed(key);
}

class Membership {
  const Membership({required this.tenantId, required this.tenantName, required this.tenantSlug, required this.membershipId, required this.roleCodes});

  final String tenantId;
  final String tenantName;
  final String tenantSlug;
  final String membershipId;
  final List<String> roleCodes;

  factory Membership.fromJson(Object? json) {
    final m = asMap(json, 'membership');
    return Membership(
      tenantId: reqString(m, 'tenantId'),
      tenantName: reqString(m, 'tenantName'),
      tenantSlug: reqString(m, 'tenantSlug'),
      membershipId: reqString(m, 'membershipId'),
      roleCodes: reqList(m, 'roleCodes').map((e) => e is String ? e : throw ApiException.malformed('roleCodes')).toList(growable: false),
    );
  }
}

/// Result of `/auth/login` and `/auth/mfa/verify` / `/auth/refresh`.
sealed class LoginOutcome {
  const LoginOutcome();

  factory LoginOutcome.fromJson(Object? json) {
    final m = asMap(json, 'login');
    switch (reqString(m, 'status')) {
      case 'AUTHENTICATED':
        return Authenticated.fromJson(m);
      case 'MFA_REQUIRED':
        final methods = reqList(m, 'methods').whereType<String>().toList(growable: false);
        return MfaRequired(mfaToken: reqString(m, 'mfaToken'), methods: methods);
      case 'MFA_ENROLLMENT_REQUIRED':
        return const MfaEnrollmentRequired();
      default:
        throw ApiException.malformed('status');
    }
  }
}

class Authenticated extends LoginOutcome {
  const Authenticated({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresInSeconds,
    required this.activeTenantId,
    required this.memberships,
  });

  final String accessToken;
  final String refreshToken;
  final int expiresInSeconds;
  final String? activeTenantId;
  final List<Membership> memberships;

  factory Authenticated.fromJson(Map<String, dynamic> m) => Authenticated(
        accessToken: reqString(m, 'accessToken'),
        refreshToken: reqString(m, 'refreshToken'),
        expiresInSeconds: reqInt(m, 'expiresIn'),
        activeTenantId: optString(m, 'activeTenantId'),
        memberships: reqList(m, 'memberships').map(Membership.fromJson).toList(growable: false),
      );
}

class MfaRequired extends LoginOutcome {
  const MfaRequired({required this.mfaToken, required this.methods});

  final String mfaToken;
  final List<String> methods;
  bool get allowsBackupCode => methods.contains('backup_code');
}

/// The account must enrol an authenticator before it may sign in (Owners and Super Admins).
/// Enrolment needs a QR code / secret screen and is done on the web portal in Phase 1.
class MfaEnrollmentRequired extends LoginOutcome {
  const MfaEnrollmentRequired();
}

class Profile {
  const Profile({
    required this.id,
    required this.email,
    required this.displayName,
    required this.locale,
    required this.mfaEnabled,
    required this.platformRole,
    required this.memberships,
    required this.permissions,
    required this.activeTenantId,
  });

  final String id;
  final String email;
  final String displayName;
  final String locale;
  final bool mfaEnabled;
  final String? platformRole;
  final List<Membership> memberships;
  final List<String> permissions;
  final String? activeTenantId;

  bool can(String code) => permissions.contains(code);

  Membership? get activeMembership {
    for (final m in memberships) {
      if (m.tenantId == activeTenantId) return m;
    }
    return null;
  }

  factory Profile.fromJson(Object? json) {
    final m = asMap(json, 'me');
    final user = asMap(m['user'], 'user');
    final session = asMap(m['session'], 'session');
    return Profile(
      id: reqString(user, 'id'),
      email: reqString(user, 'email'),
      displayName: reqString(user, 'displayName'),
      locale: reqString(user, 'locale'),
      mfaEnabled: reqBool(user, 'mfaEnabled'),
      platformRole: optString(m, 'platformRole'),
      memberships: reqList(m, 'memberships').map(Membership.fromJson).toList(growable: false),
      permissions: reqList(m, 'permissions').whereType<String>().toList(growable: false),
      activeTenantId: optString(session, 'activeTenantId'),
    );
  }
}

class TokenPair {
  const TokenPair({required this.accessToken, required this.refreshToken});

  final String accessToken;
  final String refreshToken;
}
