// Run after remove-dance-background.swift. Recover the original flowers after cleaning the mask.
import AppKit

let folder = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Pictures/Portfolio Originals/Dance")
let input = folder.appendingPathComponent("sumedhaa-bharatanatyam.png")
guard CommandLine.arguments.count == 2 else { fatalError("Pass a new output PNG path") }
let output = URL(fileURLWithPath: CommandLine.arguments[1])
guard let photo = NSImage(contentsOf: input)?.cgImage(forProposedRect: nil, context: nil, hints: nil),
      photo.width == 664, photo.height == 1815, output.pathExtension == "png", !FileManager.default.fileExists(atPath: output.path) else {
    fatalError("Expected the original 664 × 1815 Vision cutout and a separate output path")
}
let w = photo.width, h = photo.height
let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8,
    bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
context.draw(photo, in: CGRect(x: 0, y: 0, width: w, height: h))
let rgba = context.data!.assumingMemoryBound(to: UInt8.self)
func ramp(_ value: Double) -> Double {
    let t = min(1, max(0, value))
    return t * t * (3 - 2 * t)
}
for y in 0..<h {
    for x in 0..<w {
        let p = 4 * (y * w + x)
        let alpha = Double(rgba[p + 3])
        guard alpha > 0 else { continue }
        // Suppress the soft fringe from the original white wall.
        var keep = ramp((alpha - 85) / 145)
        let fingers = x < 174 && y < 142
        let elbow = (185...243).contains(x) && (710...757).contains(y)
        let arm = (130...264).contains(x) && (815...869).contains(y)
        if fingers || elbow || arm || (alpha < 245 && y < 850) {
            let lowest = Double(min(rgba[p], rgba[p+1], rgba[p+2])) * 255 / alpha
            let highest = Double(max(rgba[p], rgba[p+1], rgba[p+2])) * 255 / alpha
            if arm || (y >= 841 && y <= 872 && x < 175) {
                keep *= ramp((highest - lowest - 14) / 34)
            }
            keep *= 1 - ramp((lowest - 152) / 58) * ramp((46 - (highest - lowest)) / 32)
        }
        // RGB values are premultiplied by alpha.
        for channel in p...p+3 {
            rgba[channel] = UInt8((Double(rgba[channel]) * keep).rounded())
        }
    }
}
// Restore the pale garland that Vision mistook for the white wall.
// Trace the external petal edges in the original 2400px preview.
let original = folder.appendingPathComponent("sumedhaa-bharatanatyam-original.jpg")
let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
    kCGImageSourceCreateThumbnailWithTransform:true, kCGImageSourceThumbnailMaxPixelSize:2400]
let source = CGImageSourceCreateThumbnailAtIndex(CGImageSourceCreateWithURL(original as CFURL, nil)!, 0, options as CFDictionary)!
// The cutout starts at (468, 351). The trace uses a detail crop at (490, 425).
let petals: [(Int,Int)] = [
    (170,129),(166,117),(177,118),(174,104),(183,103),(181,99),(187,99),
    (183,90),(195,96),(193,87),(199,90),(198,83),(209,87),(214,94),
    (218,69),(226,74),(230,68),(235,76),(239,70),(240,77),(247,68),
    (246,79),(256,74),(262,82),(273,69),(276,83),(290,75),(292,82),
    (287,89),(296,87),(305,88),(304,93),(299,97),(310,95),(311,100),
    (324,101),(321,111),(330,109),(326,116),(337,115),(331,125),
    (338,124),(333,130),(340,136),(334,138),(342,149),(336,150),
    (342,160),(349,152),(353,161),(356,154),(358,165),(367,163),
    (364,172),(369,178),(364,180),(375,183),(368,189),(373,192),
    (368,195),(370,200),(362,200),(367,207),(359,210),(365,216),
    (355,215),(362,224),(365,225),(359,232),(352,233),(358,240),
    (350,241),(354,250),(346,250),(353,260),(345,260),(351,267),
    (343,267),(348,275),(339,274),(343,282),(329,279),(313,249),
    (307,185),(263,135),(208,127),(178,143)
]
let outline = CGMutablePath()
let points = petals.map { CGPoint(x:$0.0 + 22, y:h - $0.1 - 74) }
outline.move(to: points[0])
for i in 1..<points.count {
    let a = points[i], b = points[(i + 1) % points.count]
    let middle = CGPoint(x:(a.x + b.x)/2, y:(a.y + b.y)/2)
    outline.addQuadCurve(to: middle, control: a)
}
outline.closeSubpath()
context.addPath(outline)
context.clip()
context.draw(source, in:CGRect(x:-468, y:h + 351 - source.height, width:source.width, height:source.height))
let result = NSBitmapImageRep(cgImage: context.makeImage()!)
try result.representation(using: .png, properties: [:])!.write(to: output)
