// GENERATED FILE. DO NOT EDIT BY HAND. Source: packages/design-tokens. Run `pnpm --filter @cafeos/design-tokens generate`.
// ignore_for_file: public_member_api_docs, constant_identifier_names

import 'package:flutter/animation.dart';
import 'package:flutter/painting.dart';

abstract final class CafePalette {
  static const Color purple = Color(0xFF6C4CF1);
  static const Color violet = Color(0xFF8B5CF6);
  static const Color pink = Color(0xFFEC4899);
  static const Color blue = Color(0xFF2563EB);
  static const Color cyan = Color(0xFF06B6D4);
  static const Color teal = Color(0xFF0D9488);
  static const Color green = Color(0xFF16A34A);
  static const Color orange = Color(0xFFF97316);
  static const Color yellow = Color(0xFFEAB308);
  static const Color red = Color(0xFFEF4444);
  static const Color indigo = Color(0xFF4F46E5);
  static const Color grey = Color(0xFF64748B);
  static const Color dark = Color(0xFF111827);
  static const Color light = Color(0xFFF8FAFC);
}

enum CafeIntent { save, confirm, add, edit, delete, printDoc, search, exportData, cancel, dashboard, accept, reject, warning }

class CafeIntentStyle {
  const CafeIntentStyle({required this.fill, required this.fillHover, required this.fillPressed, required this.label});
  final Color fill;
  final Color fillHover;
  final Color fillPressed;
  final Color label;
}

abstract final class CafeIntents {
  static const Map<CafeIntent, CafeIntentStyle> styles = {
    CafeIntent.save: CafeIntentStyle(
      fill: Color(0xFF12863D),
      fillHover: Color(0xFF117B38),
      fillPressed: Color(0xFF0F7133),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.confirm: CafeIntentStyle(
      fill: Color(0xFF12863D),
      fillHover: Color(0xFF117B38),
      fillPressed: Color(0xFF0F7133),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.add: CafeIntentStyle(
      fill: Color(0xFF2563EB),
      fillHover: Color(0xFF225BD8),
      fillPressed: Color(0xFF1F53C5),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.edit: CafeIntentStyle(
      fill: Color(0xFFF97316),
      fillHover: Color(0xFFF97E29),
      fillPressed: Color(0xFFFA893B),
      label: Color(0xFF111827),
    ),
    CafeIntent.delete: CafeIntentStyle(
      fill: Color(0xFFE71414),
      fillHover: Color(0xFFD51212),
      fillPressed: Color(0xFFC21111),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.printDoc: CafeIntentStyle(
      fill: Color(0xFF6C4CF1),
      fillHover: Color(0xFF6346DE),
      fillPressed: Color(0xFF5B40CA),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.search: CafeIntentStyle(
      fill: Color(0xFF06B6D4),
      fillHover: Color(0xFF1ABCD7),
      fillPressed: Color(0xFF2EC2DB),
      label: Color(0xFF111827),
    ),
    CafeIntent.exportData: CafeIntentStyle(
      fill: Color(0xFF0B8177),
      fillHover: Color(0xFF0A776D),
      fillPressed: Color(0xFF096C64),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.cancel: CafeIntentStyle(
      fill: Color(0xFF64748B),
      fillHover: Color(0xFF5C6B80),
      fillPressed: Color(0xFF546175),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.dashboard: CafeIntentStyle(
      fill: Color(0xFF4F46E5),
      fillHover: Color(0xFF4940D3),
      fillPressed: Color(0xFF423BC0),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.accept: CafeIntentStyle(
      fill: Color(0xFF12863D),
      fillHover: Color(0xFF117B38),
      fillPressed: Color(0xFF0F7133),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.reject: CafeIntentStyle(
      fill: Color(0xFFE71414),
      fillHover: Color(0xFFD51212),
      fillPressed: Color(0xFFC21111),
      label: Color(0xFFFFFFFF),
    ),
    CafeIntent.warning: CafeIntentStyle(
      fill: Color(0xFFEAB308),
      fillHover: Color(0xFFECB91C),
      fillPressed: Color(0xFFEDBF30),
      label: Color(0xFF111827),
    ),
  };
}

class CafeGradientStyle {
  const CafeGradientStyle({required this.decorative, required this.button, required this.buttonLabel});
  final LinearGradient decorative;
  final LinearGradient button;
  final Color buttonLabel;
}

abstract final class CafeGradients {
  static const CafeGradientStyle brand = CafeGradientStyle(
    decorative: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF6C4CF1), Color(0xFFEC4899)]),
    button: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF6C4CF1), Color(0xFFDD1779)]),
    buttonLabel: Color(0xFFFFFFFF),
  );
  static const CafeGradientStyle ocean = CafeGradientStyle(
    decorative: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2563EB), Color(0xFF0D9488)]),
    button: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2563EB), Color(0xFF0B8177)]),
    buttonLabel: Color(0xFFFFFFFF),
  );
  static const CafeGradientStyle sunset = CafeGradientStyle(
    decorative: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFF97316), Color(0xFFEF4444)]),
    button: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFF97316), Color(0xFFEF4444)]),
    buttonLabel: Color(0xFF111827),
  );
  static const CafeGradientStyle royal = CafeGradientStyle(
    decorative: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF6C4CF1), Color(0xFF2563EB)]),
    button: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF6C4CF1), Color(0xFF2563EB)]),
    buttonLabel: Color(0xFFFFFFFF),
  );
}

