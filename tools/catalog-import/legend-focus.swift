// Legend faces: where the face is on each legend printing's art, and how big,
// so every place that shows a legend (deck rows, setup, the versus banners,
// the board) can frame that face for its own box (`artRect` in apps/mobile's
// components/deck/cardArt.tsx).
//
//   pnpm catalog:legend-focus [--sheet <out.png>]
//
// macOS only (Apple's Vision framework, nothing to install). Reads public data
// only: the legend printings through the publishable key in apps/mobile/.env,
// and their art from the public `card-images` bucket. Writes
// apps/mobile/lib/legendArtFocus.json (commit it). `--sheet` also draws every
// face box on one contact sheet to check by eye.
//
// Vision misses about half the legends (creatures, masks, stylised art).
// Those are placed by hand in legendArtFocus.manual.json, which wins over the
// detection. One entry covers every copy of the same art: the signed (`*`),
// OPP- and metal (`m`) printings fall back to the plain code's entry.

import AppKit
import Foundation
import Vision

// MARK: - The face

/// The illustration's area on the card, in image fractions: inside the frame,
/// above the text box.
let artLeft = 0.1, artRight = 0.93, artTop = 0.03, artBottom = 0.6

struct Focus: Codable {
  /// The face's centre, as fractions of the image's width / height.
  var x: Double
  var y: Double
  /// The face's height (brow to chin) as a fraction of the image's height.
  var h: Double
  var source: String
}

func round4(_ v: Double) -> Double { (v * 10000).rounded() / 10000 }

/// Face box (Vision: normalized, origin bottom-left) → focus.
func focusForFace(_ box: CGRect, source: String = "face") -> Focus {
  Focus(x: round4(box.midX), y: round4(1 - box.midY), h: round4(box.height), source: source)
}

/// The plain printing's code: `OGN-303*`, `OPP-OGN-255m` → `OGN-303`, `OGN-255`.
func plainCode(_ code: String) -> String {
  code.replacingOccurrences(of: "^(OPP|JDG|PR)-", with: "", options: .regularExpression)
    .replacingOccurrences(of: "[*am]+$", with: "", options: .regularExpression)
}

// MARK: - Detection

