import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../core/l10n/strings.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/dinevo_tokens.g.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  static const _actions = <(String, Color, Color, IconData)>[
    ('save', DinevoTokens.actionSave, DinevoTokens.onActionSave, Icons.save_outlined),
    ('add', DinevoTokens.actionAdd, DinevoTokens.onActionAdd, Icons.add),
    ('edit', DinevoTokens.actionEdit, DinevoTokens.onActionEdit, Icons.edit_outlined),
    ('delete', DinevoTokens.actionDelete, DinevoTokens.onActionDelete, Icons.delete_outline),
    ('print', DinevoTokens.actionPrint, DinevoTokens.onActionPrint, Icons.print_outlined),
    ('search', DinevoTokens.actionSearch, DinevoTokens.onActionSearch, Icons.search),
    ('export', DinevoTokens.actionExport, DinevoTokens.onActionExport, Icons.download_outlined),
    ('cancel', DinevoTokens.actionCancel, DinevoTokens.onActionCancel, Icons.block),
    ('approve', DinevoTokens.actionApprove, DinevoTokens.onActionApprove, Icons.verified_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final strings = AppStrings.of(context);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Dinevo',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          IconButton(
            tooltip: strings.settings,
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => context.go('/settings'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(DinevoTokens.spaceMd),
        children: [
          Container(
            padding: const EdgeInsets.all(DinevoTokens.spaceLg),
            decoration: BoxDecoration(
              color: AppTheme.brandSurface,
              borderRadius: BorderRadius.circular(DinevoTokens.radiusXl),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  strings.tagline,
                  style: theme.textTheme.headlineMedium?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: DinevoTokens.spaceSm),
                Text(
                  strings.intro,
                  style: theme.textTheme.bodyLarge?.copyWith(
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: DinevoTokens.spaceLg),
          Text(
            strings.actionColours,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: DinevoTokens.spaceSm),
          Wrap(
            spacing: DinevoTokens.spaceSm,
            runSpacing: DinevoTokens.spaceSm,
            children: [
              for (final (name, background, foreground, icon) in _actions)
                Chip(
                  avatar: Icon(icon, size: 18, color: foreground),
                  label: Text(strings.action(name)),
                  labelStyle: TextStyle(
                    color: foreground,
                    fontWeight: FontWeight.w600,
                  ),
                  backgroundColor: background,
                  side: BorderSide.none,
                ),
            ],
          ),
        ],
      ),
    );
  }
}
