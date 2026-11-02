import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'auth_models.dart';

/// The calls the mobile apps make. An interface so tests can use a fake without a network.
abstract interface class CafeApi {
  Future<LoginOutcome> login({required String email, required String password, String? deviceLabel});
  Future<Authenticated> verifyMfa({required String mfaToken, String? code, String? backupCode, String? deviceLabel});
  Future<Authenticated> refresh(String refreshToken);
  Future<Profile> me(String accessToken);

  /// Number of items in a list endpoint (`/branches`, `/staff`): real counts for the dashboard.
  Future<int> countItems(String accessToken, String path);

  Future<void> register({required String email, required String password, required String displayName, String? locale});
  Future<void> logout(String accessToken);
}

/// HTTP implementation. The base URL comes from build configuration (`--dart-define=CAFEOS_API_URL=...`),
/// never from source code.
class HttpCafeApi implements CafeApi {
  HttpCafeApi({required String baseUrl, http.Client? client, this.timeout = const Duration(seconds: 20)})
      : _base = baseUrl.replaceAll(RegExp(r'/+$'), ''),
        _client = client ?? http.Client();

  final String _base;
  final http.Client _client;
  final Duration timeout;

  Uri _uri(String path) => Uri.parse('$_base$path');

  Future<Object?> _send(String method, String path, {Object? body, String? token}) async {
    final headers = <String, String>{'accept': 'application/json'};
    if (token != null) headers['authorization'] = 'Bearer $token';
    if (body != null) headers['content-type'] = 'application/json';
    final req = http.Request(method, _uri(path))..headers.addAll(headers);
    if (body != null) req.body = jsonEncode(body);

    http.Response res;
    try {
      res = await http.Response.fromStream(await _client.send(req).timeout(timeout));
    } on TimeoutException {
      throw ApiException.network('The server did not answer in time.');
    } on http.ClientException catch (e) {
      throw ApiException.network(e.message);
    } on Exception catch (e) {
      throw ApiException.network(e.runtimeType.toString());
    }

    final text = utf8.decode(res.bodyBytes);
    Object? json;
    if (text.isNotEmpty) {
      try {
        json = jsonDecode(text);
      } on FormatException {
        if (res.statusCode >= 200 && res.statusCode < 300) throw ApiException.malformed('not json');
      }
    }

    if (res.statusCode >= 200 && res.statusCode < 300) return json;

    final problem = json is Map<String, dynamic> ? json : const <String, dynamic>{};
    final retry = int.tryParse(res.headers['retry-after'] ?? '');
    throw ApiException(
      status: res.statusCode,
      code: problem['code'] is String ? problem['code'] as String : 'http_${res.statusCode}',
      message: problem['detail'] is String
          ? problem['detail'] as String
          : (problem['title'] is String ? problem['title'] as String : 'Request failed (${res.statusCode})'),
      retryAfterSeconds: retry,
      requestId: problem['requestId'] is String ? problem['requestId'] as String : null,
    );
  }

  @override
  Future<LoginOutcome> login({required String email, required String password, String? deviceLabel}) async {
    final json = await _send('POST', '/auth/login', body: {
      'email': email,
      'password': password,
      if (deviceLabel != null) 'deviceLabel': deviceLabel,
    });
    return LoginOutcome.fromJson(json);
  }

  @override
  Future<Authenticated> verifyMfa({required String mfaToken, String? code, String? backupCode, String? deviceLabel}) async {
    assert((code != null) != (backupCode != null), 'Provide either code or backupCode');
    final json = await _send('POST', '/auth/mfa/verify', body: {
      'mfaToken': mfaToken,
      if (code != null) 'code': code,
      if (backupCode != null) 'backupCode': backupCode,
      if (deviceLabel != null) 'deviceLabel': deviceLabel,
    });
    return Authenticated.fromJson(asMap(json, 'mfa'));
  }

  @override
  Future<Authenticated> refresh(String refreshToken) async {
    final json = await _send('POST', '/auth/refresh', body: {'refreshToken': refreshToken});
    return Authenticated.fromJson(asMap(json, 'refresh'));
  }

  @override
  Future<Profile> me(String accessToken) async => Profile.fromJson(await _send('GET', '/me', token: accessToken));

  @override
  Future<int> countItems(String accessToken, String path) async {
    final m = asMap(await _send('GET', path, token: accessToken), path);
    return reqList(m, 'items').length;
  }

  @override
  Future<void> register({required String email, required String password, required String displayName, String? locale}) async {
    await _send('POST', '/auth/register', body: {
      'email': email,
      'password': password,
      'displayName': displayName,
      if (locale != null) 'locale': locale,
    });
  }

  @override
  Future<void> logout(String accessToken) async {
    await _send('POST', '/auth/logout', token: accessToken);
  }
}
