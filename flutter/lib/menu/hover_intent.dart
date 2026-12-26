import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

/// How long a mouse rests on a submenu's row before it opens (`SUBMENU_REST` on the web).
const submenuRest = Duration(milliseconds: 250);

/// Calls [onIntent] once a mouse moved onto [child] and then rested there: a row it only passes over
/// does nothing, nor does one that appears under a still pointer.
class HoverIntent extends StatefulWidget {
  const HoverIntent({super.key, required this.onIntent, required this.child});

  /// Null while there is nothing to open.
  final VoidCallback? onIntent;
  final Widget child;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(ObjectFlagProperty<VoidCallback?>.has('onIntent', onIntent));
  }

  @override
  State<HoverIntent> createState() => _HoverIntentState();
}

class _HoverIntentState extends State<HoverIntent> {
  Timer? _rest;
  Offset? _at;

  void _moved(Offset position) {
    // A hand is never quite still.
    if (_at case final at? when (position - at).distance < 3) return;
    _at = position;
    _rest?.cancel();
    _rest = Timer(submenuRest, () => widget.onIntent?.call());
  }

  void _left() {
    _rest?.cancel();
    _at = null;
  }

  @override
  void dispose() {
    _rest?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MouseRegion(
    opaque: false,
    onHover: (event) => _moved(event.position),
    onExit: (_) => _left(),
    // A click already decided.
    child: Listener(onPointerDown: (_) => _rest?.cancel(), child: widget.child),
  );
}
