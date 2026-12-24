import Flutter
import UIKit

/// Lets the finger drag the real keyboard, as in any UIKit scroll view, and tells Dart where the
/// keyboard is. `KeyboardScope` (lib/platform/keyboard_scope.dart) is its only client.
///
/// UIKit moves the keyboard for a scroll view with `keyboardDismissMode = .interactive`, so a
/// scroll view nobody sees lends its pan recognizer to the Flutter view. Flutter keeps every touch.
/// Public API only.
public final class FeeefUiPlugin: NSObject, FlutterPlugin {
  private static weak var current: FeeefUiPlugin?

  private weak var registrar: FlutterPluginRegistrar?
  private weak var host: UIView?
  private let scroll = UIScrollView()
  /// Pinned to the keyboard's top edge. Its presentation layer is where the keyboard is on screen
  /// now, while the finger holds it and while UIKit animates it.
  private let edge = UIView()

  init(registrar: FlutterPluginRegistrar) {
    self.registrar = registrar
  }

  public static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(
      name: "feeef_ui/keyboard", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(FeeefUiPlugin(registrar: registrar), channel: channel)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "attach":
      guard attach() else { return result(nil) }
      FeeefUiPlugin.current = self
      // Dart calls this address at the start of a frame: a message would arrive a frame late.
      let read: @convention(c) () -> Double = { FeeefUiPlugin.current?.height() ?? -1 }
      result(Int(bitPattern: unsafeBitCast(read, to: UnsafeRawPointer.self)))
    case "follow":
      scroll.keyboardDismissMode = call.arguments as? Bool == true ? .interactive : .none
      result(nil)
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  public func detachFromEngine(for registrar: FlutterPluginRegistrar) {
    host?.removeGestureRecognizer(scroll.panGestureRecognizer)
    scroll.removeFromSuperview()
    edge.removeFromSuperview()
  }

  private func attach() -> Bool {
    guard let view = registrar?.viewController?.view else { return false }
    guard host !== view else { return true }
    host = view

    scroll.frame = view.bounds
    scroll.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    // Always somewhere to scroll, in both directions.
    scroll.contentSize = CGSize(width: 1, height: 100_000)
    scroll.contentOffset.y = 50_000
    scroll.scrollsToTop = false
    scroll.isUserInteractionEnabled = false
    view.insertSubview(scroll, at: 0)
    let pan = scroll.panGestureRecognizer
    pan.cancelsTouchesInView = false
    pan.delaysTouchesBegan = false
    pan.delaysTouchesEnded = false
    view.addGestureRecognizer(pan)

    edge.isHidden = true
    edge.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(edge)
    let guide = view.keyboardLayoutGuide
    // Down to the screen's edge, not to the home indicator.
    if #available(iOS 17.0, *) { guide.usesBottomSafeArea = false }
    NSLayoutConstraint.activate([
      edge.topAnchor.constraint(equalTo: guide.topAnchor),
      edge.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      edge.widthAnchor.constraint(equalToConstant: 1),
      edge.heightAnchor.constraint(equalToConstant: 1),
    ])
    view.layoutIfNeeded()
    return true
  }

  /// The keyboard's height over the Flutter view, or -1 when it can't be read.
  private func height() -> Double {
    guard Thread.isMainThread, let host else { return -1 }
    let top = (edge.layer.presentation() ?? edge.layer).frame.minY
    let height = host.bounds.height - top
    // Before iOS 17 a hidden keyboard's guide rests on the safe area.
    if #unavailable(iOS 17.0), height <= host.safeAreaInsets.bottom + 0.5 { return 0 }
    return max(0, Double(height))
  }
}
