import 'package:flutter_test/flutter_test.dart';
import 'package:feeef_ui/scroll/metrics.dart';
void main() {
  test('floatingBarBottom', () {
    expect(floatingBarBottom(8, 34), 20); // iPhone
    expect(floatingBarBottom(8, 24), 10); // Android gestures
    expect(floatingBarBottom(8, 0), 8);
    expect(floatingBarBottom(8, 48), 56); // Android buttons
  });
}
