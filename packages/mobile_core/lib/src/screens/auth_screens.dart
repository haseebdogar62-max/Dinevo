import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../auth/auth_controller.dart';
import '../auth/cafe_api.dart';
import '../auth/auth_models.dart';
import '../components/cafe_button.dart';
import '../components/cafe_fields.dart';
import '../components/cafe_language_toggle.dart';
import '../components/cafe_surfaces.dart';
import '../components/fade_slide_in.dart';
import '../l10n/strings.dart';
import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';
import 'welcome_art.dart';

final RegExp _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

/// Round brand mark (no third-party logo): gradient disc with a cup.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 88, this.gradient = CafeGradients.brand});

  final double size;
  final CafeGradientStyle gradient;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'CafeOS',
      image: true,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, gradient: gradient.button),
        child: Icon(Icons.local_cafe_rounded, size: size * 0.5, color: gradient.buttonLabel),
      ),
    );
  }
}

/// Splash: logo scales and fades in, then holds. Under reduced motion it is a 100 ms fade.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key, required this.title, this.gradient = CafeGradients.brand});

  final String title;
  final CafeGradientStyle gradient;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(vsync: this);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _ctl.duration = CafeMotion.duration(context, CafeDurations.emphasizedLong);
    unawaited(_ctl.forward());
  }

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = CafeMotion.reduced(context);
    final t = CurvedAnimation(parent: _ctl, curve: CafeCurves.emphasized);
    final s = CafeStrings.of(context);
    return Scaffold(
      body: Center(
        child: FadeTransition(
          opacity: t,
          child: ScaleTransition(
            scale: reduced ? const AlwaysStoppedAnimation<double>(1) : Tween<double>(begin: 0.8, end: 1).animate(t),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                BrandMark(size: 104, gradient: widget.gradient),
                const SizedBox(height: CafeSpace.x20),
                Text(widget.title, style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: CafeSpace.x32),
                Semantics(
                  label: s.t('booting.label'),
                  child: const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.4)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Page extends StatelessWidget {
  const _Page({required this.children, this.onBack});

  final List<Widget> children;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    // English | اردو switch: in the app bar when there is one, otherwise at the top of the page.
    final language = CafeLanguageToggle.fromScope(context);
    return Scaffold(
      appBar: onBack == null
          ? null
          : AppBar(
              leading: IconButton(
                tooltip: s.t('action.back'),
                icon: const BackButtonIcon(),
                onPressed: onBack,
              ),
              actions: [
                if (language != null) Padding(padding: const EdgeInsetsDirectional.only(end: CafeSpace.x16), child: Center(child: language)),
              ],
            ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: ListView(
              padding: const EdgeInsets.all(CafeSpace.x24),
              children: [
                if (onBack == null && language != null) Align(alignment: AlignmentDirectional.centerEnd, child: language),
                ...children,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class InlineNotice extends StatelessWidget {
  const InlineNotice({super.key, required this.message, this.error = true});

  final String message;
  final bool error;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final fg = error ? c.statusFg(CafeStatus.cancelled) : c.statusFg(CafeStatus.completed);
    final bg = error ? c.statusBg(CafeStatus.cancelled) : c.statusBg(CafeStatus.completed);
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsets.all(CafeSpace.x16),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(CafeRadius.md)),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(error ? Icons.error_outline : Icons.check_circle_outline, color: fg, size: 22),
            const SizedBox(width: CafeSpace.x12),
            Expanded(child: Text(message, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: fg))),
          ],
        ),
      ),
    );
  }
}

/// First screen of the signed-out apps (design "B - Steam"): language switch, the animated cup,
/// name, tagline, one short sentence, and the two actions pinned to the bottom.
/// Under "Remove animations" everything appears at once.
class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({
    super.key,
    required this.access,
    required this.title,
    required this.tagline,
    required this.onSignIn,
    this.onCreateAccount,
    this.notice,
  });

  final AppAccess access;
  final String title;
  final String tagline;
  final VoidCallback onSignIn;
  final VoidCallback? onCreateAccount;
  final String? notice;

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    final c = context.cafe;
    final body = access == AppAccess.customer ? s.t('welcome.body.customer') : s.t('welcome.body.restaurant');
    final language = CafeLanguageToggle.fromScope(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: LayoutBuilder(
              builder: (context, box) {
                // The picture shrinks on short or narrow phones instead of pushing the buttons off screen.
                final art = math.max(160.0, math.min(300.0, math.min(box.maxWidth * 0.74, box.maxHeight * 0.34)));
                return CustomScrollView(
                  slivers: [
                    SliverFillRemaining(
                      hasScrollBody: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(CafeSpace.x24, CafeSpace.x8, CafeSpace.x24, CafeSpace.x32),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (language != null) Align(alignment: AlignmentDirectional.centerEnd, child: language),
                            const SizedBox(height: CafeSpace.x16),
                            Center(child: WelcomeArt(size: art, semanticLabel: s.t('welcome.art'))),
                            const SizedBox(height: CafeSpace.x24),
                            FadeSlideIn(
                              delay: const Duration(milliseconds: 800),
                              child: Text(title, style: theme.textTheme.headlineMedium, textAlign: TextAlign.center),
                            ),
                            const SizedBox(height: CafeSpace.x8),
                            FadeSlideIn(
                              delay: const Duration(milliseconds: 950),
                              child: Text(
                                tagline,
                                style: theme.textTheme.titleSmall?.copyWith(color: c.moduleInk(CafeModule.dashboard), fontWeight: CafeType.bold),
                                textAlign: TextAlign.center,
                              ),
                            ),
                            const SizedBox(height: CafeSpace.x16),
                            FadeSlideIn(
                              delay: const Duration(milliseconds: 1100),
                              child: Text(body, style: theme.textTheme.bodyMedium?.copyWith(color: c.textSecondary), textAlign: TextAlign.center),
                            ),
                            if (notice != null) ...[
                              const SizedBox(height: CafeSpace.x16),
                              InlineNotice(message: notice!),
                            ],
                            const Spacer(),
                            const SizedBox(height: CafeSpace.x24),
                            FadeSlideIn(
                              delay: const Duration(milliseconds: 1250),
                              child: CafeButton(intent: CafeIntent.dashboard, label: s.t('action.sign_in'), icon: Icons.login_rounded, onPressed: onSignIn, expand: true),
                            ),
                            if (onCreateAccount != null) ...[
                              const SizedBox(height: CafeSpace.x12),
                              FadeSlideIn(
                                delay: const Duration(milliseconds: 1350),
                                child: CafeSecondaryButton(label: s.t('action.create_account'), icon: Icons.person_add_alt_1_outlined, onPressed: onCreateAccount, expand: true),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.auth, required this.onBack});

  final AuthController auth;
  final VoidCallback onBack;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _emailError;
  String? _passwordError;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _submit() {
    final s = CafeStrings.of(context);
    final emailOk = _emailRe.hasMatch(_email.text.trim());
    final passOk = _password.text.isNotEmpty;
    setState(() {
      _emailError = emailOk ? null : s.t('validation.email');
      _passwordError = passOk ? null : s.t('validation.password_required');
    });
    if (emailOk && passOk) unawaited(widget.auth.signIn(_email.text, _password.text));
  }

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        final err = widget.auth.error;
        return _Page(
          onBack: widget.auth.busy ? null : widget.onBack,
          children: [
            FadeSlideIn(child: Text(s.t('login.title'), style: theme.textTheme.headlineMedium)),
            const SizedBox(height: CafeSpace.x4),
            Text(s.t('login.subtitle'), style: theme.textTheme.bodyMedium?.copyWith(color: context.cafe.textSecondary)),
            const SizedBox(height: CafeSpace.x24),
            if (err != null) ...[InlineNotice(message: s.errorFor(err)), const SizedBox(height: CafeSpace.x16)],
            CafeTextField(
              key: const ValueKey('login-email'),
              label: s.t('field.email'),
              controller: _email,
              error: _emailError,
              keyboardType: TextInputType.emailAddress,
              autofillHints: const [AutofillHints.username, AutofillHints.email],
              textInputAction: TextInputAction.next,
              enabled: !widget.auth.busy,
            ),
            const SizedBox(height: CafeSpace.x16),
            CafeTextField(
              key: const ValueKey('login-password'),
              label: s.t('field.password'),
              controller: _password,
              error: _passwordError,
              obscure: true,
              showLabel: s.t('action.show'),
              hideLabel: s.t('action.hide'),
              autofillHints: const [AutofillHints.password],
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => _submit(),
              enabled: !widget.auth.busy,
            ),
            const SizedBox(height: CafeSpace.x24),
            CafeButton(
              intent: CafeIntent.dashboard,
              label: s.t('action.sign_in'),
              icon: Icons.lock_open_rounded,
              loading: widget.auth.busy,
              onPressed: _submit,
              expand: true,
            ),
          ],
        );
      },
    );
  }
}

class MfaScreen extends StatefulWidget {
  const MfaScreen({super.key, required this.auth});

  final AuthController auth;

  @override
  State<MfaScreen> createState() => _MfaScreenState();
}

class _MfaScreenState extends State<MfaScreen> {
  final _otpKey = GlobalKey<CafeOtpFieldState>();
  final _backup = TextEditingController();
  bool _useBackup = false;
  String? _backupError;

  @override
  void dispose() {
    _backup.dispose();
    super.dispose();
  }

  Future<void> _submitCode(String code) async {
    await widget.auth.submitMfa(code: code);
    // After a wrong code the boxes are emptied so the next code can be typed straight away.
    if (widget.auth.error != null) _otpKey.currentState?.clear();
  }

  void _submitBackup() {
    final s = CafeStrings.of(context);
    final v = _backup.text.trim();
    setState(() => _backupError = v.length >= 8 ? null : s.t('validation.backup'));
    if (v.length >= 8) unawaited(widget.auth.submitMfa(backupCode: v));
  }

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        final err = widget.auth.error;
        return _Page(
          onBack: widget.auth.busy ? null : widget.auth.cancelMfa,
          children: [
            FadeSlideIn(child: Text(s.t('mfa.title'), style: theme.textTheme.headlineMedium)),
            const SizedBox(height: CafeSpace.x4),
            Text(s.t('mfa.subtitle'), style: theme.textTheme.bodyMedium?.copyWith(color: context.cafe.textSecondary)),
            const SizedBox(height: CafeSpace.x24),
            if (err != null) ...[InlineNotice(message: s.errorFor(err)), const SizedBox(height: CafeSpace.x16)],
            if (_useBackup) ...[
              CafeTextField(
                key: const ValueKey('mfa-backup-code'),
                label: s.t('field.backup_code'),
                controller: _backup,
                error: _backupError,
                autofocus: true,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _submitBackup(),
                enabled: !widget.auth.busy,
              ),
              const SizedBox(height: CafeSpace.x24),
              CafeButton(intent: CafeIntent.dashboard, label: s.t('action.verify'), loading: widget.auth.busy, onPressed: _submitBackup, expand: true),
            ] else
              CafeOtpField(
                key: _otpKey,
                label: s.t('field.code'),
                onCompleted: (code) => unawaited(_submitCode(code)),
                enabled: !widget.auth.busy,
              ),
            if (widget.auth.allowsBackupCode) ...[
              const SizedBox(height: CafeSpace.x16),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton(
                  onPressed: widget.auth.busy ? null : () => setState(() => _useBackup = !_useBackup),
                  child: Text(_useBackup ? s.t('mfa.use_code') : s.t('mfa.use_backup')),
                ),
              ),
            ],
            if (widget.auth.busy && !_useBackup) ...[
              const SizedBox(height: CafeSpace.x16),
              const Center(child: SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.4))),
            ],
          ],
        );
      },
    );
  }
}