/// Face detection on the illustration only (frame and text box cut off),
/// drawn at 2×; the box comes back in whole-image coordinates.
func faceInArtCrop(_ image: CGImage) -> CGRect? {
  let w = Double(image.width), h = Double(image.height)
  // CGImage crop rects are top-left based.
  let rect = CGRect(x: artLeft * w, y: artTop * h, width: (artRight - artLeft) * w, height: (artBottom - artTop) * h)
  guard let cut = image.cropping(to: rect),
    let ctx = CGContext(
      data: nil, width: cut.width * 2, height: cut.height * 2, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
  else { return nil }
  ctx.interpolationQuality = .high
  ctx.draw(cut, in: CGRect(x: 0, y: 0, width: cut.width * 2, height: cut.height * 2))
  guard let big = ctx.makeImage() else { return nil }
  let req = VNDetectFaceRectanglesRequest()
  try? VNImageRequestHandler(cgImage: big, options: [:]).perform([req])
  guard let f = (req.results ?? []).filter({ $0.confidence > 0.3 })
    .max(by: { $0.boundingBox.height < $1.boundingBox.height })?.boundingBox
  else { return nil }
  // Crop-normalized (origin bottom-left) → image-normalized (origin bottom-left).
  let cw = artRight - artLeft, ch = artBottom - artTop
  return CGRect(x: artLeft + f.minX * cw, y: (1 - artBottom) + f.minY * ch, width: f.width * cw, height: f.height * ch)
}

func detect(_ image: CGImage) -> Focus {
  let handler = VNImageRequestHandler(cgImage: image, options: [:])
  let faces = VNDetectFaceRectanglesRequest()
  let bodies = VNDetectHumanRectanglesRequest()
  bodies.upperBodyOnly = true
  let saliency = VNGenerateAttentionBasedSaliencyImageRequest()
  try? handler.perform([faces, bodies, saliency])
  let inArt = { (b: CGRect) in (1 - b.midY) < artBottom }

  // Faces in the illustration only (not in the text box), largest first.
  // Painted faces score lower than photos, so the bar is low.
  let found = (faces.results ?? [])
    .filter { inArt($0.boundingBox) && $0.confidence > 0.3 }
    .sorted { $0.boundingBox.height > $1.boundingBox.height }
  if let face = found.first { return focusForFace(face.boundingBox) }
  // Missed faces are often found again on the illustration alone, enlarged.
  if let face = faceInArtCrop(image) { return focusForFace(face) }

  // An upper body: its head is about the top quarter of the box.
  if let body = (bodies.results ?? []).filter({ inArt($0.boundingBox) && $0.confidence > 0.3 })
    .max(by: { $0.boundingBox.height < $1.boundingBox.height })
  {
    let b = body.boundingBox
    let head = CGRect(x: b.minX + b.width * 0.3, y: b.maxY - b.height * 0.28, width: b.width * 0.4, height: b.height * 0.28)
    return focusForFace(head, source: "body")
  }

  if let obs = saliency.results?.first, let salient = obs.salientObjects?
    .filter({ inArt($0.boundingBox) })
    .max(by: { $0.confidence < $1.confidence })
  {
    let b = salient.boundingBox
    // The top of the subject is usually where a head is.
    return Focus(x: round4(b.midX), y: round4(1 - b.maxY + b.height * 0.3), h: 0.12, source: "salient")
  }
  return Focus(x: 0.5, y: 0.25, h: 0.12, source: "default")
}

// MARK: - IO

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
func env(_ file: URL) -> [String: String] {
  guard let text = try? String(contentsOf: file, encoding: .utf8) else { return [:] }
  var out: [String: String] = [:]
  for line in text.split(separator: "\n") {
    let parts = line.split(separator: "=", maxSplits: 1).map(String.init)
    if parts.count == 2, !parts[0].hasPrefix("#") {
      out[parts[0].trimmingCharacters(in: .whitespaces)] =
        parts[1].trimmingCharacters(in: .whitespaces).trimmingCharacters(in: CharacterSet(charactersIn: "\"'"))
    }
  }
  return out
}

let vars = env(root.appendingPathComponent("apps/mobile/.env"))
guard let base = vars["EXPO_PUBLIC_SUPABASE_URL"], let key = vars["EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] else {
  fatalError("Run from the repo root; needs apps/mobile/.env (EXPO_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY).")
}

func get(_ url: URL, apiKey: Bool = false) -> Data? {
  var req = URLRequest(url: url)
  if apiKey { req.setValue(key, forHTTPHeaderField: "apikey") }
  let sem = DispatchSemaphore(value: 0)
  var out: Data?
  URLSession.shared.dataTask(with: req) { data, resp, _ in
    if (resp as? HTTPURLResponse)?.statusCode == 200 { out = data }
    sem.signal()
  }.resume()
  sem.wait()
  return out
}

struct Row: Decodable { let code: String; let storage_path: String? }
let listURL = URL(string: "\(base)/rest/v1/card_printings?select=code,storage_path,cards!inner(type)&cards.type=eq.Legend&order=code&limit=1000")!
guard let listData = get(listURL, apiKey: true), let rows = try? JSONDecoder().decode([Row].self, from: listData) else {
  fatalError("Couldn't list legend printings.")
}

let outFile = root.appendingPathComponent("apps/mobile/lib/legendArtFocus.json")
let manualFile = root.appendingPathComponent("apps/mobile/lib/legendArtFocus.manual.json")
let manual = (try? JSONDecoder().decode([String: Focus].self, from: Data(contentsOf: manualFile))) ?? [:]

var result: [String: Focus] = [:]
var images: [(String, CGImage)] = []
for row in rows {
  guard let path = row.storage_path,
    let data = get(URL(string: "\(base)/storage/v1/object/public/card-images/\(path)")!),
    let src = CGImageSourceCreateWithData(data as CFData, nil),
    let image = CGImageSourceCreateImageAtIndex(src, 0, nil)
  else {
    print("skip \(row.code): no image")
    continue
  }
  result[row.code] = manual[row.code] ?? manual[plainCode(row.code)] ?? detect(image)
  images.append((row.code, image))
}

let enc = JSONEncoder()
enc.outputFormatting = [.prettyPrinted, .sortedKeys]
try! enc.encode(result).write(to: outFile)
let counts = Dictionary(grouping: result.values, by: \.source).mapValues(\.count)
print("\(result.count) legend printings → apps/mobile/lib/legendArtFocus.json", counts)

// MARK: - Contact sheet

if let i = CommandLine.arguments.firstIndex(of: "--sheet"), i + 1 < CommandLine.arguments.count {
  // The top 62% of each card, its face boxed.
  let cellW = 200.0, cellH = 173.0, label = 16.0, cols = 9
  let rowsN = (images.count + cols - 1) / cols
  let size = NSSize(width: cellW * Double(cols), height: (cellH + label) * Double(rowsN))
  let sheet = NSImage(size: size)
  sheet.lockFocus()
  NSColor.black.setFill()
  NSRect(origin: .zero, size: size).fill()
  for (n, (code, image)) in images.enumerated() {
    guard let f = result[code] else { continue }
    let iw = Double(image.width), ih = Double(image.height), k = cellW / iw
    let ox = Double(n % cols) * cellW, oy = size.height - Double(n / cols + 1) * (cellH + label)
    if let cut = image.cropping(to: CGRect(x: 0, y: 0, width: iw, height: cellH / k)) {
      NSImage(cgImage: cut, size: .zero).draw(in: NSRect(x: ox, y: oy, width: cellW, height: cellH))
    }
    let side = f.h * ih * k
    NSColor.green.setStroke()
    NSBezierPath(rect: NSRect(x: ox + f.x * cellW - side / 2, y: oy + cellH - f.y * ih * k - side / 2, width: side, height: side)).stroke()
    ("\(code) \(f.source)" as NSString).draw(
      at: NSPoint(x: ox + 4, y: oy + cellH + 1),
      withAttributes: [.foregroundColor: NSColor.white, .font: NSFont.systemFont(ofSize: 11)])
  }
  sheet.unlockFocus()
  let out = URL(fileURLWithPath: CommandLine.arguments[i + 1])
  if let tiff = sheet.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
    let png = rep.representation(using: .png, properties: [:])
  {
    try! png.write(to: out)
    print("sheet → \(out.path)")
  }
}
