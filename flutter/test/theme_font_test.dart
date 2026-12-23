import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Future<String?> dockFont(WidgetTester tester, ThemeConfig config) async {
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: MediaQuery(
          data: const MediaQueryData(),
          child: ThemeProvider(
            config: config,
            child: const Dock(
              label: 'Dock',
              content: Text('Status'),
              children: [],
            ),
          ),
        ),
      ),
    );
    return DefaultTextStyle.of(
      tester.element(find.text('Status')),
    ).style.fontFamily;
  }

  testWidgets('glass keeps the app font', (tester) async {
    const font = 'packages/app/Face';
    expect(
      await dockFont(tester, const ThemeConfig(fontFamily: font)),
      font,
    );
  });

  testWidgets('the kit font is the default', (tester) async {
    expect(await dockFont(tester, ThemeConfig.defaults), kitFontFamily);
  });

  test('copyWith keeps and replaces the font', () {
    const config = ThemeConfig(fontFamily: 'Face');
    expect(config.copyWith(radius: 0).fontFamily, 'Face');
    expect(config.copyWith(fontFamily: 'Other').fontFamily, 'Other');
  });
}
