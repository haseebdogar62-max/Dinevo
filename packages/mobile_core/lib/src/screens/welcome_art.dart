import 'dart:async';

import 'package:flutter/material.dart';

import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';

/// Welcome illustration (design "B - Steam"): a soft disc, a coffee cup that drops in with a
/// small bounce, and steam that rises a few times and then stops.
///
/// Motion rules: the steam is deliberately NOT endless (battery, and moving content that never
/// ends is tiring for some readers). With "Remove animations" switched on in the phone the
/// whole picture appears at once and the steam stays hidden. Every colour comes from the
/// generated tokens (module "dashboard" accent), so light and dark mode both work.
class WelcomeArt extends StatefulWidget {
  const WelcomeArt({super.key, required this.size, required this.semanticLabel});

  final double size;
  final String semanticLabel;

  @override
  State<WelcomeArt> createState() => _WelcomeArtState();
}

class _WelcomeArtState extends State<WelcomeArt> with TickerProviderStateMixin {
  /// Disc 0-700 ms, cup 150-1050 ms.
  static const int _introMs = 1050;

  /// One steam wisp takes 2.8 s to rise and fade; the three wisps start 0.7 s apart and each
  /// rises [_cycles] times.
  static const double wispSeconds = 2.8;
  static const int _cycles = 2;
  static const List<double> wispDelays = [0, 0.7, 1.4];
  static const double steamTotalSeconds = 1.4 + wispSeconds * _cycles;

