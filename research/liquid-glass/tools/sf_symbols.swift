// sf_symbols.swift <outdir> <weight> name... : SF Symbols as white-on-clear PNG masks, 100pt at 4x,
// for compare/tunnel.tsx (trimmed to their ink there). Run: swiftc -O sf_symbols.swift -o /tmp/sf && /tmp/sf …
// (a local research comparison only; never shipped).
import AppKit
let out = CommandLine.arguments[1]
let weights: [String: NSFont.Weight] = ["regular": .regular, "medium": .medium, "semibold": .semibold, "bold": .bold]
let weight = weights[CommandLine.arguments[2]]!
for name in CommandLine.arguments.dropFirst(3) {
  let cfg = NSImage.SymbolConfiguration(pointSize: 100, weight: weight)
  guard let img = NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(cfg) else { print("missing", name); continue }
  let s = 4.0
  let w = Int(img.size.width * s), h = Int(img.size.height * s)
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  img.draw(in: NSRect(x: 0, y: 0, width: w, height: h))
  NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/\(name).png"))
  print(name, img.size, img.alignmentRect)
}
