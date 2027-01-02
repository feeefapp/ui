import 'dart:js_interop';
import 'dart:typed_data';

@JS('fetch')
external JSPromise<_Response> _fetch(JSString url, JSObject options);

extension type _Response._(JSObject _) implements JSObject {
  external bool get ok;
  external int get status;
  external JSPromise<JSArrayBuffer> arrayBuffer();
}

/// The bytes at [url].
Future<Uint8List> readUrl(String url) async {
  Future<Uint8List> read(String cache) async {
    final options = {'mode': 'cors', 'cache': cache}.jsify()! as JSObject;
    final response = await _fetch(url.toJS, options).toDart;
    if (!response.ok) throw StateError('${response.status} for $url');
    return (await response.arrayBuffer().toDart).toDart.asUint8List();
  }

  // The page may have cached it from an <img>, without the headers that let a script read it.
  try {
    return await read('default');
  } on Object {
    return read('reload');
  }
}
