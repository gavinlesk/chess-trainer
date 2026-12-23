// Draws the app icon into an .iconset folder: swift make_icon.swift AppIcon.iconset
import AppKit

let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "AppIcon.iconset"
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)

let sizes: [(Int, String)] = [(16, "16x16"), (32, "16x16@2x"), (32, "32x32"), (64, "32x32@2x"), (128, "128x128"),
                              (256, "128x128@2x"), (256, "256x256"), (512, "256x256@2x"), (512, "512x512"), (1024, "512x512@2x")]

for (px, name) in sizes {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                               bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let s = CGFloat(px)
    let inset = s * 0.09
    let rect = NSRect(x: inset, y: inset, width: s - 2 * inset, height: s - 2 * inset)
    let tile = NSBezierPath(roundedRect: rect, xRadius: rect.width * 0.225, yRadius: rect.width * 0.225)

    // green squircle with a faint board pattern
    NSGradient(starting: NSColor(red: 0.60, green: 0.78, blue: 0.36, alpha: 1),
               ending: NSColor(red: 0.33, green: 0.53, blue: 0.20, alpha: 1))!.draw(in: tile, angle: -90)
    NSGraphicsContext.saveGraphicsState()
    tile.addClip()
    let cell = rect.width / 4
    NSColor(white: 1, alpha: 0.08).setFill()
    for r in 0..<4 { for c in 0..<4 where (r + c) % 2 == 0 {
        NSRect(x: rect.minX + CGFloat(c) * cell, y: rect.minY + CGFloat(r) * cell, width: cell, height: cell).fill()
    } }
    NSGraphicsContext.restoreGraphicsState()

    // white knight
    let shadow = NSShadow()
    shadow.shadowColor = NSColor(white: 0, alpha: 0.35)
    shadow.shadowOffset = NSSize(width: 0, height: -s * 0.012)
    shadow.shadowBlurRadius = s * 0.02
    let font = NSFont(name: "Apple Symbols", size: s * 0.66) ?? NSFont.systemFont(ofSize: s * 0.6)
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor.white, .shadow: shadow]
    let glyph = NSAttributedString(string: "\u{265E}", attributes: attrs)
    let g = glyph.size()
    glyph.draw(at: NSPoint(x: (s - g.width) / 2, y: (s - g.height) / 2 - s * 0.01))

    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/icon_\(name).png"))
}
print("icon written to \(out)")