class CafeNeutrals {
  const CafeNeutrals({required this.bg, required this.surface1, required this.surface2, required this.overlay, required this.text, required this.textSecondary, required this.textMuted, required this.border, required this.borderStrong, required this.focus, required this.scrim, required this.shimmer, required this.glass});
  final Color bg;
  final Color surface1;
  final Color surface2;
  final Color overlay;
  final Color text;
  final Color textSecondary;
  final Color textMuted;
  final Color border;
  final Color borderStrong;
  final Color focus;
  final Color scrim;
  final Color shimmer;
  final Color glass;
  static const CafeNeutrals light = CafeNeutrals(
    bg: Color(0xFFF8FAFC),
    surface1: Color(0xFFFFFFFF),
    surface2: Color(0xFFF1F5F9),
    overlay: Color(0xFFFFFFFF),
    text: Color(0xFF111827),
    textSecondary: Color(0xFF475569),
    textMuted: Color(0xFF586579),
    border: Color(0xFFE2E8F0),
    borderStrong: Color(0xFF7C8AA0),
    focus: Color(0xFF4F46E5),
    scrim: Color.fromRGBO(17, 24, 39, 0.5),
    shimmer: Color.fromRGBO(255, 255, 255, 0.7),
    glass: Color.fromRGBO(255, 255, 255, 0.16),
  );
  static const CafeNeutrals dark = CafeNeutrals(
    bg: Color(0xFF111827),
    surface1: Color(0xFF182033),
    surface2: Color(0xFF1F2A44),
    overlay: Color(0xFF273452),
    text: Color(0xFFF8FAFC),
    textSecondary: Color(0xFFCBD5E1),
    textMuted: Color(0xFF94A3B8),
    border: Color(0xFF2F3B57),
    borderStrong: Color(0xFF7684A0),
    focus: Color(0xFFA5B4FC),
    scrim: Color.fromRGBO(0, 0, 0, 0.62),
    shimmer: Color.fromRGBO(255, 255, 255, 0.08),
    glass: Color.fromRGBO(255, 255, 255, 0.08),
  );
}

abstract final class CafeShadows {
  static const List<BoxShadow> light = [
    BoxShadow(color: Color.fromRGBO(17, 24, 39, 0.1), offset: Offset(0, 1), blurRadius: 3, spreadRadius: 0),
    BoxShadow(color: Color.fromRGBO(17, 24, 39, 0.14), offset: Offset(0, 6), blurRadius: 16, spreadRadius: -4),
    BoxShadow(color: Color.fromRGBO(17, 24, 39, 0.22), offset: Offset(0, 18), blurRadius: 40, spreadRadius: -10),
  ];
  static const List<BoxShadow> dark = [
    BoxShadow(color: Color.fromRGBO(0, 0, 0, 0.5), offset: Offset(0, 1), blurRadius: 2, spreadRadius: 0),
    BoxShadow(color: Color.fromRGBO(0, 0, 0, 0.55), offset: Offset(0, 6), blurRadius: 14, spreadRadius: -4),
    BoxShadow(color: Color.fromRGBO(0, 0, 0, 0.65), offset: Offset(0, 18), blurRadius: 36, spreadRadius: -8),
  ];
}

enum CafeStatus { placed, accepted, preparing, ready, outForDelivery, completed, cancelled, pendingVerification, verified }

