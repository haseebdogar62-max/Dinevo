import 'package:dinevo_customer/app/app.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('home shows the brand and opens settings', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: DinevoApp()));
    await tester.pumpAndSettle();

    expect(find.text('Dinevo'), findsOneWidget);
    expect(find.text('Great food, ordered your way.'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.settings_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Language'), findsOneWidget);
  });

  testWidgets('choosing Urdu switches text and layout direction', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: DinevoApp()));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.settings_outlined));
    await tester.pumpAndSettle();

    await tester.tap(find.text('اردو'));
    await tester.pumpAndSettle();

    expect(find.text('زبان'), findsOneWidget);
    final context = tester.element(find.byKey(const Key('language-switch')));
    expect(Directionality.of(context), TextDirection.rtl);
  });

  testWidgets('choosing dark theme applies a dark colour scheme', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: DinevoApp()));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.settings_outlined));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Dark'));
    await tester.pumpAndSettle();

    final context = tester.element(find.byKey(const Key('theme-switch')));
    expect(Theme.of(context).brightness, Brightness.dark);
  });
}
