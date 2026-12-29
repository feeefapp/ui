// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "first_page",
  platforms: [.iOS("15.0")],
  products: [.library(name: "first-page", targets: ["first_page"])],
  dependencies: [.package(name: "FlutterFramework", path: "../FlutterFramework")],
  targets: [
    .target(
      name: "first_page",
      dependencies: [.product(name: "FlutterFramework", package: "FlutterFramework")]
    )
  ]
)
