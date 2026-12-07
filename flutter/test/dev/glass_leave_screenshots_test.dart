// Renders a toolbar losing its middle group, frame by frame, over a striped backdrop: the group's
// glass must leave with it on the first frame, never sliding into a neighbour:
// flutter test --enable-impeller test/dev/glass_leave_screenshots_test.dart --dart-define=LEAVE_SHOTS=true
// → build/glass-leave/<frame>.png
import 'dart:io';
import 'dart:ui' as ui;

import 'package:feeef_ui/feeef_ui.dart';
import 'package:feeef_ui/glass/refraction_filter.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

const _enabled = bool.fromEnvironment('LEAVE_SHOTS');

class _Stripes extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFFEF6C3B), Color(0xFF3FA36B), Color(0xFF2F6FDF)],
        ).createShader(rect),
    );
    final stripe = Paint()..color = const Color(0x8C000000);
    for (var x = 0.0; x < size.width; x += 14) {
      canvas.drawRect(Rect.fromLTWH(x, 0, 2, size.height), stripe);
    }
  }

  @override
  bool shouldRepaint(_Stripes old) => false;
}

void main() {
  for (final keyed in [true, false]) {
    testWidgets('a group leaves with its glass (keyed: $keyed)', (
      tester,
    ) async {
      await tester.runAsync(() async {
        GlassRefraction.debugProgram = await ui.FragmentProgram.fromAsset(
          'shaders/glass_refraction.frag',
        );
      });
      tester.view.physicalSize = const Size(900, 240);
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      final out = Directory('build/glass-leave')..createSync(recursive: true);
      final shot = GlobalKey();
      var show = true;
      late StateSetter set;
      Widget group(String id) => ToolbarGroup(
        key: keyed ? ValueKey(id) : null,
        label: id,
        glassId: id,
        children: [
          for (final icon in const [
            LucideBold(),
            LucideItalic(),
            LucideUnderline(),
          ])
            IconButton(
              appearance: ButtonAppearance.toolbar,
              ariaLabel: id,
              onClick: () {},
              icon: icon,
            ),
        ],
      );
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: ThemeProvider(
            config: const ThemeConfig(performance: Performance.full),
            child: RepaintBoundary(
              key: shot,
              child: CustomPaint(
                painter: _Stripes(),
                child: Center(
                  child: GlassContainer(
                    spacing: 16,
                    child: StatefulBuilder(
                      builder: (context, setState) {
                        set = setState;
                        return Row(
                          mainAxisSize: MainAxisSize.min,
                          spacing: 10,
                          children: [
                            group('a'),
                            if (show) group('b'),
                            group('c'),
                          ],
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      for (var i = 0; i < 25; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      Future<void> capture(String name) async {
        await tester.runAsync(() async {
          final boundary =
              shot.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          final layer = boundary.debugLayer! as OffsetLayer;
          final image = await layer.toImage(
            Offset.zero & boundary.size,
            pixelRatio: 2,
          );
          final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
          File('${out.path}/${keyed ? 'keyed' : 'unkeyed'}-$name.png')
              .writeAsBytesSync(bytes!.buffer.asUint8List());
          image.dispose();
        });
      }

      await capture('0-before');
      set(() => show = false);
      await tester.pump();
      await capture('1-removed');
      for (var i = 1; i <= 12; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        if (i % 3 == 0) await capture('${i + 1}-${i * 16}ms');
      }
      await tester.pumpAndSettle();
      await capture('99-settled');
    }, skip: !_enabled);
  }
}