/// Customer registration (real `POST /auth/register`; the account must verify its email before sign-in).
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key, required this.api, required this.locale, required this.onBack});

  final CafeApi api;
  final String locale;
  final VoidCallback onBack;

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _nameError, _emailError, _passwordError;
  ApiException? _error;
  bool _busy = false;
  bool _done = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final s = CafeStrings.of(context);
    final nameOk = _name.text.trim().length >= 2;
    final emailOk = _emailRe.hasMatch(_email.text.trim());
    final passOk = _password.text.length >= 12;
    setState(() {
      _nameError = nameOk ? null : s.t('validation.name');
      _emailError = emailOk ? null : s.t('validation.email');
      _passwordError = passOk ? null : s.t('validation.password_new');
      _error = null;
    });
    if (!(nameOk && emailOk && passOk)) return;
    setState(() => _busy = true);
    try {
      await widget.api.register(email: _email.text.trim(), password: _password.text, displayName: _name.text.trim(), locale: widget.locale);
      if (mounted) setState(() => _done = true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    if (_done) {
      return _Page(
        onBack: widget.onBack,
        children: [
          const SizedBox(height: CafeSpace.x32),
          const Center(child: SuccessCheck()),
          const SizedBox(height: CafeSpace.x24),
          InlineNotice(message: s.t('register.done'), error: false),
          const SizedBox(height: CafeSpace.x24),
          CafeButton(intent: CafeIntent.dashboard, label: s.t('action.sign_in'), onPressed: widget.onBack, expand: true),
        ],
      );
    }
    return _Page(
      onBack: _busy ? null : widget.onBack,
      children: [
        FadeSlideIn(child: Text(s.t('register.title'), style: theme.textTheme.headlineMedium)),
        const SizedBox(height: CafeSpace.x24),
        if (_error != null) ...[InlineNotice(message: s.errorFor(_error!)), const SizedBox(height: CafeSpace.x16)],
        CafeTextField(key: const ValueKey('register-name'), label: s.t('field.name'), controller: _name, error: _nameError, textInputAction: TextInputAction.next, autofillHints: const [AutofillHints.name], enabled: !_busy),
        const SizedBox(height: CafeSpace.x16),
        CafeTextField(key: const ValueKey('register-email'), label: s.t('field.email'), controller: _email, error: _emailError, keyboardType: TextInputType.emailAddress, textInputAction: TextInputAction.next, autofillHints: const [AutofillHints.email], enabled: !_busy),
        const SizedBox(height: CafeSpace.x16),
        CafeTextField(
          key: const ValueKey('register-password'),
          label: s.t('field.password'),
          controller: _password,
          error: _passwordError,
          obscure: true,
          showLabel: s.t('action.show'),
          hideLabel: s.t('action.hide'),
          autofillHints: const [AutofillHints.newPassword],
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => unawaited(_submit()),
          enabled: !_busy,
        ),
        const SizedBox(height: CafeSpace.x24),
        CafeButton(intent: CafeIntent.dashboard, label: s.t('action.create_account'), icon: Icons.person_add_alt_1_outlined, loading: _busy, onPressed: () => unawaited(_submit()), expand: true),
      ],
    );
  }
}

/// Shown when the server cannot be reached while restoring a saved session.
class UnreachableScreen extends StatelessWidget {
  const UnreachableScreen({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    return Scaffold(
      body: SafeArea(
        child: EmptyState(
          icon: Icons.cloud_off_outlined,
          title: s.t('unreachable.title'),
          message: s.t('unreachable.body'),
          action: CafeButton(intent: CafeIntent.dashboard, label: s.t('action.retry'), icon: Icons.refresh_rounded, onPressed: onRetry),
        ),
      ),
    );
  }
}
