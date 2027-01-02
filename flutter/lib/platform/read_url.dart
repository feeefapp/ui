import 'dart:io';

import 'package:flutter/foundation.dart';

/// The bytes at [url]. The web has its own (read_url_web.dart).
Future<Uint8List> readUrl(String url) async {
  final client = HttpClient();
  try {
    final response = await (await client.getUrl(Uri.parse(url))).close();
    if (response.statusCode != 200) {
      throw HttpException('${response.statusCode}', uri: Uri.parse(url));
    }
    return await consolidateHttpClientResponseBytes(response);
  } finally {
    client.close();
  }
}