class CafeStatusStyle {
  const CafeStatusStyle({required this.icon, required this.labelEn, required this.labelUr, required this.lightFg, required this.lightBg, required this.darkFg, required this.darkBg});
  /// Lucide-style icon name; the app maps it to its icon set.
  final String icon;
  final String labelEn;
  final String labelUr;
  final Color lightFg;
  final Color lightBg;
  final Color darkFg;
  final Color darkBg;
}

abstract final class CafeStatuses {
  static const Map<CafeStatus, CafeStatusStyle> styles = {
    CafeStatus.placed: CafeStatusStyle(
      icon: 'receipt', labelEn: 'Placed', labelUr: 'موصول',
      lightFg: Color(0xFF235DDD), lightBg: Color(0xFFE5ECFD),
      darkFg: Color(0xFF769DF2), darkBg: Color(0xFF1B2F5B),
    ),
    CafeStatus.accepted: CafeStatusStyle(
      icon: 'circle-check', labelEn: 'Accepted', labelUr: 'منظور',
      lightFg: Color(0xFF4F46E5), lightBg: Color(0xFFEAE9FC),
      darkFg: Color(0xFF948EEF), darkBg: Color(0xFF24285A),
    ),
    CafeStatus.preparing: CafeStatusStyle(
      icon: 'chef-hat', labelEn: 'Preparing', labelUr: 'تیاری میں',
      lightFg: Color(0xFFA94E0F), lightBg: Color(0xFFFEEEE3),
      darkFg: Color(0xFFFA8737), darkBg: Color(0xFF4A322D),
    ),
    CafeStatus.ready: CafeStatusStyle(
      icon: 'package-check', labelEn: 'Ready', labelUr: 'تیار',
      lightFg: Color(0xFF107937), lightBg: Color(0xFFE3F4E9),
      darkFg: Color(0xFF4EB975), darkBg: Color(0xFF183D38),
    ),
    CafeStatus.outForDelivery: CafeStatusStyle(
      icon: 'bike', labelEn: 'Out for delivery', labelUr: 'ڈیلیوری پر',
      lightFg: Color(0xFF047488), lightBg: Color(0xFFE1F6FA),
      darkFg: Color(0xFF1ABCD7), darkBg: Color(0xFF144156),
    ),
    CafeStatus.completed: CafeStatusStyle(
      icon: 'badge-check', labelEn: 'Completed', labelUr: 'مکمل',
      lightFg: Color(0xFF0A756B), lightBg: Color(0xFFE2F2F1),
      darkFg: Color(0xFF53B3AB), darkBg: Color(0xFF163A46),
    ),
    CafeStatus.cancelled: CafeStatusStyle(
      icon: 'circle-x', labelEn: 'Cancelled', labelUr: 'منسوخ',
      lightFg: Color(0xFFBD3636), lightBg: Color(0xFFFDE9E9),
      darkFg: Color(0xFFF47A7A), darkBg: Color(0xFF472837),
    ),
    CafeStatus.pendingVerification: CafeStatusStyle(
      icon: 'hourglass', labelEn: 'Pending verification', labelUr: 'تصدیق باقی',
      lightFg: Color(0xFF886805), lightBg: Color(0xFFFCF6E1),
      darkFg: Color(0xFFEAB308), darkBg: Color(0xFF46402A),
    ),
    CafeStatus.verified: CafeStatusStyle(
      icon: 'shield-check', labelEn: 'Verified', labelUr: 'تصدیق شدہ',
      lightFg: Color(0xFF107937), lightBg: Color(0xFFE3F4E9),
      darkFg: Color(0xFF4EB975), darkBg: Color(0xFF183D38),
    ),
  };
}

enum CafeModule { dashboard, orders, inventory, reports, expenses, menu, customers, staff, delivery, pos, kitchen, tables, settings }

class CafeModuleStyle {
  const CafeModuleStyle({required this.accent, required this.inkLight, required this.inkDark, required this.chipLight, required this.chipDark});
  final Color accent;
  final Color inkLight;
  final Color inkDark;
  final Color chipLight;
  final Color chipDark;
}

