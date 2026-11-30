import Photos
import UIKit

enum ScreenshotError: LocalizedError {
    case notAuthorized(String)
    case noScreenshot
    case loadFailed

    var errorDescription: String? {
        switch self {
        case .notAuthorized(let status):
            return "No Photos access (\(status)). Open the Rizz Assist app once and tap Allow Photos, then enable Full Access for the keyboard."
        case .noScreenshot:
            return "No screenshot found. Take a screenshot first (side button + Volume Up)."
        case .loadFailed:
            return "Couldn't load the screenshot from Photos."
        }
    }
}

struct LatestScreenshot {
    let image: UIImage
    let date: Date?
}

enum ScreenshotProvider {
    static func statusText() -> String {
        switch PHPhotoLibrary.authorizationStatus(for: .readWrite) {
        case .authorized: return "authorized"
        case .limited: return "limited"
        case .denied: return "denied"
        case .restricted: return "restricted"
        case .notDetermined: return "not asked yet"
        @unknown default: return "unknown"
        }
    }

    /// Asks for Photos access. Call from the main app (extensions usually can't show the prompt).
    static func requestAccess() async -> String {
        _ = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
        return statusText()
    }

    /// Newest screenshot, already downscaled by Photos (keeps keyboard memory low).
    static func latest(maxSide: CGFloat = 1000) async throws -> LatestScreenshot {
        let status = PHPhotoLibrary.authorizationStatus(for: .readWrite)
        guard status == .authorized || status == .limited else {
            throw ScreenshotError.notAuthorized(statusText())
        }
        let options = PHFetchOptions()
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
        options.predicate = NSPredicate(format: "(mediaSubtype & %d) != 0", PHAssetMediaSubtype.photoScreenshot.rawValue)
        options.fetchLimit = 1
        guard let asset = PHAsset.fetchAssets(with: .image, options: options).firstObject else {
            throw ScreenshotError.noScreenshot
        }

        let requestOptions = PHImageRequestOptions()
        requestOptions.deliveryMode = .highQualityFormat
        requestOptions.resizeMode = .exact
        requestOptions.isNetworkAccessAllowed = true

        let image: UIImage = try await withCheckedThrowingContinuation { continuation in
            var finished = false
            PHImageManager.default().requestImage(
                for: asset,
                targetSize: CGSize(width: maxSide, height: maxSide),
                contentMode: .aspectFit,
                options: requestOptions
            ) { result, info in
                if (info?[PHImageResultIsDegradedKey] as? Bool) == true { return }
                if finished { return }
                finished = true
                if let result = result {
                    continuation.resume(returning: result)
                } else {
                    continuation.resume(throwing: ScreenshotError.loadFailed)
                }
            }
        }
        return LatestScreenshot(image: image, date: asset.creationDate)
    }
}
