import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'container.dart';
import 'material.dart';
import 'member.dart';

/// The glass of a menu or popover: one shape in the thick menu material behind [child], fading with
/// the panel it sits in ([PanelFade]). The twin of the web kit's `SurfaceGlass`.
class SurfaceGlass extends StatelessWidget {
  const SurfaceGlass({super.key, required this.radius, required this.child});
  final double radius;
  final Widget child;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DoubleProperty('radius', radius));
  }

  @override
  Widget build(BuildContext context) {
    final fade = PanelFade.of(context);
    return GlassContainer(
      material: GlassKind.menu,
      interactive: false,
      adaptive: false,
      fade: fade,
      child: GlassMemberBox(
        radius: radius,
        motion: GlassMotion.follow,
        // It always has its container.
        standalone: (child) => child,
        child: FadeTransition(
          opacity: fade,
          // The content starts its own glass layer: glass in it never joins this shape.
          child: GlassLayer(
            child: PanelFade(opacity: kAlwaysCompleteAnimation, child: child),
          ),
        ),
      ),
    );
  }
}

/// How visible the floating panel around [child] is. The panel can't fade as a whole: an opacity
/// above a backdrop filter stops its blur, which would snap in as the fade ends. So each painted
/// part fades itself.
class PanelFade extends InheritedWidget {
  const PanelFade({super.key, required this.opacity, required super.child});
  final Animation<double> opacity;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<Animation<double>>('opacity', opacity));
  }

  static Animation<double> of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PanelFade>()?.opacity ??
      kAlwaysCompleteAnimation;

  @override
  bool updateShouldNotify(PanelFade old) => old.opacity != opacity;
}