abstract final class CafeModules {
  static const Map<CafeModule, CafeModuleStyle> styles = {
    CafeModule.dashboard: CafeModuleStyle(accent: Color(0xFF4F46E5), inkLight: Color(0xFF4F46E5), inkDark: Color(0xFF948EEF), chipLight: Color(0xFFEAE9FC), chipDark: Color(0xFF24285A)),
    CafeModule.orders: CafeModuleStyle(accent: Color(0xFF2563EB), inkLight: Color(0xFF235DDD), inkDark: Color(0xFF769DF2), chipLight: Color(0xFFE5ECFD), chipDark: Color(0xFF1B2F5B)),
    CafeModule.inventory: CafeModuleStyle(accent: Color(0xFF0D9488), inkLight: Color(0xFF0A756B), inkDark: Color(0xFF53B3AB), chipLight: Color(0xFFE2F2F1), chipDark: Color(0xFF163A46)),
    CafeModule.reports: CafeModuleStyle(accent: Color(0xFF6C4CF1), inkLight: Color(0xFF6849E7), inkDark: Color(0xFFA28EF6), chipLight: Color(0xFFEDEAFD), chipDark: Color(0xFF2A2A5D)),
    CafeModule.expenses: CafeModuleStyle(accent: Color(0xFFF97316), inkLight: Color(0xFFA94E0F), inkDark: Color(0xFFFA8737), chipLight: Color(0xFFFEEEE3), chipDark: Color(0xFF4A322D)),
    CafeModule.menu: CafeModuleStyle(accent: Color(0xFFEC4899), inkLight: Color(0xFFB33774), inkDark: Color(0xFFF178B4), chipLight: Color(0xFFFDE9F3), chipDark: Color(0xFF472949)),
    CafeModule.customers: CafeModuleStyle(accent: Color(0xFF06B6D4), inkLight: Color(0xFF047488), inkDark: Color(0xFF1ABCD7), chipLight: Color(0xFFE1F6FA), chipDark: Color(0xFF144156)),
    CafeModule.staff: CafeModuleStyle(accent: Color(0xFF8B5CF6), inkLight: Color(0xFF754DCF), inkDark: Color(0xFFAF8FF9), chipLight: Color(0xFFF1EBFE), chipDark: Color(0xFF312D5E)),
    CafeModule.delivery: CafeModuleStyle(accent: Color(0xFF16A34A), inkLight: Color(0xFF107937), inkDark: Color(0xFF4EB975), chipLight: Color(0xFFE3F4E9), chipDark: Color(0xFF183D38)),
    CafeModule.pos: CafeModuleStyle(accent: Color(0xFFEAB308), inkLight: Color(0xFF886805), inkDark: Color(0xFFEAB308), chipLight: Color(0xFFFCF6E1), chipDark: Color(0xFF46402A)),
    CafeModule.kitchen: CafeModuleStyle(accent: Color(0xFFEF4444), inkLight: Color(0xFFBD3636), inkDark: Color(0xFFF47A7A), chipLight: Color(0xFFFDE9E9), chipDark: Color(0xFF472837)),
    CafeModule.tables: CafeModuleStyle(accent: Color(0xFF14B8A6), inkLight: Color(0xFF0D766A), inkDark: Color(0xFF2CBFAF), chipLight: Color(0xFFE3F6F4), chipDark: Color(0xFF17414C)),
    CafeModule.settings: CafeModuleStyle(accent: Color(0xFF64748B), inkLight: Color(0xFF5A687D), inkDark: Color(0xFF96A0B0), chipLight: Color(0xFFECEEF1), chipDark: Color(0xFF293246)),
  };
}

abstract final class CafeFonts {
  /// Family names registered in mobile_core/pubspec.yaml (bundled, no network fetch).
  static const String latin = 'PlusJakartaSans';
  static const String urdu = 'NotoNastaliqUrdu';
}

abstract final class CafeType {
  static const List<double> scale = [12, 14, 16, 18, 20, 24, 30, 36, 48];
  static const double lineHeightLatin = 1.5;
  static const double lineHeightUrdu = 1.9;
  static const FontWeight regular = FontWeight.w400;
  static const FontWeight medium = FontWeight.w500;
  static const FontWeight semibold = FontWeight.w600;
  static const FontWeight bold = FontWeight.w700;
  static const FontWeight extrabold = FontWeight.w800;
}

abstract final class CafeSpace {
  static const double x0 = 0;
  static const double x4 = 4;
  static const double x8 = 8;
  static const double x12 = 12;
  static const double x16 = 16;
  static const double x20 = 20;
  static const double x24 = 24;
  static const double x32 = 32;
  static const double x40 = 40;
  static const double x48 = 48;
  static const double x64 = 64;
  static const double x80 = 80;
}

abstract final class CafeRadius {
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double full = 9999;
}

