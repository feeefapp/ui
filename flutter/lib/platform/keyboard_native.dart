import 'dart:ffi';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

const _channel = MethodChannel('feeef_ui/keyboard');

/// Reads how tall the keyboard is on screen right now (-1: unknown), or null where the finger can't
/// drag it.
Future<double Function()?> attachKeyboard() async {
  if (defaultTargetPlatform != TargetPlatform.iOS) return null;
  try {
    final address = await _channel.invokeMethod<int>('attach');
    if (address == null) return null;
    return Pointer<NativeFunction<Double Function()>>.fromAddress(address)
        .asFunction<double Function()>();
  } on MissingPluginException {
    return null;
  }
}

/// Whether the keyboard follows the finger of the drag under way.
void followFinger(bool follow) =>
    _channel.invokeMethod<void>('follow', follow).ignore();
