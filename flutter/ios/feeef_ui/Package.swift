// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "feeef_ui",
  platforms: [.iOS("15.0")],
  products: [.library(name: "feeef-ui", targets: ["feeef_ui"])],
  dependencies: [.package(name: "FlutterFramework", path: "../FlutterFramework")],
  targets: [
    .target(
      name: "feeef_ui",
      dependencies: [.product(name: "FlutterFramework", package: "FlutterFramework")]
    )
  ]
)