abstract final class CafeLayout {
  static const double breakpointTablet = 640;
  static const double breakpointDesktop = 1024;
  static const double touchTarget = 48;
}

abstract final class CafeDurations {
  static const Duration instant = Duration(milliseconds: 100);
  static const Duration fast = Duration(milliseconds: 150);
  static const Duration base = Duration(milliseconds: 220);
  static const Duration slow = Duration(milliseconds: 300);
  static const Duration emphasized = Duration(milliseconds: 450);
  static const Duration emphasizedLong = Duration(milliseconds: 800);
  static const Duration splash = Duration(milliseconds: 1500);
  static const Duration reduced = Duration(milliseconds: 100);
}

abstract final class CafeCurves {
  static const Cubic decelerate = Cubic(0, 0, 0.2, 1);
  static const Cubic accelerate = Cubic(0.4, 0, 1, 1);
  static const Cubic standard = Cubic(0.4, 0, 0.2, 1);
  static const Cubic emphasized = Cubic(0.2, 0, 0, 1);
}

/// What users who asked to remove animations get instead.
enum CafeReducedMotion { fade, jump, off, static_ }

class CafeAnimationSpec {
  const CafeAnimationSpec({required this.id, required this.duration, required this.curve, required this.reduced, required this.kind});
  final String id;
  final Duration duration;
  final Curve curve;
  final CafeReducedMotion reduced;
  /// 'interaction' | 'emphasis' | 'splash' | 'ambient'
  final String kind;
}

abstract final class CafeAnimations {
  static const List<CafeAnimationSpec> all = [
    CafeAnimationSpec(id: 'splash', duration: CafeDurations.splash, curve: CafeCurves.emphasized, reduced: CafeReducedMotion.fade, kind: 'splash'),
    CafeAnimationSpec(id: 'welcome', duration: CafeDurations.splash, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'splash'),
    CafeAnimationSpec(id: 'page-transition', duration: CafeDurations.slow, curve: CafeCurves.standard, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'fade-slide-in', duration: CafeDurations.base, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'button-hover-press', duration: CafeDurations.fast, curve: CafeCurves.standard, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'ripple', duration: CafeDurations.fast, curve: CafeCurves.standard, reduced: CafeReducedMotion.off, kind: 'interaction'),
    CafeAnimationSpec(id: 'card-hover', duration: CafeDurations.base, curve: CafeCurves.standard, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'sidebar', duration: CafeDurations.slow, curve: CafeCurves.standard, reduced: CafeReducedMotion.jump, kind: 'interaction'),
    CafeAnimationSpec(id: 'dropdown', duration: CafeDurations.base, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'modal', duration: CafeDurations.slow, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'chart', duration: CafeDurations.emphasized, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.static_, kind: 'emphasis'),
    CafeAnimationSpec(id: 'progress', duration: CafeDurations.emphasized, curve: CafeCurves.standard, reduced: CafeReducedMotion.jump, kind: 'emphasis'),
    CafeAnimationSpec(id: 'loader', duration: CafeDurations.emphasizedLong, curve: CafeCurves.standard, reduced: CafeReducedMotion.static_, kind: 'ambient'),
    CafeAnimationSpec(id: 'skeleton-shimmer', duration: CafeDurations.emphasizedLong, curve: CafeCurves.standard, reduced: CafeReducedMotion.static_, kind: 'ambient'),
    CafeAnimationSpec(id: 'notification', duration: CafeDurations.base, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'toast', duration: CafeDurations.base, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'success-check', duration: CafeDurations.emphasized, curve: CafeCurves.emphasized, reduced: CafeReducedMotion.static_, kind: 'emphasis'),
    CafeAnimationSpec(id: 'order-status', duration: CafeDurations.emphasized, curve: CafeCurves.standard, reduced: CafeReducedMotion.fade, kind: 'emphasis'),
    CafeAnimationSpec(id: 'cart-item', duration: CafeDurations.base, curve: CafeCurves.standard, reduced: CafeReducedMotion.fade, kind: 'interaction'),
    CafeAnimationSpec(id: 'add-to-cart', duration: CafeDurations.emphasized, curve: CafeCurves.emphasized, reduced: CafeReducedMotion.fade, kind: 'emphasis'),
    CafeAnimationSpec(id: 'count-up', duration: CafeDurations.emphasized, curve: CafeCurves.decelerate, reduced: CafeReducedMotion.jump, kind: 'emphasis'),
  ];
}