  late final AnimationController _intro = AnimationController(vsync: this, duration: const Duration(milliseconds: _introMs));
  late final AnimationController _steam = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: (steamTotalSeconds * 1000).round()),
  );
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (CafeMotion.reduced(context)) {
      _intro.value = 1; // everything visible at once, steam stays hidden
      return;
    }
    unawaited(_intro.forward().whenComplete(() {
      if (mounted) unawaited(_steam.forward());
    }));
  }

  @override
  void dispose() {
    _intro.dispose();
    _steam.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final palette = _ArtColors.of(c);
    final size = Size.square(widget.size);
    return Semantics(
      label: widget.semanticLabel,
      image: true,
      child: ExcludeSemantics(
        child: SizedBox.square(
          dimension: widget.size,
          child: AnimatedBuilder(
            animation: Listenable.merge([_intro, _steam]),
            builder: (context, _) {
              final ms = _intro.value * _introMs;
              final discT = Curves.easeOut.transform((ms / 700).clamp(0.0, 1.0));
              final cupT = ((ms - 150) / 900).clamp(0.0, 1.0);
              final k = widget.size / 300;
              return Stack(
                children: [
                  CustomPaint(size: size, painter: _DiscPainter(t: discT, colors: palette)),
                  Opacity(
                    opacity: (cupT / 0.6).clamp(0.0, 1.0),
                    child: Transform.translate(
                      offset: Offset(0, _dropOffset(cupT) * k),
                      child: CustomPaint(size: size, painter: _CupPainter(steamSeconds: _steam.value * steamTotalSeconds, colors: palette)),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  /// Vertical offset (in design px) while the cup drops in: falls, dips 8 px below its
  /// resting place, bounces 4 px back up and settles.
  static double _dropOffset(double t) {
    if (t < 0.6) return _lerp(-70, 8, Curves.easeIn.transform(t / 0.6));
    if (t < 0.8) return _lerp(8, -4, (t - 0.6) / 0.2);
    return _lerp(-4, 0, (t - 0.8) / 0.2);
  }

  static double _lerp(double a, double b, double t) => a + (b - a) * t;
}

/// All colours of the picture, derived from tokens only.
class _ArtColors {
  const _ArtColors({
    required this.disc,
    required this.saucer,
    required this.cup,
    required this.cupLight,
    required this.coffee,
    required this.steam,
    required this.dotPink,
    required this.dotAccent,
  });

  final Color disc;
  final Color saucer;
  final Color cup;
  final Color cupLight;
  final Color coffee;
  final Color steam;
  final Color dotPink;
  final Color dotAccent;

  factory _ArtColors.of(CafeColors c) {
    final accent = CafeModules.styles[CafeModule.dashboard]!.accent;
    final dark = c.isDark;
    return _ArtColors(
      disc: c.moduleChip(CafeModule.dashboard),
      saucer: Color.lerp(accent, dark ? CafePalette.dark : CafePalette.light, dark ? 0.45 : 0.62)!,
      cup: accent,
      cupLight: Color.lerp(accent, CafePalette.light, 0.25)!,
      coffee: Color.lerp(accent, CafePalette.dark, 0.65)!,
      steam: Color.lerp(c.moduleInk(CafeModule.dashboard), c.bg, dark ? 0.1 : 0.45)!,
      dotPink: CafePalette.pink.withValues(alpha: dark ? 0.35 : 0.3),
      dotAccent: accent.withValues(alpha: 0.35),
    );
  }
}

/// Background disc and the two small decorative dots (design space 300 x 300).
class _DiscPainter extends CustomPainter {
  _DiscPainter({required this.t, required this.colors});

  final double t;
  final _ArtColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 300;
    canvas.save();
    canvas.scale(k);
    final scale = 0.6 + 0.4 * t;
    canvas.drawCircle(const Offset(150, 150), 150 * scale, Paint()..color = colors.disc.withValues(alpha: colors.disc.a * t));
    canvas.drawCircle(const Offset(28, 39), 11, Paint()..color = colors.dotPink.withValues(alpha: colors.dotPink.a * t));
    canvas.drawCircle(const Offset(270, 253), 15, Paint()..color = colors.dotAccent.withValues(alpha: colors.dotAccent.a * t));
    canvas.restore();
  }

  @override
  bool shouldRepaint(_DiscPainter old) => old.t != t || old.colors != colors;
}

/// Cup, saucer and steam (design space 200 x 224, placed at 50, 38 inside the 300 x 300 art).
class _CupPainter extends CustomPainter {
  _CupPainter({required this.steamSeconds, required this.colors});

  final double steamSeconds;
  final _ArtColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 300;
    canvas.save();
    canvas.scale(k);
    canvas.translate(50, 38);

    // Steam (behind the cup).
    final steam = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    const starts = [Offset(70, 62), Offset(95, 58), Offset(120, 62)];
    for (var i = 0; i < starts.length; i++) {
      final local = steamSeconds - _WelcomeArtState.wispDelays[i];
      if (local < 0 || local >= _WelcomeArtState.wispSeconds * _WelcomeArtState._cycles) continue;
      final p = (local % _WelcomeArtState.wispSeconds) / _WelcomeArtState.wispSeconds;
      final opacity = p < 0.3 ? 0.95 * (p / 0.3) : 0.95 * (1 - (p - 0.3) / 0.7);
      final dy = 16 + (-34 - 16) * Curves.easeInOut.transform(p);
      final o = starts[i];
      final path = Path()
        ..moveTo(o.dx, o.dy + dy)
        ..cubicTo(o.dx - 9, o.dy - 10 + dy, o.dx + 9, o.dy - 18 + dy, o.dx, o.dy - 34 + dy);
      canvas.drawPath(path, steam..color = colors.steam.withValues(alpha: opacity.clamp(0.0, 1.0)));
    }

    // Saucer.
    canvas.drawOval(Rect.fromCenter(center: const Offset(95, 172), width: 152, height: 26), Paint()..color = colors.saucer);

    // Handle.
    final handle = Path()
      ..moveTo(150, 98)
      ..lineTo(158, 98)
      ..arcToPoint(const Offset(158, 132), radius: const Radius.circular(17), clockwise: true)
      ..lineTo(145, 132);
    canvas.drawPath(
      handle,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10
        ..strokeCap = StrokeCap.round
        ..color = colors.cup,
    );

    // Body and its highlight.
    final body = Path()
      ..moveTo(40, 88)
      ..lineTo(150, 88)
      ..lineTo(150, 116)
      ..cubicTo(150, 146, 128, 168, 100, 168)
      ..lineTo(90, 168)
      ..cubicTo(62, 168, 40, 146, 40, 116)
      ..close();
    canvas.drawPath(body, Paint()..color = colors.cup);
    final shine = Path()
      ..moveTo(52, 100)
      ..lineTo(66, 100)
      ..lineTo(66, 128)
      ..cubicTo(66, 140, 70, 148, 76, 152)
      ..cubicTo(60, 148, 52, 136, 52, 120)
      ..close();
    canvas.drawPath(shine, Paint()..color = colors.cupLight);

    // Coffee surface with a lighter rim.
    final rim = Rect.fromCenter(center: const Offset(95, 88), width: 110, height: 20);
    canvas.drawOval(rim, Paint()..color = colors.coffee);
    canvas.drawOval(
      rim,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..color = colors.steam,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_CupPainter old) => old.steamSeconds != steamSeconds || old.colors != colors;
}
