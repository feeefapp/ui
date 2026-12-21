import 'package:feeef_ui/theme.dart';
import 'package:feeef_ui/workspace/scaffold.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Widget app(Widget child, {TextDirection direction = TextDirection.ltr}) =>
    WidgetsApp(
      color: const Color(0xFF000000),
      builder: (context, _) => Directionality(
        textDirection: direction,
        child: FocusScope(
          autofocus: true,
          child: ThemeProvider(
            brightness: Brightness.light,
            child: Overlay(
              initialEntries: [OverlayEntry(builder: (_) => child)],
            ),
          ),
        ),
      ),
    );

/// The scaffold's ground pixel field animates forever (like the web kit's), so pump fixed time.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 20; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

const panelKey = Key('panel');
const pageKey = Key('page');

/// Counts how often the widget under it is created: a page that is rebuilt from scratch shows.
class Counter extends StatefulWidget {
  const Counter({super.key});
  static int inits = 0;
  @override
  State<Counter> createState() => _CounterState();
}

class _CounterState extends State<Counter> {
  @override
  void initState() {
    super.initState();
    Counter.inits++;
  }

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

/// What a test changes and reads while the scaffold stays mounted.
class Rig {
  final open = ValueNotifier(true);
  final width = ValueNotifier<double?>(null);
  final widths = <double>[];
  EdgeInsets padding = EdgeInsets.zero;
}

Widget scaffold(
  Rig rig, {
  bool overlay = true,
  bool? compact,
  bool resizable = true,
  bool release = false,
  Widget Function(Rig)? page,
  Widget Function(Rig)? panel,
}) => ValueListenableBuilder<bool>(
  valueListenable: rig.open,
  builder: (context, open, _) => ValueListenableBuilder<double?>(
    valueListenable: rig.width,
    builder: (context, width, _) => Scaffold(
      extendBodyBehindSidebar: overlay,
      compact: compact,
      // Closed with a flag it slides away with its content; with no panel at all, at once.
      endSide: release && !open
          ? null
          : (panel?.call(rig) ?? const SizedBox.expand(key: panelKey)),
      endSideOpen: open,
      endSideLabel: 'Assistant',
      endSideWidth: width,
      onEndSideWidthChange: rig.widths.add,
      endSideResizable: resizable,
      renderViewport: (context, _, _) {
        rig.padding = MediaQuery.paddingOf(context);
        return page?.call(rig) ?? const SizedBox.expand(key: pageKey);
      },
    ),
  ),
);

Finder get edge => find.bySemanticsLabel('Resize the side panel');

void main() {
  setUp(() => Counter.inits = 0);

  for (final direction in TextDirection.values) {
    testWidgets(
      'over a full viewport the panel sits at the end and its width reaches the page ($direction)',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(1200, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));
        final rig = Rig();
        await tester.pumpWidget(app(scaffold(rig), direction: direction));
        await settle(tester);
        final rtl = direction == TextDirection.rtl;

        expect(
          tester.getRect(find.byKey(pageKey)),
          const Rect.fromLTWH(0, 0, 1200, 800),
          reason: 'the page keeps the whole window',
        );
        // The glass is 420 wide, one shell gap (8) from the window's end, top and bottom.
        expect(
          tester.getRect(find.byKey(panelKey)),
          rtl
              ? const Rect.fromLTRB(8, 8, 428, 792)
              : const Rect.fromLTRB(772, 8, 1192, 792),
        );
        expect(rig.padding.horizontal, 428);
        expect(rtl ? rig.padding.left : rig.padding.right, 428);
        expect(rtl ? rig.padding.right : rig.padding.left, 0);
      },
    );
  }

  testWidgets('beside a framed page the panel takes its own column', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig, overlay: false)));
    await settle(tester);
    final page = tester.getRect(find.byKey(pageKey));
    final panel = tester.getRect(find.byKey(panelKey));
    expect(panel, const Rect.fromLTRB(772, 8, 1192, 792));
    expect(page.right, lessThanOrEqualTo(panel.left));
    expect(page.width, lessThan(1200 - 420));
    expect(rig.padding.right, 0, reason: 'the page was narrowed, not padded');
  });

  testWidgets('a compact window never shows the panel', (tester) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig, compact: true)));
    await settle(tester);
    expect(find.byKey(panelKey), findsNothing);
    expect(rig.padding, EdgeInsets.zero);
    expect(tester.getRect(find.byKey(pageKey)).width, 390);
  });

  testWidgets('with no panel given it closes at once, empty', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig, release: true)));
    await settle(tester);
    expect(find.byKey(panelKey), findsOneWidget);
    rig.open.value = false;
    await tester.pump();
    expect(find.byKey(panelKey), findsNothing);
    await tester.pump(const Duration(milliseconds: 110));
    expect(
      rig.padding.right,
      inInclusiveRange(1, 427),
      reason: 'still sliding',
    );
    await settle(tester);
    expect(rig.padding.right, 0);
  });

  testWidgets('opening and closing slide the room, the page stays put', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final rig = Rig()..open.value = false;
    await tester.pumpWidget(
      app(scaffold(rig, page: (_) => const Counter(key: ValueKey('p')))),
    );
    await settle(tester);
    expect(rig.padding.right, 0);
    expect(find.byKey(panelKey), findsNothing);

    rig.open.value = true;
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 110));
    expect(rig.padding.right, inInclusiveRange(1, 427), reason: 'mid-slide');
    await settle(tester);
    expect(rig.padding.right, 428);
    expect(find.byKey(panelKey), findsOneWidget);

    rig.open.value = false;
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 110));
    expect(rig.padding.right, inInclusiveRange(1, 427), reason: 'mid-slide');
    expect(
      find.byKey(panelKey),
      findsOneWidget,
      reason: 'it slides away with its content',
    );
    await settle(tester);
    expect(rig.padding.right, 0);
    expect(find.byKey(panelKey), findsNothing, reason: 'then it is dropped');

    rig.open.value = true;
    await settle(tester);
    expect(
      Counter.inits,
      1,
      reason: 'the panel coming and going never rebuilds the page',
    );
  });

  for (final overlay in [true, false]) {
    testWidgets(
      'a widget moving between the page and the panel keeps its state (overlay: $overlay)',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(1200, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));
        final moving = GlobalKey();
        final pinned = ValueNotifier(false);
        await tester.pumpWidget(
          app(
            ValueListenableBuilder<bool>(
              valueListenable: pinned,
              builder: (context, on, _) => Scaffold(
                extendBodyBehindSidebar: overlay,
                endSide: on ? Counter(key: moving) : null,
                renderViewport: (context, _, _) =>
                    on ? const SizedBox.expand() : Counter(key: moving),
              ),
            ),
          ),
        );
        await settle(tester);
        expect(Counter.inits, 1);

        pinned.value = true;
        await tester.pump();
        expect(tester.takeException(), isNull);
        await settle(tester);
        expect(Counter.inits, 1, reason: 'card → panel in the same frame');

        pinned.value = false;
        await tester.pump();
        expect(tester.takeException(), isNull);
        await settle(tester);
        expect(Counter.inits, 1, reason: 'panel → card in the same frame');
      },
    );
  }

  testWidgets('dragging the edge resizes the panel within its limits', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig)));
    await settle(tester);
    expect(tester.getCenter(edge).dx, 772, reason: "on the glass's inner edge");

    await tester.drag(edge, const Offset(-60, 0));
    await settle(tester);
    expect(rig.widths.last, 480);
    expect(tester.getSize(find.byKey(panelKey)).width, 480);
    expect(rig.padding.right, 488, reason: 'the page follows the panel');

    await tester.drag(edge, const Offset(-500, 0));
    await settle(tester);
    expect(rig.widths.last, 640, reason: 'the widest the panel goes');
    expect(tester.getSize(find.byKey(panelKey)).width, 640);

    await tester.drag(edge, const Offset(900, 0));
    await settle(tester);
    expect(rig.widths.last, 320, reason: 'the narrowest it goes');
    expect(tester.getSize(find.byKey(panelKey)).width, 320);
    semantics.dispose();
  });

  testWidgets('in RTL the edge is dragged toward the right to widen', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig), direction: TextDirection.rtl));
    await settle(tester);
    expect(tester.getCenter(edge).dx, 428);
    await tester.drag(edge, const Offset(80, 0));
    await settle(tester);
    expect(rig.widths.last, 500);
    expect(rig.padding.left, 508);
    semantics.dispose();
  });

  testWidgets('a controlled width follows the parent', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final rig = Rig()..width.value = 380;
    await tester.pumpWidget(app(scaffold(rig)));
    await settle(tester);
    expect(tester.getSize(find.byKey(panelKey)).width, 380);
    rig.width.value = 500;
    await settle(tester);
    expect(tester.getSize(find.byKey(panelKey)).width, 500);
    expect(rig.padding.right, 508);
  });

  testWidgets('a fixed panel has no edge to grab', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final rig = Rig();
    await tester.pumpWidget(app(scaffold(rig, resizable: false)));
    await settle(tester);
    expect(edge, findsNothing);
    expect(find.bySemanticsLabel('Assistant'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('focus leaves the panel for the page when the panel goes', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1200, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final node = FocusNode(debugLabel: 'in the panel');
    addTearDown(node.dispose);
    final rig = Rig();
    await tester.pumpWidget(
      app(
        scaffold(
          rig,
          panel: (_) => Focus(
            focusNode: node,
            autofocus: true,
            child: const SizedBox.expand(key: panelKey),
          ),
        ),
      ),
    );
    await settle(tester);
    expect(node.hasFocus, isTrue);

    rig.open.value = false;
    await settle(tester);
    expect(node.hasFocus, isFalse);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'Workspace main');
  });
}
