import SwiftUI
import UIKit

/// Setup + test screen. "Try latest screenshot" runs the whole pipeline
/// (Photos -> resize -> server -> replies) without the keyboard, so you can tell
/// whether a problem is in the pipeline or in the keyboard.
struct ContentView: View {
    @State private var photosStatus = ScreenshotProvider.statusText()
    @State private var thumbnail: UIImage?
    @State private var screenshotInfo = ""
    @State private var response: SuggestResponse?
    @State private var errorText = ""
    @State private var busy = false
    @State private var copiedID = ""

    var body: some View {
        NavigationStack {
            List {
                Section("1. Allow Photos") {
                    Text("Photos access: \(photosStatus)")
                    Button("Allow Photos") {
                        Task { photosStatus = await ScreenshotProvider.requestAccess() }
                    }
                }

                Section("2. Turn on the keyboard") {
                    Text("Settings > General > Keyboard > Keyboards > Add New Keyboard > Rizz Assist. Then tap Rizz Assist in that list and switch on Allow Full Access (needed to reach the server).")
                        .font(.callout)
                }

                Section("3. Test") {
                    Text("Take a screenshot of a chat first (side button + Volume Up), then tap:")
                        .font(.callout)
                    Button(busy ? "Working..." : "Try latest screenshot") { Task { await runTest() } }
                        .disabled(busy)
                    if let thumbnail {
                        Image(uiImage: thumbnail)
                            .resizable().scaledToFit().frame(maxHeight: 160)
                        Text(screenshotInfo).font(.caption).foregroundStyle(.secondary)
                    }
                    if !errorText.isEmpty {
                        Text(errorText).foregroundStyle(.red)
                    }
                }

                if let response {
                    Section("Read") { Text(response.read) }
                    Section("Replies") {
                        ForEach(response.replies) { reply in
                            VStack(alignment: .leading, spacing: 6) {
                                Text(reply.label.uppercased()).font(.caption).foregroundStyle(.secondary)
                                Text(reply.text)
                                Button(copiedID == reply.id ? "Copied" : "Copy") {
                                    UIPasteboard.general.string = reply.text
                                    copiedID = reply.id
                                }
                            }
                        }
                    }
                    Section("Tip") { Text(response.tip) }
                }
            }
            .navigationTitle("Rizz Assist")
        }
    }

    private func runTest() async {
        busy = true
        errorText = ""
        response = nil
        defer { busy = false }
        do {
            let shot = try await ScreenshotProvider.latest()
            thumbnail = shot.image
            guard let jpeg = ImageEncoder.jpeg(from: shot.image) else {
                errorText = "Couldn't compress the screenshot."
                return
            }
            let started = Date()
            screenshotInfo = "\(Int(shot.image.size.width))x\(Int(shot.image.size.height)), \(jpeg.count / 1024) KB"
            response = try await APIClient.suggest(jpeg: jpeg, tone: "mix")
            screenshotInfo += String(format: ", %.1fs", Date().timeIntervalSince(started))
        } catch {
            errorText = error.localizedDescription
        }
    }
}
