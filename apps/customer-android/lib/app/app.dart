import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/preferences/preferences_controller.dart';
import '../core/theme/app_theme.dart';
import 'router.dart';

class DinevoApp extends ConsumerWidget {
  const DinevoApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final preferences = ref.watch(preferencesProvider);
    final router = ref.watch(routerProvider);

    return MaterialApp.router(
      title: 'Dinevo',
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: preferences.themeMode,
      locale: preferences.locale,
      supportedLocales: Preferences.supportedLocales,
      // Material, Cupertino and Widgets translations (incl. Urdu) from package:material_ui.
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      builder: (context, child) {
        // Honour the in-app "reduce animations" switch as well as the device setting.
        final media = MediaQuery.of(context);
        return MediaQuery(
          data: media.copyWith(
            disableAnimations:
                media.disableAnimations || preferences.reduceMotion,
          ),
          // go_router still reads the old built-in Material theme; the bridge
          // passes our theme to it until it migrates to package:material_ui.
          // ignore: deprecated_member_use
          child: MaterialUiCompatibilityBridge(
            child: child ?? const SizedBox.shrink(),
          ),
        );
      },
    );
  }
}
