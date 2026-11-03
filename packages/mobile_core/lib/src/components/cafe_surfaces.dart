import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';

/// Card surface. Tappable cards lift on press (card-hover); static cards just sit on the surface.
class CafeCard extends StatelessWidget {
  const CafeCard({super.key, required this.child, this.onTap, this.padding = const EdgeInsets.all(CafeSpace.x16), this.semanticLabel});

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final card = Container(
      decoration: BoxDecoration(
        color: c.surface1,
        borderRadius: BorderRadius.circular(CafeRadius.lg),
        border: Border.all(color: c.border),
        boxShadow: c.shadows.take(1).toList(),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(CafeRadius.lg),
          onTap: onTap,
          splashFactory: CafeMotion.reduced(context) ? NoSplash.splashFactory : InkRipple.splashFactory,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
    return semanticLabel == null ? card : Semantics(label: semanticLabel, container: true, child: card);
  }
}

/// Dashboard number tile. A `null` [value] means "not available" (no permission, request
/// failed, not loaded) and is shown as an em dash with a spoken hint - never as a fake 0.
class StatCard extends StatefulWidget {
  const StatCard({
    super.key,
    required this.label,
    required this.value,
    required this.module,
    required this.icon,
    this.unavailableHint = 'Not available',
  });

  final String label;
  final int? value;
  final CafeModule module;
  final IconData icon;
  final String unavailableHint;

  @override
  State<StatCard> createState() => _StatCardState();
}

class _StatCardState extends State<StatCard> with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(vsync: this, duration: CafeDurations.emphasized);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    // count-up: "jump" under reduced motion - the final number is shown at once.
    if (CafeMotion.reduced(context) || widget.value == null) {
      _ctl.value = 1;
    } else {
      _ctl.forward();
    }
  }

  @override
  void didUpdateWidget(StatCard old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) {
      if (CafeMotion.reduced(context) || widget.value == null) {
        _ctl.value = 1;
      } else {
        _ctl.forward(from: 0);
      }
    }
  }

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final theme = Theme.of(context);
    final ink = c.moduleInk(widget.module);
    final v = widget.value;

    // One announcement per tile ("Staff: Not available" / "Branches: 12"): the final number, never the
    // counting frames. The visual content below is excluded so a screen reader does not read it twice.
    final spoken = v == null ? '${widget.label}: ${widget.unavailableHint}' : '${widget.label}: $v';
    return CafeCard(
      semanticLabel: spoken,
      child: ExcludeSemantics(
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(color: c.moduleChip(widget.module), borderRadius: BorderRadius.circular(CafeRadius.md)),
              child: Icon(widget.icon, color: ink),
            ),
            const SizedBox(width: CafeSpace.x16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(widget.label, style: theme.textTheme.bodyMedium?.copyWith(color: c.textSecondary)),
                  const SizedBox(height: CafeSpace.x4),
                  if (v == null)
                    Text('\u2014', style: theme.textTheme.headlineSmall)
                  else
                    AnimatedBuilder(
                      animation: _ctl,
                      builder: (context, _) {
                        final shown = (v * CafeCurves.decelerate.transform(_ctl.value)).round();
                        return Text('$shown', style: theme.textTheme.headlineSmall?.copyWith(color: ink));
                      },
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

IconData _statusIcon(CafeStatus s) {
  switch (s) {
    case CafeStatus.placed:
      return Icons.receipt_long_outlined;
    case CafeStatus.accepted:
      return Icons.thumb_up_alt_outlined;
    case CafeStatus.preparing:
      return Icons.local_fire_department_outlined;
    case CafeStatus.ready:
      return Icons.notifications_active_outlined;
    case CafeStatus.outForDelivery:
      return Icons.delivery_dining_outlined;
    case CafeStatus.completed:
      return Icons.check_circle_outline;
    case CafeStatus.cancelled:
      return Icons.cancel_outlined;
    case CafeStatus.pendingVerification:
      return Icons.hourglass_top_outlined;
    case CafeStatus.verified:
      return Icons.verified_outlined;
  }
}

/// Status pill: always icon + text + colour, so status is never colour-only.
class StatusBadge extends StatelessWidget {
  const StatusBadge({super.key, required this.status, this.urdu = false});

  final CafeStatus status;
  final bool urdu;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final style = CafeStatuses.styles[status]!;
    final fg = c.statusFg(status);
    final label = urdu ? style.labelUr : style.labelEn;
    return Semantics(
      label: label,
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: CafeSpace.x12, vertical: CafeSpace.x4),
        decoration: BoxDecoration(color: c.statusBg(status), borderRadius: BorderRadius.circular(CafeRadius.full)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(_statusIcon(status), size: 16, color: fg),
            const SizedBox(width: CafeSpace.x4),
            Text(label, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: fg)),
          ],
        ),
      ),
    );
  }
}

