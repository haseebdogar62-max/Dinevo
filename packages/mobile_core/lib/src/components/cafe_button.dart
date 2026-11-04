import 'package:flutter/material.dart';

import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';
import '../theme/motion.dart';

/// Action-coloured button. The [intent] decides the colour (save = green, delete = red ...),
/// so the same action looks the same in every app. `onPressed == null` renders the
/// disabled state (for example a form that is not valid yet); there is no way to build a
/// button that looks enabled but does nothing.
class CafeButton extends StatefulWidget {
  const CafeButton({
    super.key,
    required this.intent,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expand = false,
    this.semanticLabel,
  });

  final CafeIntent intent;
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expand;
  final String? semanticLabel;

  @override
  State<CafeButton> createState() => _CafeButtonState();
}

class _CafeButtonState extends State<CafeButton> {
  bool _pressed = false;

  bool get _enabled => widget.onPressed != null && !widget.loading;

  @override
  Widget build(BuildContext context) {
    final style = CafeIntents.styles[widget.intent]!;
    final c = context.cafe;
    final reduced = CafeMotion.reduced(context);
    final fill = !_enabled && !widget.loading
        ? c.surface2
        : (_pressed ? style.fillPressed : style.fill);
    final fg = !_enabled && !widget.loading ? c.textMuted : style.label;

    final content = Row(
      mainAxisSize: widget.expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (widget.loading)
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(strokeWidth: 2.4, color: fg),
          )
        else if (widget.icon != null)
          Icon(widget.icon, size: 20, color: fg),
        if (widget.loading || widget.icon != null) const SizedBox(width: CafeSpace.x8),
        Flexible(
          child: Text(
            widget.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(color: fg),
          ),
        ),
      ],
    );

    return Semantics(
      button: true,
      enabled: _enabled,
      label: widget.semanticLabel ?? widget.label,
      excludeSemantics: true,
      child: AnimatedScale(
        // "button-hover-press": scale 0.97 on press. Under reduced motion the colour change
        // alone signals the press (strategy "fade" in the catalogue).
        scale: _pressed && !reduced ? 0.97 : 1,
        duration: CafeMotion.duration(context, CafeDurations.fast),
        curve: CafeCurves.standard,
        child: Material(
          color: fill,
          borderRadius: BorderRadius.circular(CafeRadius.md),
          child: InkWell(
            borderRadius: BorderRadius.circular(CafeRadius.md),
            onTap: _enabled ? widget.onPressed : null,
            onHighlightChanged: (v) => setState(() => _pressed = v && _enabled),
            splashFactory: reduced ? NoSplash.splashFactory : InkRipple.splashFactory,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: CafeLayout.touchTarget, minWidth: CafeLayout.touchTarget),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: CafeSpace.x20, vertical: CafeSpace.x12),
                child: content,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Gradient call-to-action (brand / ocean / royal use white labels, sunset uses a dark label).
class CafeGradientButton extends StatelessWidget {
  const CafeGradientButton({
    super.key,
    required this.gradient,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expand = false,
  });

  final CafeGradientStyle gradient;
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final enabled = onPressed != null && !loading;
    final fg = enabled || loading ? gradient.buttonLabel : c.textMuted;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: Colors.transparent,
        child: Ink(
          decoration: BoxDecoration(
            gradient: enabled || loading ? gradient.button : null,
            color: enabled || loading ? null : c.surface2,
            borderRadius: BorderRadius.circular(CafeRadius.md),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(CafeRadius.md),
            onTap: enabled ? onPressed : null,
            splashFactory: CafeMotion.reduced(context) ? NoSplash.splashFactory : InkRipple.splashFactory,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: CafeLayout.touchTarget),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: CafeSpace.x24, vertical: CafeSpace.x12),
                child: Row(
                  mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (loading)
                      SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2.4, color: fg))
                    else if (icon != null)
                      Icon(icon, size: 20, color: fg),
                    if (loading || icon != null) const SizedBox(width: CafeSpace.x8),
                    Flexible(
                      child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.labelLarge?.copyWith(color: fg)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Outlined companion to [CafeButton] for the second action on a screen (for example
/// "Create account" under "Sign in"). It takes its colour from a module accent, so both
/// buttons of a pair belong to the same colour family. Text and border use the accent's
/// readable "ink" for the active brightness (the plain accent is too dark on a dark screen).
class CafeSecondaryButton extends StatelessWidget {
  const CafeSecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.module = CafeModule.dashboard,
    this.icon,
    this.expand = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final CafeModule module;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final enabled = onPressed != null;
    final ink = enabled ? c.moduleInk(module) : c.textMuted;
    final reduced = CafeMotion.reduced(context);
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: c.surface1,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(CafeRadius.md),
          side: BorderSide(color: enabled ? ink : c.border, width: 1.5),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(CafeRadius.md),
          onTap: onPressed,
          splashFactory: reduced ? NoSplash.splashFactory : InkRipple.splashFactory,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: CafeLayout.touchTarget, minWidth: CafeLayout.touchTarget),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: CafeSpace.x20, vertical: CafeSpace.x12),
              child: Row(
                mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (icon != null) ...[Icon(icon, size: 20, color: ink), const SizedBox(width: CafeSpace.x8)],
                  Flexible(
                    child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.labelLarge?.copyWith(color: ink)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
