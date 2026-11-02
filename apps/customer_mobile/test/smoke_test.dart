import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('a build without CAFEOS_API_URL explains what to do instead of showing a broken login', (tester) async {
    await tester.pumpWidget(CafeApp(
      config: const CafeAppConfig(appKey: 'customer', access: AppAccess.customer, gradient: CafeGradients.brand),
      apiBaseUrl: '',
      prefs: PrefsStore.memory(),
    ));
    await tester.pump();
    expect(find.textContaining('CAFEOS_API_URL'), findsOneWidget);
  });
}
