import 'dart:async';

import 'package:flutter/material.dart';

import '../app/app_settings.dart';
import '../auth/auth_controller.dart';
import '../auth/auth_models.dart';
import '../auth/cafe_api.dart';
import '../components/cafe_button.dart';
import '../components/cafe_surfaces.dart';
import '../components/fade_slide_in.dart';
import '../l10n/strings.dart';
import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import 'auth_screens.dart';

String _title(String code) =>
    code.split(RegExp(r'[_\s]+')).where((p) => p.isNotEmpty).map((p) => p[0].toUpperCase() + p.substring(1).toLowerCase()).join(' ');

Future<void> showSettingsSheet(BuildContext context, {required AppSettings settings, required AuthController auth}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: context.cafe.overlay,
    builder: (ctx) => _SettingsSheet(settings: settings, auth: auth),
  );
}

class _SettingsSheet extends StatelessWidget {
  const _SettingsSheet({required this.settings, required this.auth});

  final AppSettings settings;
  final AuthController auth;

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: settings,
      builder: (context, _) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(CafeSpace.x24, 0, CafeSpace.x24, CafeSpace.x24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.t('settings.title'), style: theme.textTheme.titleLarge),
              const SizedBox(height: CafeSpace.x20),
              Text(s.t('settings.theme'), style: theme.textTheme.labelMedium),
              const SizedBox(height: CafeSpace.x8),
              SizedBox(
                width: double.infinity,
                child: SegmentedButton<ThemeMode>(
                  showSelectedIcon: true,
                  segments: [
                    ButtonSegment(value: ThemeMode.system, label: Text(s.t('settings.theme.system')), icon: const Icon(Icons.brightness_auto_outlined)),
                    ButtonSegment(value: ThemeMode.light, label: Text(s.t('settings.theme.light')), icon: const Icon(Icons.light_mode_outlined)),
                    ButtonSegment(value: ThemeMode.dark, label: Text(s.t('settings.theme.dark')), icon: const Icon(Icons.dark_mode_outlined)),
                  ],
                  selected: {settings.themeMode},
                  onSelectionChanged: (v) => unawaited(settings.setThemeMode(v.first)),
                ),
              ),
              const SizedBox(height: CafeSpace.x20),
              Text(s.t('settings.language'), style: theme.textTheme.labelMedium),
              const SizedBox(height: CafeSpace.x8),
              SizedBox(
                width: double.infinity,
                child: SegmentedButton<String>(
                  showSelectedIcon: true,
                  segments: const [
                    ButtonSegment(value: 'en', label: Text('English')),
                    ButtonSegment(value: 'ur', label: Text('اردو')),
                  ],
                  selected: {settings.locale.languageCode},
                  onSelectionChanged: (v) => unawaited(settings.setLanguage(v.first)),
                ),
              ),
              const SizedBox(height: CafeSpace.x24),
              CafeButton(
                intent: CafeIntent.cancel,
                label: s.t('action.sign_out'),
                icon: Icons.logout_rounded,
                expand: true,
                onPressed: () {
                  Navigator.of(context).pop();
                  unawaited(auth.signOut());
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Restaurant staff home: the signed-in person, their restaurant and role, and real counts
/// loaded from the API for the sections their permissions allow. Nothing here is sample data.
class RestaurantHome extends StatefulWidget {
  const RestaurantHome({super.key, required this.auth, required this.api, required this.settings});

  final AuthController auth;
  final CafeApi api;
  final AppSettings settings;

  @override
  State<RestaurantHome> createState() => _RestaurantHomeState();
}

class _RestaurantHomeState extends State<RestaurantHome> {
  bool _loading = true;
  bool _someFailed = false;
  int? _branches;
  int? _staff;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<int?> _count(String path) async {
    try {
      return await widget.auth.authed((t) => widget.api.countItems(t, path));
    } on ApiException {
      if (mounted) _someFailed = true;
      return null;
    }
  }

  Future<void> _load() async {
    final p = widget.auth.profile;
    if (p == null) return;
    setState(() {
      _loading = true;
      _someFailed = false;
    });
    // Only sections the role may read are requested; the rest stay "not available".
    final results = await Future.wait<int?>([
      p.can('branches:read') ? _count('/branches') : Future<int?>.value(null),
      p.can('staff:read') ? _count('/staff') : Future<int?>.value(null),
    ]);
    if (!mounted) return;
    setState(() {
      _branches = results[0];
      _staff = results[1];
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    final p = widget.auth.profile!;
    final membership = p.activeMembership;
    final c = context.cafe;

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('app.restaurant')),
        actions: [
          IconButton(
            tooltip: s.t('settings.title'),
            constraints: const BoxConstraints(minWidth: CafeLayout.touchTarget, minHeight: CafeLayout.touchTarget),
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => unawaited(showSettingsSheet(context, settings: widget.settings, auth: widget.auth)),
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(CafeSpace.x16),
            children: [
              FadeSlideIn(child: Text(s.f('home.hello', {'name': p.displayName}), style: theme.textTheme.headlineSmall)),
              const SizedBox(height: CafeSpace.x16),
              FadeSlideIn(
                delay: const Duration(milliseconds: 60),
                child: CafeCard(
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(color: c.moduleChip(CafeModule.dashboard), borderRadius: BorderRadius.circular(CafeRadius.md)),
                        child: Icon(Icons.storefront_outlined, color: c.moduleInk(CafeModule.dashboard)),
                      ),
                      const SizedBox(width: CafeSpace.x16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(s.t('home.restaurant'), style: theme.textTheme.bodySmall),
                            Text(membership?.tenantName ?? s.t('home.no_restaurant'), style: theme.textTheme.titleMedium),
                            if (membership != null && membership.roleCodes.isNotEmpty)
                              Text('${s.t('home.roles')}: ${membership.roleCodes.map(_title).join(', ')}', style: theme.textTheme.bodyMedium?.copyWith(color: c.textSecondary)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: CafeSpace.x12),
              if (_someFailed) ...[InlineNotice(message: s.t('home.stats_failed')), const SizedBox(height: CafeSpace.x12)],
              if (_loading) ...[
                const _StatSkeleton(),
                const SizedBox(height: CafeSpace.x12),
                const _StatSkeleton(),
              ] else ...[
                FadeSlideIn(
                  delay: const Duration(milliseconds: 120),
                  child: StatCard(label: s.t('home.branches'), value: _branches, module: CafeModule.tables, icon: Icons.store_mall_directory_outlined, unavailableHint: s.t('home.unavailable')),
                ),
                const SizedBox(height: CafeSpace.x12),
                FadeSlideIn(
                  delay: const Duration(milliseconds: 180),
                  child: StatCard(label: s.t('home.staff'), value: _staff, module: CafeModule.staff, icon: Icons.groups_2_outlined, unavailableHint: s.t('home.unavailable')),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StatSkeleton extends StatelessWidget {
  const _StatSkeleton();

  @override
  Widget build(BuildContext context) {
    return const CafeCard(
      child: Row(
        children: [
          Skeleton(width: 48, height: 48, radius: CafeRadius.md),
          SizedBox(width: CafeSpace.x16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [Skeleton(width: 96, height: 14), SizedBox(height: CafeSpace.x8), Skeleton(width: 48, height: 24)],
            ),
          ),
        ],
      ),
    );
  }
}

/// Customer home. Ordering does not exist yet, so the screen says so instead of inventing a menu.
class CustomerHome extends StatelessWidget {
  const CustomerHome({super.key, required this.auth, required this.settings});

  final AuthController auth;
  final AppSettings settings;

  @override
  Widget build(BuildContext context) {
    final s = CafeStrings.of(context);
    final theme = Theme.of(context);
    final p = auth.profile!;
    final c = context.cafe;
    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('app.customer')),
        actions: [
          IconButton(
            tooltip: s.t('settings.title'),
            constraints: const BoxConstraints(minWidth: CafeLayout.touchTarget, minHeight: CafeLayout.touchTarget),
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => unawaited(showSettingsSheet(context, settings: settings, auth: auth)),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(CafeSpace.x16),
          children: [
            FadeSlideIn(child: Text(s.f('home.hello', {'name': p.displayName}), style: theme.textTheme.headlineSmall)),
            const SizedBox(height: CafeSpace.x16),
            FadeSlideIn(
              delay: const Duration(milliseconds: 60),
              child: CafeCard(
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(color: c.moduleChip(CafeModule.customers), borderRadius: BorderRadius.circular(CafeRadius.md)),
                      child: Icon(Icons.person_outline, color: c.moduleInk(CafeModule.customers)),
                    ),
                    const SizedBox(width: CafeSpace.x16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(s.t('home.customer_title'), style: theme.textTheme.bodySmall),
                          Text(p.displayName, style: theme.textTheme.titleMedium),
                          Text(p.email, style: theme.textTheme.bodyMedium?.copyWith(color: c.textSecondary)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: CafeSpace.x32),
            EmptyState(icon: Icons.restaurant_menu_outlined, title: s.t('home.customer_empty_title'), message: s.t('home.customer_empty_body')),
          ],
        ),
      ),
    );
  }
}
