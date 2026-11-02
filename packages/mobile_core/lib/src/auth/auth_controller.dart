import 'dart:async';

import 'package:flutter/foundation.dart';

import 'auth_models.dart';
import 'cafe_api.dart';
import 'token_store.dart';

enum AuthPhase {
  /// Reading stored tokens / validating them with the server.
  booting,

  /// No valid session.
  signedOut,

  /// Password accepted, waiting for the authenticator code.
  mfaRequired,

  /// Signed in and allowed to use this app.
  signedIn,

  /// Stored session exists but the server could not be reached; the tokens are kept so a retry can work.
  unreachable,
}

/// Which app this is. Decides who may sign in (same rule as the web shells).
enum AppAccess {
  /// Restaurant staff app: needs at least one restaurant membership.
  restaurant,

  /// Customer app: any account.
  customer,
}

/// Why a correct password still did not give access.
enum AccessIssue { notAMember, mfaEnrollmentRequired }

class AuthController extends ChangeNotifier {
  AuthController({
    required this.api,
    required this.store,
    required this.access,
    this.deviceLabel = 'Android app',
  });

  final CafeApi api;
  final TokenStore store;
  final AppAccess access;
  final String deviceLabel;

  AuthPhase _phase = AuthPhase.booting;
  Profile? _profile;
  String? _mfaToken;
  bool _allowsBackupCode = false;
  bool _busy = false;
  ApiException? _error;
  AccessIssue? _issue;
  TokenPair? _tokens;
  Future<TokenPair?>? _refreshing;

  AuthPhase get phase => _phase;
  Profile? get profile => _profile;
  bool get busy => _busy;
  bool get allowsBackupCode => _allowsBackupCode;

  /// Last failed action (cleared when the next action starts).
  ApiException? get error => _error;
  AccessIssue? get issue => _issue;

  void _set(AuthPhase p) {
    _phase = p;
    notifyListeners();
  }

  void clearError() {
    if (_error == null && _issue == null) return;
    _error = null;
    _issue = null;
    notifyListeners();
  }

  /// Called once at start-up: restores a stored session if the server still accepts it.
  Future<void> bootstrap() async {
    _set(AuthPhase.booting);
    final stored = await store.read();
    if (stored == null) {
      _set(AuthPhase.signedOut);
      return;
    }
    _tokens = stored;
    try {
      final profile = await authed((t) => api.me(t));
      if (profile == null) {
        _set(AuthPhase.signedOut);
        return;
      }
      if (!_isAllowed(profile)) {
        await _dropSession(serverLogout: true);
        _issue = AccessIssue.notAMember;
        _set(AuthPhase.signedOut);
        return;
      }
      _profile = profile;
      _set(AuthPhase.signedIn);
    } on ApiException catch (e) {
      if (e.isNetwork) {
        _error = e;
        _set(AuthPhase.unreachable);
      } else {
        await store.clear();
        _tokens = null;
        _set(AuthPhase.signedOut);
      }
    }
  }

  bool _isAllowed(Profile p) => access == AppAccess.customer || p.memberships.isNotEmpty;

  Future<void> signIn(String email, String password) async {
    if (_busy) return;
    _begin();
    try {
      final outcome = await api.login(email: email.trim(), password: password, deviceLabel: deviceLabel);
      switch (outcome) {
        case Authenticated():
          await _finish(outcome);
        case MfaRequired():
          _mfaToken = outcome.mfaToken;
          _allowsBackupCode = outcome.allowsBackupCode;
          _busy = false;
          _set(AuthPhase.mfaRequired);
        case MfaEnrollmentRequired():
          _issue = AccessIssue.mfaEnrollmentRequired;
          _busy = false;
          _set(AuthPhase.signedOut);
      }
    } on ApiException catch (e) {
      _fail(e);
    }
  }

  Future<void> submitMfa({String? code, String? backupCode}) async {
    final token = _mfaToken;
    if (_busy || token == null) return;
    _begin();
    try {
      final auth = await api.verifyMfa(mfaToken: token, code: code, backupCode: backupCode, deviceLabel: deviceLabel);
      await _finish(auth);
    } on ApiException catch (e) {
      // An expired/invalid MFA token means the whole sign-in must start again.
      if (e.status == 401 && e.code != ApiCodes.mfaInvalidCode) {
        _mfaToken = null;
        _fail(e, next: AuthPhase.signedOut);
      } else {
        _fail(e);
      }
    }
  }

  void cancelMfa() {
    _mfaToken = null;
    _error = null;
    _set(AuthPhase.signedOut);
  }

  Future<void> signOut() async {
    await _dropSession(serverLogout: true);
    _set(AuthPhase.signedOut);
  }

  void _begin() {
    _busy = true;
    _error = null;
    _issue = null;
    notifyListeners();
  }

  void _fail(ApiException e, {AuthPhase? next}) {
    _busy = false;
    _error = e;
    if (next != null) {
      _phase = next;
    }
    notifyListeners();
  }

  Future<void> _finish(Authenticated auth) async {
    final pair = TokenPair(accessToken: auth.accessToken, refreshToken: auth.refreshToken);
    _tokens = pair;
    await store.write(pair);
    final profile = await api.me(pair.accessToken);
    if (!_isAllowed(profile)) {
      await _dropSession(serverLogout: true);
      _issue = AccessIssue.notAMember;
      _busy = false;
      _set(AuthPhase.signedOut);
      return;
    }
    _profile = profile;
    _mfaToken = null;
    _busy = false;
    _set(AuthPhase.signedIn);
  }

  Future<void> _dropSession({required bool serverLogout}) async {
    final t = _tokens;
    _tokens = null;
    _profile = null;
    _mfaToken = null;
    await store.clear();
    if (serverLogout && t != null) {
      try {
        await api.logout(t.accessToken);
      } on ApiException {
        // Already signed out locally; the server session expires on its own.
      }
    }
  }

  /// Runs [call] with the current access token. On 401 the session is refreshed once and the
  /// call is retried once. Refresh tokens are single-use on the server (reuse detection), so
  /// concurrent 401s share one refresh request instead of racing each other.
  Future<T?> authed<T>(Future<T> Function(String accessToken) call) async {
    final first = _tokens;
    if (first == null) return null;
    try {
      return await call(first.accessToken);
    } on ApiException catch (e) {
      if (!e.isUnauthorized) rethrow;
    }
    final fresh = await _refreshOnce(first);
    if (fresh == null) {
      await _expire();
      return null;
    }
    return call(fresh.accessToken);
  }

  Future<TokenPair?> _refreshOnce(TokenPair stale) {
    // A refresh that already produced newer tokens than the ones that just failed: use them.
    final current = _tokens;
    if (current != null && current.refreshToken != stale.refreshToken) return Future.value(current);
    return _refreshing ??= _doRefresh(stale).whenComplete(() => _refreshing = null);
  }

  Future<TokenPair?> _doRefresh(TokenPair stale) async {
    try {
      final auth = await api.refresh(stale.refreshToken);
      final pair = TokenPair(accessToken: auth.accessToken, refreshToken: auth.refreshToken);
      _tokens = pair;
      await store.write(pair);
      return pair;
    } on ApiException catch (e) {
      if (e.isNetwork) rethrow; // keep the tokens: the server may simply be unreachable
      return null;
    }
  }

  Future<void> _expire() async {
    _tokens = null;
    _profile = null;
    await store.clear();
    _set(AuthPhase.signedOut);
  }

  @visibleForTesting
  TokenPair? get debugTokens => _tokens;
}
