// From the repository root on macOS 14+: swift scripts/privacy/remove-dance-background.swift
import AppKit
import Vision

let folder = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Pictures/Portfolio Originals/Dance")
let source = folder.appendingPathComponent("sumedhaa-bharatanatyam-original.jpg")
let destination = folder.appendingPathComponent("sumedhaa-bharatanatyam.png")
let options: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceThumbnailMaxPixelSize: 2400
]
guard let file = CGImageSourceCreateWithURL(source as CFURL, nil),
      let photo = CGImageSourceCreateThumbnailAtIndex(file, 0, options as CFDictionary) else {
    fatalError("Could not read the dance photograph")
}

// Vision supplies only the matte. All visible colour comes from the photograph.
let handler = VNImageRequestHandler(cgImage: photo)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let subject = request.results?.first, !subject.allInstances.isEmpty else {
    fatalError("No foreground subject found")
}
let pixels = try subject.generateMaskedImage(ofInstances: subject.allInstances,
    from: handler, croppedToInstancesExtent: true)
let image = CIImage(cvPixelBuffer: pixels)
try CIContext().writePNGRepresentation(of: image, to: destination, format: .RGBA8,
    colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
