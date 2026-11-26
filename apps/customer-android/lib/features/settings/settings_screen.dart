import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/strings.dart';
import '../../core/preferences/preferences_controller.dart';
import '../../core/theme/dinevo_tokens.g.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = AppStrings.of(context);
    final preferences = ref.watch(preferencesProvider);
    final controller = ref.read(preferencesProvider.notifier);
    final titleStyle = Theme.of(context)
        .textTheme
        .titleMedium
        ?.copyWith(fontWeight: FontWeight.w700);

    return Scaffold(
      appBar: AppBar(title: Text(strings.settings)),
      body: ListView(
        padding: const EdgeInsets.all(DinevoTokens.spaceMd),
        children: [
          Text(strings.language, style: titleStyle),
          const SizedBox(height: DinevoTokens.spaceSm),
          SegmentedButton<String>(
            key: const Key('language-switch'),
            segments: const [
              ButtonSegment(value: 'en', label: Text('English')),
              ButtonSegment(value: 'ur', label: Text('اردو')),
            ],
            selected: {preferences.locale.languageCode},
            onSelectionChanged: (selection) =>
                controller.setLocale(Locale(selection.first)),
          ),
          const SizedBox(height: DinevoTokens.spaceLg),
          Text(strings.theme, style: titleStyle),
          const SizedBox(height: DinevoTokens.spaceSm),
          SegmentedButton<ThemeMode>(
            key: const Key('theme-switch'),
            segments: [
              ButtonSegment(
                value: ThemeMode.light,
                label: Text(strings.themeLight),
                icon: const Icon(Icons.light_mode_outlined),
              ),
              ButtonSegment(
                value: ThemeMode.dark,
                label: Text(strings.themeDark),
                icon: const Icon(Icons.dark_mode_outlined),
              ),
              ButtonSegment(
                value: ThemeMode.system,
                label: Text(strings.themeSystem),
                icon: const Icon(Icons.phone_android_outlined),
              ),
            ],
            selected: {preferences.themeMode},
            onSelectionChanged: (selection) =>
                controller.setThemeMode(selection.first),
          ),
          const SizedBox(height: DinevoTokens.spaceLg),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(strings.reduceMotion),
            subtitle: Text(strings.reduceMotionHelp),
            value: preferences.reduceMotion,
            onChanged: controller.setReduceMotion,
          ),
        ],
      ),
    );
  }
}
