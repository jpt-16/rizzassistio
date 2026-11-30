import Combine
import SwiftUI
import UIKit

@MainActor
final class KeyboardModel: ObservableObject {
    enum Phase {
        case idle
        case loading(String)
        case results(SuggestResponse)
        case failed(String)
    }

    @Published var phase: Phase = .idle
    @Published var tone = "mix"
    @Published var diagnostics = ""

    struct Tone: Identifiable {
        let id: String
        let label: String
    }

    let tones: [Tone] = [
        Tone(id: "mix", label: "Mix"),
        Tone(id: "playful", label: "Playful"),
        Tone(id: "chill", label: "Chill"),
        Tone(id: "confident", label: "Confident"),
        Tone(id: "deeper", label: "Deeper"),
    ]

    private let insertText: (String) -> Void
    private let deleteBackward: () -> Void
    private let nextKeyboard: () -> Void
    private let hasFullAccess: () -> Bool

    private var lastJPEG: Data?
    private var shown: [String] = []

    init(insertText: @escaping (String) -> Void,
         deleteBackward: @escaping () -> Void,
         nextKeyboard: @escaping () -> Void,
         hasFullAccess: @escaping () -> Bool) {
        self.insertText = insertText
        self.deleteBackward = deleteBackward
        self.nextKeyboard = nextKeyboard
        self.hasFullAccess = hasFullAccess
        refreshDiagnostics()
    }

    func refreshDiagnostics() {
        let clipboard = UIPasteboard.general.hasImages ? "image on clipboard" : "no image on clipboard"
        diagnostics = "Full Access: \(hasFullAccess() ? "on" : "OFF") | Photos: \(ScreenshotProvider.statusText()) | \(clipboard)"
    }

    func insert(_ text: String) { insertText(text) }
    func delete() { deleteBackward() }
    func switchKeyboard() { nextKeyboard() }

    func getReplies() { Task { await perform(source: .photos, different: false) } }
    func getRepliesFromClipboard() { Task { await perform(source: .clipboard, different: false) } }
    func different() { Task { await perform(source: .photos, different: true) } }

    private enum Source { case photos, clipboard }

    private func perform(source: Source, different: Bool) async {
        refreshDiagnostics()
        guard hasFullAccess() else {
            phase = .failed("Turn on Allow Full Access: Settings > General > Keyboard > Keyboards > Rizz Assist.")
            return
        }
        do {
            if !different || lastJPEG == nil {
                phase = .loading("Finding your screenshot...")
                let image: UIImage
                switch source {
                case .photos:
                    image = try await ScreenshotProvider.latest().image
                case .clipboard:
                    guard let pasted = UIPasteboard.general.image else {
                        throw ScreenshotError.noScreenshot
                    }
                    image = pasted
                }
                guard let jpeg = ImageEncoder.jpeg(from: image) else {
                    phase = .failed("Couldn't compress the screenshot.")
                    return
                }
                lastJPEG = jpeg
                shown = []
            }
            guard let jpeg = lastJPEG else { return }
            phase = .loading("Thinking...")
            let response = try await APIClient.suggest(jpeg: jpeg, tone: tone, avoid: different ? Array(shown.suffix(9)) : [])
            shown += response.replies.map { $0.text }
            phase = .results(response)
        } catch {
            phase = .failed(error.localizedDescription)
        }
    }
}
