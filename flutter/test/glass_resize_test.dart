import 'package:feeef_ui/feeef_ui.dart';
import 'package:feeef_ui/glass/transitions.dart' show glassWindowResized;
import 'package:flutter/widgets.dart' hide Action;
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

void main() {
  test('a window resize with the same bubbles at their own sizes moves the glass with it', () {
    Rect r(double x, [double width = 44]) => Rect.fromLTWH(x, 0, width, 44);
    final before = {'select': r(900), 'filters': r(820, 70)};
    final after = {'select': r(860), 'filters': r(780, 70)};
    expect(
      glassWindowResized(
        const Size(1000, 60),
        const Size(960, 60),
        before,
        after,
      ),
      isTrue,
    );
    expect(
      glassWindowResized(
        const Size(960, 60),
        const Size(960, 60),
        before,
        after,
      ),
      isFalse,
    );
    expect(
      glassWindowResized(const Size(1000, 60), const Size(960, 60), before, {
        'select': r(860),
        'filters': r(760, 90),
      }),
      isFalse,
    );
    expect(
      glassWindowResized(const Size(1000, 60), const Size(960, 60), before, {
        'select': r(860),
      }),
      isFalse,
    );
    expect(
      glassWindowResized(null, const Size(960, 60), before, after),
      isFalse,
    );
  });

  testWidgets(
    'right to left, narrowing the window: the glass stays on its bubbles every frame',
    (tester) async {
      Widget at(double width) => host(
        SizedBox(
          width: width,
          height: 60,
          child: GlassScope(
            child: Row(
              children: [
                for (final label in ['Select', 'Filters'])
                  ToolbarGroup(
                    label: label,
                    children: [
                      IconButton(
                        appearance: ButtonAppearance.toolbar,
                        ariaLabel: label,
                        onClick: () {},
                        icon: const SizedBox(width: 20, height: 20),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ),
        direction: TextDirection.rtl,
      );
      Finder glass() => find.byType(GlassContainer).first;
      List<Rect> glassRects() {
        final origin = tester.getTopLeft(glass());
        return [
          for (final path in GlassContainer.debugPathsOf(
            tester.element(glass()),
          ))
            for (final s in path.shapes)
              Rect.fromLTWH(s.x, s.y, s.width, s.height).shift(origin),
        ]..sort((a, b) => a.left.compareTo(b.left));
      }

      List<Rect> bubbleRects() => [
        for (final label in ['Select', 'Filters'])
          tester.getRect(
            find.byWidgetPredicate(
              (w) => w is ToolbarGroup && w.label == label,
            ),
          ),
      ]..sort((a, b) => a.left.compareTo(b.left));

      // The window itself narrows, the row filling it.
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      tester.view.physicalSize = const Size(400, 600);
      await tester.pumpWidget(at(400));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      for (final width in const <double>[380, 360, 340, 320]) {
        tester.view.physicalSize = Size(width, 600);
        await tester.pumpWidget(at(width));
        await tester.pump();
        await tester.pump();
        final shapes = glassRects();
        final bubbles = bubbleRects();
        expect(shapes, hasLength(2));
        for (var i = 0; i < 2; i++) {
          expect(
            shapes[i].center.dx,
            closeTo(bubbles[i].center.dx, 0.5),
            reason: 'width $width',
          );
        }
      }
    },
  );
}
