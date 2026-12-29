import 'package:first_page/first_page.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

const roots = {'orders', 'shops'};

Future<Uri?> start(TargetPlatform phone, String? told, {Map<String, Object> kept = const {}, int times = 1}) async {
  debugDefaultTargetPlatformOverride = phone;
  SharedPreferences.setMockInitialValues(kept);
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
    const MethodChannel('org.feeef/first_page'),
    (_) async => told,
  );
  final store = await SharedPreferences.getInstance();
  Uri? page;
  for (var i = 0; i < times; i++) {
    page = await firstPage(store, site: 'feeef.store', roots: roots);
  }
  debugDefaultTargetPlatformOverride = null;
  return page;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final order = Uri.parse('https://feeef.store/orders/12?a=b');

  test('Android: the page Google Play hands over', () async {
    final told = 'to=${Uri.encodeQueryComponent('/orders/12?a=b')}';
    expect(await start(TargetPlatform.android, told), order);
    expect(await start(TargetPlatform.android, 'utm_source=google-play&utm_medium=organic'), null);
    expect(await start(TargetPlatform.android, null), null);
  });

  test('iPhone: the page that was copied', () async {
    expect(await start(TargetPlatform.iOS, '$order'), order);
    expect(await start(TargetPlatform.iOS, 'https://example.com/orders/12'), null);
  });

  test('only right after an install, and once', () async {
    expect(await start(TargetPlatform.iOS, '$order', kept: {'language': 'ar'}), null);
    expect(await start(TargetPlatform.iOS, '$order', times: 2), null);
  });

  test('never another site, nor a page outside the roots', () {
    for (final one in [
      '//evil.com/orders', 'https://evil.com/orders', 'http://feeef.store/orders', 'https://feeef.store:8/orders',
      'https://me@feeef.store/orders', 'javascript:alert(1)', '/auth/code?auth_code=x', '/orders/../auth', '/', '', null, //
    ]) {
      expect(pageOf(one, 'feeef.store', roots), null, reason: '$one');
    }
  });
}
