import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import '../auth/auth_controller.dart';
import '../auth/cafe_api.dart';
import '../auth/token_store.dart';
import '../components/cafe_language_toggle.dart';
import '../l10n/strings.dart';
import '../screens/auth_screens.dart';
import '../screens/home_screens.dart';
import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';
import 'app_settings.dart';

/// Everything that differs between the two Android apps. The rest is shared.
class CafeAppConfig {
  const CafeAppConfig({required this.appKey, required this.access, required this.gradient});

  /// Namespace for secure storage keys ("admin" / "customer").
  final String appKey;
  final AppAccess access;
  final CafeGradientStyle gradient;

  String title(CafeStrings s) => access == AppAccess.customer ? s.t('app.customer') : s.t('app.restaurant');
  String tagline(CafeStrings s) => access == AppAccess.customer ? s.t('tagline.customer') : s.t('tagline.restaurant');
}

/// API address from the build: `flutter run --dart-define=CAFEOS_API_URL=https://api.example.com/api/v1`.
/// There is deliberately no default - a missing value shows a clear configuration screen instead of
/// silently talking to the wrong server.
const String kApiUrlFromBuild = String.fromEnvironment('CAFEOS_API_URL');

class CafeApp extends StatefulWidget {
  const CafeApp({
    super.key,
    required this.config,
    this.apiBaseUrl = kApiUrlFromBuild,
    this.api,
    this.tokenStore,
    this.prefs,
    this.splashDuration,
  });

  final CafeAppConfig config;
  final String apiBaseUrl;

  /// Test seams. In the real apps these stay null and the production implementations are used.
  final CafeApi? api;
  final TokenStore? tokenStore;
  final PrefsStore? prefs;
  final Duration? splashDuration;

  @override
  State<CafeApp> createState() => _CafeAppState();
}

class _CafeAppState extends State<CafeApp> {
  late final CafeApi? _api = widget.api ?? (widget.apiBaseUrl.isEmpty ? null : HttpCafeApi(baseUrl: widget.apiBaseUrl));
  late final AppSettings _settings = AppSettings(prefs: widget.prefs ?? PrefsStore(app: widget.config.appKey));
  AuthController? _auth;
  bool _settingsLoaded = false;

  @override
  void initState() {
    super.initState();
    final api = _api;
    if (api != null) {
      _auth = AuthController(
        api: api,
        store: widget.tokenStore ?? SecureTokenStore(app: widget.config.appKey),
        access: widget.config.access,
      );
      unawaited(_auth!.bootstrap());
    }
    unawaited(_settings.load().whenComplete(() {
      if (mounted) setState(() => _settingsLoaded = true);
    }));
  }

  @override
  void dispose() {
    _auth?.dispose();
    _settings.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _settings,
      builder: (context, _) {
        final urdu = _settings.isUrdu;
        return MaterialApp(
          debugShowCheckedModeBanner: false,
          locale: _settings.locale,
          supportedLocales: const [Locale('en'), Locale('ur')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          themeMode: _settings.themeMode,
          theme: CafeTheme.light(urdu: urdu),
          darkTheme: CafeTheme.dark(urdu: urdu),
          onGenerateTitle: (ctx) => widget.config.title(CafeStrings.of(ctx)),
          builder: (context, child) => LanguageScope(settings: _settings, child: child ?? const SizedBox.shrink()),
          home: _auth == null
              ? const _ConfigMissing()
              : _Root(
                  config: widget.config,
                  auth: _auth!,
                  api: _api!,
                  settings: _settings,
                  ready: _settingsLoaded,
                  splashDuration: widget.splashDuration,
                ),
        );
      },
    );
  }
}

enum _SignedOutStep { welcome, login, register }

class _Root extends StatefulWidget {
  const _Root({required this.config, required this.auth, required this.api, required this.settings, required this.ready, this.splashDuration});

  final CafeAppConfig config;
  final AuthController auth;
  final CafeApi api;
  final AppSettings settings;
  final bool ready;
  final Duration? splashDuration;

  @override
  State<_Root> createState() => _RootState();
}

