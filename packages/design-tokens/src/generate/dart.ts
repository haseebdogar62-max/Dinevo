import {
  INTENTS,
  MODULES,
  STATUSES,
  accentChip,
  gradients,
  intents,
  moduleAccents,
  neutrals,
  palette,
  statuses,
} from '../colors';
import {
  animations,
  breakpoints,
  durations,
  easings,
  fontWeights,
  radius,
  shadows,
  spacing,
  touchTarget,
  typeScale,
} from '../foundation';
import { GENERATED_NOTICE, dartColor } from './util';

/** Dart built-in identifiers or confusing names are renamed. */
const DART_NAME: Record<string, string> = { export: 'exportData', print: 'printDoc' };
const dn = (name: string) => DART_NAME[name] ?? name;
const dash = (s: string) => s.replace(/'/g, "\\'");

export function generateDart(): string {
  const out: string[] = [];
  const p = (s = '') => out.push(s);

  p(`// ${GENERATED_NOTICE}`);
  p('// ignore_for_file: public_member_api_docs, constant_identifier_names');
  p();
  p("import 'package:flutter/animation.dart';");
  p("import 'package:flutter/painting.dart';");
  p();

  p('abstract final class CafePalette {');
  for (const [name, hex] of Object.entries(palette))
    p(`  static const Color ${name} = ${dartColor(hex)};`);
  p('}');
  p();

  p(`enum CafeIntent { ${INTENTS.map(dn).join(', ')} }`);
  p();
  p('class CafeIntentStyle {');
  p(
    '  const CafeIntentStyle({required this.fill, required this.fillHover, required this.fillPressed, required this.label});',
  );
  p('  final Color fill;');
  p('  final Color fillHover;');
  p('  final Color fillPressed;');
  p('  final Color label;');
  p('}');
  p();
  p('abstract final class CafeIntents {');
  p('  static const Map<CafeIntent, CafeIntentStyle> styles = {');
  for (const name of INTENTS) {
    const i = intents[name];
    p(`    CafeIntent.${dn(name)}: CafeIntentStyle(`);
    p(`      fill: ${dartColor(i.fill)},`);
    p(`      fillHover: ${dartColor(i.fillHover)},`);
    p(`      fillPressed: ${dartColor(i.fillPressed)},`);
    p(`      label: ${dartColor(i.label)},`);
    p('    ),');
  }
  p('  };');
  p('}');
  p();

  p('class CafeGradientStyle {');
  p(
    '  const CafeGradientStyle({required this.decorative, required this.button, required this.buttonLabel});',
  );
  p('  final LinearGradient decorative;');
  p('  final LinearGradient button;');
  p('  final Color buttonLabel;');
  p('}');
  p();
  p('abstract final class CafeGradients {');
  for (const [name, g] of Object.entries(gradients)) {
    p(`  static const CafeGradientStyle ${name} = CafeGradientStyle(`);
    p(
      `    decorative: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [${dartColor(g.decorative[0])}, ${dartColor(g.decorative[1])}]),`,
    );
    p(
      `    button: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [${dartColor(g.button[0])}, ${dartColor(g.button[1])}]),`,
    );
    p(`    buttonLabel: ${dartColor(g.buttonLabel)},`);
    p('  );');
  }
  p('}');
  p();

  p('class CafeNeutrals {');
  const nk = Object.keys(neutrals.light) as Array<keyof typeof neutrals.light>;
  p(`  const CafeNeutrals({${nk.map((k) => `required this.${k}`).join(', ')}});`);
  for (const k of nk) p(`  final Color ${k};`);
  for (const theme of ['light', 'dark'] as const) {
    p(`  static const CafeNeutrals ${theme} = CafeNeutrals(`);
    for (const k of nk) p(`    ${k}: ${dartColor(neutrals[theme][k])},`);
    p('  );');
  }
  p('}');
  p();

  p('abstract final class CafeShadows {');
  for (const theme of ['light', 'dark'] as const) {
    const rgb = theme === 'light' ? '17, 24, 39' : '0, 0, 0';
    p(`  static const List<BoxShadow> ${theme} = [`);
    for (const s of shadows[theme]) {
      p(
        `    BoxShadow(color: Color.fromRGBO(${rgb}, ${s.opacity}), offset: Offset(0, ${s.y}), blurRadius: ${s.blur}, spreadRadius: ${s.spread}),`,
      );
    }
    p('  ];');
  }
  p('}');
  p();

  p(`enum CafeStatus { ${STATUSES.join(', ')} }`);
  p();
  p('class CafeStatusStyle {');
  p(
    '  const CafeStatusStyle({required this.icon, required this.labelEn, required this.labelUr, required this.lightFg, required this.lightBg, required this.darkFg, required this.darkBg});',
  );
  p('  /// Lucide-style icon name; the app maps it to its icon set.');
  p('  final String icon;');
  p('  final String labelEn;');
  p('  final String labelUr;');
  p('  final Color lightFg;');
  p('  final Color lightBg;');
  p('  final Color darkFg;');
  p('  final Color darkBg;');
  p('}');
  p();
  p('abstract final class CafeStatuses {');
  p('  static const Map<CafeStatus, CafeStatusStyle> styles = {');
  for (const name of STATUSES) {
    const s = statuses[name];
    p(`    CafeStatus.${name}: CafeStatusStyle(`);
    p(`      icon: '${s.icon}', labelEn: '${dash(s.label.en)}', labelUr: '${dash(s.label.ur)}',`);
    p(`      lightFg: ${dartColor(s.light.fg)}, lightBg: ${dartColor(s.light.bg)},`);
    p(`      darkFg: ${dartColor(s.dark.fg)}, darkBg: ${dartColor(s.dark.bg)},`);
    p('    ),');
  }
  p('  };');
  p('}');
  p();

  p(`enum CafeModule { ${MODULES.join(', ')} }`);
  p();
  p('class CafeModuleStyle {');
  p(
    '  const CafeModuleStyle({required this.accent, required this.inkLight, required this.inkDark, required this.chipLight, required this.chipDark});',
  );
  p('  final Color accent;');
  p('  final Color inkLight;');
  p('  final Color inkDark;');
  p('  final Color chipLight;');
  p('  final Color chipDark;');
  p('}');
  p();
  p('abstract final class CafeModules {');
  p('  static const Map<CafeModule, CafeModuleStyle> styles = {');
  for (const name of MODULES) {
    const m = moduleAccents[name];
    p(
      `    CafeModule.${name}: CafeModuleStyle(accent: ${dartColor(m.accent)}, inkLight: ${dartColor(m.inkLight)}, inkDark: ${dartColor(m.inkDark)}, chipLight: ${dartColor(accentChip('light', name))}, chipDark: ${dartColor(accentChip('dark', name))}),`,
    );
  }
  p('  };');
  p('}');
  p();

  p('abstract final class CafeFonts {');
  p('  /// Family names registered in mobile_core/pubspec.yaml (bundled, no network fetch).');
  p("  static const String latin = 'PlusJakartaSans';");
  p("  static const String urdu = 'NotoNastaliqUrdu';");
  p('}');
  p();
  p('abstract final class CafeType {');
  p(`  static const List<double> scale = [${typeScale.join(', ')}];`);
  p('  static const double lineHeightLatin = 1.5;');
  p('  static const double lineHeightUrdu = 1.9;');
  for (const [name, w] of Object.entries(fontWeights))
    p(`  static const FontWeight ${name} = FontWeight.w${w};`);
  p('}');
  p();
  p('abstract final class CafeSpace {');
  for (const px of spacing) p(`  static const double x${px} = ${px};`);
  p('}');
  p();
  p('abstract final class CafeRadius {');
  for (const [name, px] of Object.entries(radius)) p(`  static const double ${name} = ${px};`);
  p('}');
  p();
  p('abstract final class CafeLayout {');
  p(`  static const double breakpointTablet = ${breakpoints.sm};`);
  p(`  static const double breakpointDesktop = ${breakpoints.lg};`);
  p(`  static const double touchTarget = ${touchTarget.mobileDp};`);
  p('}');
  p();

  p('abstract final class CafeDurations {');
  for (const [name, ms] of Object.entries(durations))
    p(`  static const Duration ${name} = Duration(milliseconds: ${ms});`);
  p('}');
  p();
  p('abstract final class CafeCurves {');
  for (const [name, c] of Object.entries(easings))
    p(`  static const Cubic ${name} = Cubic(${c.join(', ')});`);
  p('}');
  p();
  p('/// What users who asked to remove animations get instead.');
  p('enum CafeReducedMotion { fade, jump, off, static_ }');
  p();
  p('class CafeAnimationSpec {');
  p(
    '  const CafeAnimationSpec({required this.id, required this.duration, required this.curve, required this.reduced, required this.kind});',
  );
  p('  final String id;');
  p('  final Duration duration;');
  p('  final Curve curve;');
  p('  final CafeReducedMotion reduced;');
  p("  /// 'interaction' | 'emphasis' | 'splash' | 'ambient'");
  p('  final String kind;');
  p('}');
  p();
  p('abstract final class CafeAnimations {');
  p('  static const List<CafeAnimationSpec> all = [');
  for (const a of animations) {
    const red = a.reduced === 'static' ? 'static_' : a.reduced;
    p(
      `    CafeAnimationSpec(id: '${a.id}', duration: CafeDurations.${a.duration}, curve: CafeCurves.${a.easing}, reduced: CafeReducedMotion.${red}, kind: '${a.kind}'),`,
    );
  }
  p('  ];');
  p('}');
  p();
  return out.join('\n');
}
