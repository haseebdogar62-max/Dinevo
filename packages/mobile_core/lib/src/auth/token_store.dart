import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'auth_models.dart';

/// Where the refresh/access tokens live between app launches.
abstract interface class TokenStore {
  Future<TokenPair?> read();
  Future<void> write(TokenPair pair);
  Future<void> clear();
}

/// Android Keystore-backed storage (flutter_secure_storage). Tokens are never written to
/// plain shared preferences, logs, or crash reports.
class SecureTokenStore implements TokenStore {
  SecureTokenStore({required this.app, FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  /// Namespace so that the admin and the customer app never read each other's tokens.
  final String app;
  final FlutterSecureStorage _storage;

  String get _at => 'cos_${app}_at';
  String get _rt => 'cos_${app}_rt';

  @override
  Future<TokenPair?> read() async {
    final at = await _storage.read(key: _at);
    final rt = await _storage.read(key: _rt);
    if (at == null || rt == null) return null;
    return TokenPair(accessToken: at, refreshToken: rt);
  }

  @override
  Future<void> write(TokenPair pair) async {
    await _storage.write(key: _at, value: pair.accessToken);
    await _storage.write(key: _rt, value: pair.refreshToken);
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _at);
    await _storage.delete(key: _rt);
  }
}

/// Non-secret UI preferences (theme mode, language) - separate keys, same storage engine.
class PrefsStore {
  PrefsStore({required this.app, FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage(),
        _mem = null;

  /// In-memory store for tests (no platform channel needed).
  PrefsStore.memory()
      : app = 'test',
        _storage = null,
        _mem = <String, String>{};

  final String app;
  final FlutterSecureStorage? _storage;
  final Map<String, String>? _mem;

  String _k(String key) => 'cos_${app}_pref_$key';

  Future<String?> get(String key) async => _mem != null ? _mem[_k(key)] : _storage!.read(key: _k(key));

  Future<void> set(String key, String value) async {
    if (_mem != null) {
      _mem[_k(key)] = value;
    } else {
      await _storage!.write(key: _k(key), value: value);
    }
  }
}

/// In-memory implementation for tests.
class MemoryTokenStore implements TokenStore {
  TokenPair? _pair;

  @override
  Future<TokenPair?> read() async => _pair;

  @override
  Future<void> write(TokenPair pair) async => _pair = pair;

  @override
  Future<void> clear() async => _pair = null;
}
