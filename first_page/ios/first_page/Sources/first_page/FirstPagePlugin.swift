import Flutter
import UIKit

/// The address the site's strip copied. iOS asks "Allow Paste", so it is read only when a web address was copied.
public class FirstPagePlugin: NSObject, FlutterPlugin {
  public static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "org.feeef/first_page", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(FirstPagePlugin(), channel: channel)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "read" else { return result(FlutterMethodNotImplemented) }
    whenActive {
      UIPasteboard.general.detectPatterns(for: [\.probableWebURL]) { found in
        guard case .success(let patterns) = found, patterns.contains(\.probableWebURL) else {
          return DispatchQueue.main.async { result(nil) }
        }
        // Waits for the person's answer: off the main thread.
        DispatchQueue.global(qos: .userInitiated).async {
          let copied = UIPasteboard.general.string
          DispatchQueue.main.async { result(copied) }
        }
      }
    }
  }

  /// iOS hands out nothing copied until the app is on screen.
  private func whenActive(_ run: @escaping () -> Void) {
    if UIApplication.shared.applicationState == .active { return run() }
    var seen: NSObjectProtocol?
    seen = NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
    ) { _ in
      guard let one = seen else { return }
      seen = nil
      NotificationCenter.default.removeObserver(one)
      run()
    }
  }
}
