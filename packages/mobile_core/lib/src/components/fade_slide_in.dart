import 'dart:async';

import 'package:flutter/widgets.dart';

import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';

/// "fade-slide-in": content eases in from 16 px below. Under reduced motion it only fades (100 ms).
/// [delay] staggers siblings (for example 60 ms per item).
class FadeSlideIn extends StatefulWidget {
  const FadeSlideIn({super.key, required this.child, this.delay = Duration.zero});

  final Widget child;
  final Duration delay;

  @override
  State<FadeSlideIn> createState() => _FadeSlideInState();
}

class _FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(vsync: this);
  Timer? _timer;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final reduced = CafeMotion.reduced(context);
    _ctl.duration = CafeMotion.duration(context, CafeDurations.base);
    if (reduced || widget.delay == Duration.zero) {
      _ctl.forward();
    } else {
      _timer = Timer(widget.delay, () {
        if (mounted) unawaited(_ctl.forward());
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = CafeMotion.reduced(context);
    final curved = CurvedAnimation(parent: _ctl, curve: CafeCurves.decelerate);
    return FadeTransition(
      opacity: curved,
      child: reduced
          ? widget.child
          : SlideTransition(
              position: Tween<Offset>(begin: const Offset(0, 16 / 100), end: Offset.zero).animate(curved),
              child: widget.child,
            ),
    );
  }
}
