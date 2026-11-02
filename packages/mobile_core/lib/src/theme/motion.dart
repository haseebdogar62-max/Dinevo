import 'package:flutter/widgets.dart';

import 'generated/cafe_tokens.dart';

/// Motion helpers. Every animation in CafeOS goes through here so that the
/// "reduced motion" setting of the phone (Android: "Remove animations") is honoured
/// in one place. Strategy per animation comes from [CafeAnimations] (generated).
abstract final class CafeMotion {
  /// True when the user asked the OS to remove animations.
  static bool reduced(BuildContext context) => MediaQuery.disableAnimationsOf(context);

  /// Duration to use for [base]: the short fade duration when motion is reduced.
  static Duration duration(BuildContext context, Duration base) =>
      reduced(context) ? CafeDurations.reduced : base;

  /// Spec lookup by id (see the animation catalogue in docs/DESIGN_SYSTEM.md).
  static CafeAnimationSpec spec(String id) =>
      CafeAnimations.all.firstWhere((s) => s.id == id, orElse: () => throw ArgumentError('Unknown animation id: $id'));
}