/// Honest empty state: says what is missing and, when there is one, offers the real next action.
class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.title, this.message, this.action});

  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(CafeSpace.x24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(color: c.surface2, shape: BoxShape.circle),
              child: Icon(icon, size: 32, color: c.textSecondary),
            ),
            const SizedBox(height: CafeSpace.x16),
            Text(title, style: theme.textTheme.titleMedium, textAlign: TextAlign.center),
            if (message != null) ...[
              const SizedBox(height: CafeSpace.x8),
              Text(message!, style: theme.textTheme.bodyMedium?.copyWith(color: c.textSecondary), textAlign: TextAlign.center),
            ],
            if (action != null) ...[const SizedBox(height: CafeSpace.x20), action!],
          ],
        ),
      ),
    );
  }
}

/// Loading placeholder with a shimmer sweep ("skeleton-shimmer"). Under reduced motion it is a
/// still block (strategy "static").
class Skeleton extends StatefulWidget {
  const Skeleton({super.key, this.width, this.height = 16, this.radius = CafeRadius.sm});

  final double? width;
  final double height;
  final double radius;

  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton> with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (CafeMotion.reduced(context)) {
      _ctl.stop();
    } else if (!_ctl.isAnimating) {
      _ctl.repeat();
    }
  }

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _ctl,
        builder: (context, _) {
          final t = _ctl.value;
          return Container(
            width: widget.width,
            height: widget.height,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(widget.radius),
              gradient: LinearGradient(
                begin: Alignment(-1.5 + 3 * t, 0),
                end: Alignment(-0.5 + 3 * t, 0),
                colors: [c.surface2, c.shimmer, c.surface2],
                stops: const [0.0, 0.5, 1.0],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Animated check mark drawn once (success-check). Under reduced motion it appears already drawn.
class SuccessCheck extends StatefulWidget {
  const SuccessCheck({super.key, this.size = 72});

  final double size;

  @override
  State<SuccessCheck> createState() => _SuccessCheckState();
}

class _SuccessCheckState extends State<SuccessCheck> with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(vsync: this, duration: CafeDurations.emphasized);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (CafeMotion.reduced(context)) {
      _ctl.value = 1;
    } else {
      _ctl.forward();
    }
  }

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final green = CafeIntents.styles[CafeIntent.confirm]!;
    return Semantics(
      label: 'Success',
      child: AnimatedBuilder(
        animation: _ctl,
        builder: (context, _) => CustomPaint(
          size: Size.square(widget.size),
          painter: _CheckPainter(progress: CafeCurves.emphasized.transform(_ctl.value), color: green.fill),
        ),
      ),
    );
  }
}

class _CheckPainter extends CustomPainter {
  _CheckPainter({required this.progress, required this.color});

  final double progress;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final ring = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.width * 0.07
      ..strokeCap = StrokeCap.round;
    final r = size.width / 2 - ring.strokeWidth;
    final center = size.center(Offset.zero);
    // First 60 % of the timeline draws the ring, the rest draws the tick.
    final ringP = (progress / 0.6).clamp(0.0, 1.0);
    canvas.drawArc(Rect.fromCircle(center: center, radius: r), -math.pi / 2, 2 * math.pi * ringP, false, ring);

    final tickP = ((progress - 0.6) / 0.4).clamp(0.0, 1.0);
    if (tickP <= 0) return;
    final a = Offset(size.width * 0.30, size.height * 0.52);
    final b = Offset(size.width * 0.45, size.height * 0.67);
    final d = Offset(size.width * 0.72, size.height * 0.37);
    final path = Path()..moveTo(a.dx, a.dy);
    final firstLen = (b - a).distance;
    final secondLen = (d - b).distance;
    final drawn = (firstLen + secondLen) * tickP;
    if (drawn <= firstLen) {
      final p = a + (b - a) * (drawn / firstLen);
      path.lineTo(p.dx, p.dy);
    } else {
      path.lineTo(b.dx, b.dy);
      final p = b + (d - b) * ((drawn - firstLen) / secondLen);
      path.lineTo(p.dx, p.dy);
    }
    canvas.drawPath(path, ring);
  }

  @override
  bool shouldRepaint(_CheckPainter old) => old.progress != progress || old.color != color;
}
