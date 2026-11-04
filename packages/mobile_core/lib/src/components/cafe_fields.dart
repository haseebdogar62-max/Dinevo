import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/cafe_theme.dart';
import '../theme/generated/cafe_tokens.dart';

/// Text field with the label above the box (never a floating label that disappears),
/// a visible error line with an icon (error is never shown by colour alone) and a
/// show/hide toggle for passwords.
class CafeTextField extends StatefulWidget {
  const CafeTextField({
    super.key,
    required this.label,
    required this.controller,
    this.error,
    this.hint,
    this.obscure = false,
    this.keyboardType,
    this.autofillHints,
    this.textInputAction,
    this.onSubmitted,
    this.enabled = true,
    this.showLabel = 'Show',
    this.hideLabel = 'Hide',
    this.autofocus = false,
    this.onChanged,
  });

  final String label;
  final TextEditingController controller;
  final String? error;
  final String? hint;
  final bool obscure;
  final TextInputType? keyboardType;
  final Iterable<String>? autofillHints;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;
  final bool enabled;
  final String showLabel;
  final String hideLabel;
  final bool autofocus;

  @override
  State<CafeTextField> createState() => _CafeTextFieldState();
}

class _CafeTextFieldState extends State<CafeTextField> {
  late bool _hidden = widget.obscure;

  @override
  void didUpdateWidget(CafeTextField oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Flutter reuses this State when a different field lands in the same list position
    // (for example when an error banner is inserted above the form). Without this, an
    // email field could inherit the password field's hidden state and show dots.
    if (oldWidget.obscure != widget.obscure) _hidden = widget.obscure;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final theme = Theme.of(context);
    final hasError = widget.error != null && widget.error!.isNotEmpty;
    final errorColor = CafeIntents.styles[CafeIntent.delete]!.fill;
    OutlineInputBorder border(Color color, [double width = 1.5]) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(CafeRadius.md),
          borderSide: BorderSide(color: color, width: width),
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(widget.label, style: theme.textTheme.labelMedium),
        const SizedBox(height: CafeSpace.x8),
        TextField(
          controller: widget.controller,
          enabled: widget.enabled,
          obscureText: _hidden,
          autofocus: widget.autofocus,
          keyboardType: widget.keyboardType,
          autofillHints: widget.autofillHints,
          textInputAction: widget.textInputAction,
          onSubmitted: widget.onSubmitted,
          onChanged: widget.onChanged,
          enableSuggestions: !widget.obscure,
          autocorrect: !widget.obscure,
          style: theme.textTheme.bodyLarge,
          decoration: InputDecoration(
            hintText: widget.hint,
            hintStyle: theme.textTheme.bodyLarge?.copyWith(color: c.textMuted),
            filled: true,
            fillColor: c.surface1,
            contentPadding: const EdgeInsets.symmetric(horizontal: CafeSpace.x16, vertical: CafeSpace.x16),
            border: border(c.borderStrong),
            enabledBorder: border(hasError ? errorColor : c.borderStrong),
            focusedBorder: border(hasError ? errorColor : c.focus, 2.5),
            disabledBorder: border(c.border),
            suffixIcon: widget.obscure
                ? Semantics(
                    button: true,
                    label: _hidden ? widget.showLabel : widget.hideLabel,
                    child: IconButton(
                      constraints: const BoxConstraints(minWidth: CafeLayout.touchTarget, minHeight: CafeLayout.touchTarget),
                      icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: c.textSecondary),
                      onPressed: () => setState(() => _hidden = !_hidden),
                    ),
                  )
                : null,
          ),
        ),
        if (hasError)
          Padding(
            padding: const EdgeInsets.only(top: CafeSpace.x8),
            child: Semantics(
              liveRegion: true,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.error_outline, size: 18, color: errorColor),
                  const SizedBox(width: CafeSpace.x8),
                  Expanded(child: Text(widget.error!, style: theme.textTheme.bodySmall?.copyWith(color: errorColor))),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// Six-box one-time-code input. One real (invisible) text field owns the text, so paste,
/// keyboard SMS/autofill suggestions and backspace all work normally; the boxes only
/// display it. [onCompleted] fires once when [length] digits are present.
class CafeOtpField extends StatefulWidget {
  const CafeOtpField({
    super.key,
    required this.label,
    required this.onCompleted,
    this.length = 6,
    this.error,
    this.enabled = true,
    this.autofocus = true,
  });

  final String label;
  final int length;
  final ValueChanged<String> onCompleted;
  final String? error;
  final bool enabled;
  final bool autofocus;

  @override
  State<CafeOtpField> createState() => CafeOtpFieldState();
}

/// Public so a parent can call [clear] through a GlobalKey after a failed attempt.
class CafeOtpFieldState extends State<CafeOtpField> {
  final _controller = TextEditingController();
  final _focus = FocusNode();
  bool _fired = false;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onChange);
    _focus.addListener(() => setState(() {}));
  }

  void _onChange() {
    final v = _controller.text;
    setState(() {});
    if (v.length == widget.length && !_fired) {
      _fired = true;
      widget.onCompleted(v);
    } else if (v.length < widget.length) {
      _fired = false;
    }
  }

  /// Clears the input (called by the parent after a failed attempt).
  void clear() {
    _controller.clear();
    _fired = false;
  }

  @override
  void dispose() {
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cafe;
    final theme = Theme.of(context);
    final text = _controller.text;
    final hasError = widget.error != null && widget.error!.isNotEmpty;
    final errorColor = CafeIntents.styles[CafeIntent.delete]!.fill;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(widget.label, style: theme.textTheme.labelMedium),
        const SizedBox(height: CafeSpace.x8),
        Semantics(
          textField: true,
          label: widget.label,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => _focus.requestFocus(),
            child: Stack(
              children: [
                // Digits are always shown left-to-right, also in an RTL (Urdu) layout.
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      for (var i = 0; i < widget.length; i++)
                        Container(
                          width: 46,
                          height: 56,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: c.surface1,
                            borderRadius: BorderRadius.circular(CafeRadius.md),
                            border: Border.all(
                              color: hasError
                                  ? errorColor
                                  : (_focus.hasFocus && i == text.length.clamp(0, widget.length - 1) ? c.focus : c.borderStrong),
                              width: _focus.hasFocus && i == text.length.clamp(0, widget.length - 1) ? 2.5 : 1.5,
                            ),
                          ),
                          child: Text(i < text.length ? text[i] : '', style: theme.textTheme.titleLarge),
                        ),
                    ],
                  ),
                ),
                // The real input, stretched over the boxes but invisible.
                Positioned.fill(
                  child: Opacity(
                    opacity: 0.0,
                    child: TextField(
                      controller: _controller,
                      focusNode: _focus,
                      enabled: widget.enabled,
                      autofocus: widget.autofocus,
                      keyboardType: TextInputType.number,
                      autofillHints: const [AutofillHints.oneTimeCode],
                      inputFormatters: [
                        FilteringTextInputFormatter.digitsOnly,
                        LengthLimitingTextInputFormatter(widget.length),
                      ],
                      enableSuggestions: false,
                      autocorrect: false,
                      showCursor: false,
                      enableInteractiveSelection: false,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (hasError)
          Padding(
            padding: const EdgeInsets.only(top: CafeSpace.x8),
            child: Semantics(
              liveRegion: true,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.error_outline, size: 18, color: errorColor),
                  const SizedBox(width: CafeSpace.x8),
                  Expanded(child: Text(widget.error!, style: theme.textTheme.bodySmall?.copyWith(color: errorColor))),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
