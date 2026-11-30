import UIKit

enum ImageEncoder {
    /// Resize so the longest side is at most `maxSide`, then JPEG-encode under ~900 KB.
    static func jpeg(from image: UIImage, maxSide: CGFloat = 900) -> Data? {
        let longest = max(image.size.width, image.size.height)
        let scale = longest > maxSide ? maxSide / longest : 1
        let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1 // pixels, not points
        let resized = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: size))
        }
        for quality in [0.6, 0.45, 0.3] as [CGFloat] {
            if let data = resized.jpegData(compressionQuality: quality), data.count < 900_000 {
                return data
            }
        }
        return nil
    }
}
