// Held and dragged lenses on CtlLab's `scene=lens&music=1` (stock TabView + search + accessory,
// segmented Picker) over the light tunnel. Public XCUITest only. The scene query comes from the
// GESTURE_QUERY environment variable (TEST_RUNNER_ prefix via xcodebuild); timings are fixed so a
// screen recording can be cut by time.
import XCTest

final class LensGestures: XCTestCase {
    var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = true
        app = XCUIApplication()
        let query = ProcessInfo.processInfo.environment["GESTURE_QUERY"] ?? "scene=lens&music=1&scheme=dark&pattern=lights"
        app.launchArguments = [query]
        app.launch()
        sleep(3)
    }

    func at(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
    }

    /// Home tab held 1.5 s, released; Radio tab pressed 0.6 s, dragged to Home (~140 pt/s), held 0.8 s,
    /// released; the segmented "One" held 1.5 s; "One" pressed 0.6 s, dragged to "Three", held 0.8 s.
    func testGestures() {
        at(62, 822).press(forDuration: 1.5)
        Thread.sleep(forTimeInterval: 1.2)
        at(200, 822).press(forDuration: 0.6, thenDragTo: at(62, 822), withVelocity: 140, thenHoldForDuration: 0.8)
        Thread.sleep(forTimeInterval: 1.2)
        at(101, 198).press(forDuration: 1.5)
        Thread.sleep(forTimeInterval: 1.2)
        at(101, 198).press(forDuration: 0.6, thenDragTo: at(301, 198), withVelocity: 140, thenHoldForDuration: 0.8)
        Thread.sleep(forTimeInterval: 1.5)
    }
}