class _RootState extends State<_Root> {
  _SignedOutStep _step = _SignedOutStep.welcome;
  bool _splashDone = false;
  bool _timerStarted = false;
  Timer? _splashTimer;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_timerStarted) return;
    _timerStarted = true;
    // No fixed wait: a signed-out visitor goes straight to the animated welcome screen as soon as the
    // saved session has been checked. The logo splash only shows while a saved session is restored.
    final d = widget.splashDuration ?? Duration.zero;
    _splashTimer = Timer(d, () {
      if (mounted) setState(() => _splashDone = true);
    });
  }

  @override
  void dispose() {
    _splashTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final title = widget.config.title(s);

    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        final phase = widget.auth.phase;
        final Widget screen;
        final String key;

        if (!_splashDone || !widget.ready || phase == AuthPhase.booting) {
          key = 'splash';
          screen = SplashScreen(title: title, gradient: widget.config.gradient);
        } else {
          switch (phase) {
            case AuthPhase.booting:
              key = 'splash';
              screen = SplashScreen(title: title, gradient: widget.config.gradient);
            case AuthPhase.unreachable:
              key = 'unreachable';
              screen = UnreachableScreen(onRetry: () => unawaited(widget.auth.bootstrap()));
            case AuthPhase.mfaRequired:
              key = 'mfa';
              screen = MfaScreen(auth: widget.auth);
            case AuthPhase.signedIn:
              key = 'home';
              screen = widget.config.access == AppAccess.customer
                  ? CustomerHome(auth: widget.auth, settings: widget.settings)
                  : RestaurantHome(auth: widget.auth, api: widget.api, settings: widget.settings);
            case AuthPhase.signedOut:
              switch (_step) {
                case _SignedOutStep.welcome:
                  key = 'welcome';
                  screen = WelcomeScreen(
                    access: widget.config.access,
                    title: title,
                    tagline: widget.config.tagline(s),
                    notice: _issueText(s),
                    onSignIn: () {
                      widget.auth.clearError();
                      setState(() => _step = _SignedOutStep.login);
                    },
                    onCreateAccount: widget.config.access == AppAccess.customer
                        ? () => setState(() => _step = _SignedOutStep.register)
                        : null,
                  );
                case _SignedOutStep.login:
                  key = 'login';
                  screen = LoginScreen(
                    auth: widget.auth,
                    onBack: () {
                      widget.auth.clearError();
                      setState(() => _step = _SignedOutStep.welcome);
                    },
                  );
                case _SignedOutStep.register:
                  key = 'register';
                  screen = RegisterScreen(
                    api: widget.api,
                    locale: widget.settings.locale.languageCode,
                    onBack: () => setState(() => _step = _SignedOutStep.login),
                  );
              }
          }
        }

        // An access problem found after the password was accepted is shown on the welcome screen.
        if (phase == AuthPhase.signedOut && widget.auth.issue != null && _step == _SignedOutStep.login) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted && _step == _SignedOutStep.login) setState(() => _step = _SignedOutStep.welcome);
          });
        }

        return AnimatedSwitcher(
          // page-transition: 300 ms fade (100 ms under reduced motion).
          duration: CafeMotion.duration(context, CafeDurations.slow),
          switchInCurve: CafeCurves.standard,
          switchOutCurve: CafeCurves.standard,
          child: KeyedSubtree(key: ValueKey<String>(key), child: screen),
        );
      },
    );
  }

  String? _issueText(CafeStrings s) {
    switch (widget.auth.issue) {
      case AccessIssue.notAMember:
        return s.t('issue.not_a_member');
      case AccessIssue.mfaEnrollmentRequired:
        return s.t('issue.mfa_enrollment');
      case null:
        return null;
    }
  }
}

class _ConfigMissing extends StatelessWidget {
  const _ConfigMissing();

  @override
  Widget build(BuildContext context) {
    // Developer-facing, so intentionally English-only and plain.
    return const Scaffold(
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.all(CafeSpace.x24),
          child: Center(
            child: Text(
              'This build has no API address.\n\nRebuild with\n--dart-define=CAFEOS_API_URL=https://<your-api>/api/v1',
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    );
  }
}
