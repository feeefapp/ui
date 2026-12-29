import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _channel = MethodChannel('org.feeef/first_page');
const _read = 'first_page.read';

/// The page of [site] this app was installed from: only right after the install, null at every later start.
///
/// Call it before anything writes to [store]; an app that already kept something there was not just installed.
/// Only pages under [roots] count, since anybody can write such a link.
Future<Uri?> firstPage(SharedPreferences store, {required String site, required Set<String> roots}) async {
  final installed = store.getKeys().isEmpty;
  if (kIsWeb || store.containsKey(_read)) return null;
  await store.setBool(_read, true);
  if (!installed) return null;
  try {
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => pageOf(_sent(await _channel.invokeMethod<String>('read')), site, roots),
      TargetPlatform.iOS => pageOf(await _channel.invokeMethod<String>('read'), site, roots),
      _ => null,
    };
  } on Object {
    // No Google Play, or pasting was refused: the app opens as usual.
    return null;
  }
}

/// `to=/orders/12` in what Google Play hands over.
String? _sent(String? referrer) => referrer == null ? null : Uri.splitQueryString(referrer)['to'];

/// [address], whole or from its `/`, when it is a page of [site] under [roots].
@visibleForTesting
Uri? pageOf(String? address, String site, Set<String> roots) {
  final uri = Uri.tryParse(address?.trim() ?? '');
  if (uri == null) return null;
  final page = Uri.https(site).resolveUri(uri);
  final ours = page.scheme == 'https' && page.host == site && page.port == 443 && page.userInfo.isEmpty;
  return ours && page.path.startsWith('/') && roots.contains(page.pathSegments.firstOrNull) ? page : null;
}
