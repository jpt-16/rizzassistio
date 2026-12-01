import Combine
import SwiftUI
import UIKit

// MARK: - Theme (dark, bold, a little cocky)

enum Theme {
    static let bg = Color(red: 0.04, green: 0.04, blue: 0.06)
    static let card = Color(red: 0.09, green: 0.09, blue: 0.12)
    static let line = Color.white.opacity(0.08)
    static let text = Color.white
    static let sub = Color.white.opacity(0.62)
    static let accentA = Color(red: 0.55, green: 0.36, blue: 1.0)
    static let accentB = Color(red: 1.0, green: 0.30, blue: 0.62)
    static let good = Color(red: 0.25, green: 0.85, blue: 0.55)
    static let bad = Color(red: 1.0, green: 0.42, blue: 0.42)
    static var gradient: LinearGradient {
        LinearGradient(colors: [accentA, accentB], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

struct ToneOption: Identifiable {
    let id: String
    let label: String
}

// MARK: - Model

@MainActor
final class AppModel: ObservableObject {
    @Published var photosStatus = ScreenshotProvider.statusText()
    @Published var thumbnail: UIImage?
    @Published var info = ""
    @Published var response: SuggestResponse?
    @Published var errorText = ""
    @Published var busy = false
    @Published var tone = "mix"

    let tones: [ToneOption] = [
        ToneOption(id: "mix", label: "Mix"),
        ToneOption(id: "playful", label: "Playful"),
        ToneOption(id: "chill", label: "Chill"),
        ToneOption(id: "confident", label: "Confident"),
        ToneOption(id: "deeper", label: "Deeper"),
    ]

    private var lastJPEG: Data?
    private var shown: [String] = []

    var photosOK: Bool { photosStatus == "authorized" || photosStatus == "limited" }

    func refreshStatus() { photosStatus = ScreenshotProvider.statusText() }

    func requestPhotos() async { photosStatus = await ScreenshotProvider.requestAccess() }

    func run(different: Bool) async {
        guard !busy else { return }
        busy = true
        errorText = ""
        defer { busy = false }
        do {
            if !different || lastJPEG == nil {
                response = nil
                let shot = try await ScreenshotProvider.latest()
                thumbnail = shot.image
                guard let jpeg = ImageEncoder.jpeg(from: shot.image) else {
                    errorText = "Couldn't compress the screenshot."
                    return
                }
                lastJPEG = jpeg
                shown = []
                var age = ""
                if let date = shot.date {
                    let formatter = RelativeDateTimeFormatter()
                    formatter.unitsStyle = .short
                    age = " · " + formatter.localizedString(for: date, relativeTo: Date())
                }
                info = "\(Int(shot.image.size.width))×\(Int(shot.image.size.height)) · \(jpeg.count / 1024) KB\(age)"
            }
            guard let jpeg = lastJPEG else { return }
            let result = try await APIClient.suggest(jpeg: jpeg, tone: tone, avoid: different ? Array(shown.suffix(9)) : [])
            shown += result.replies.map { $0.text }
            response = result
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        } catch {
            errorText = error.localizedDescription
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        }
    }
}

// MARK: - Button styles

struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 18, weight: .heavy, design: .rounded))
            .foregroundStyle(Color.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 18)
            .background(Theme.gradient)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            .shadow(color: Theme.accentB.opacity(0.35), radius: 16, x: 0, y: 6)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 15, weight: .semibold, design: .rounded))
            .foregroundStyle(Color.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(Color.white.opacity(configuration.isPressed ? 0.12 : 0.05))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Theme.accentA.opacity(0.7), lineWidth: 1.5))
    }
}

// MARK: - Screen

struct ContentView: View {
    @StateObject private var model = AppModel()
    @State private var showSetup = true
    @State private var copiedID = ""

    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header
                    setupCard
                    toneRow
                    mainButton
                    if !model.errorText.isEmpty { errorBanner }
                    if let thumb = model.thumbnail { shotCard(thumb) }
                    if let result = model.response { results(result) }
                }
                .padding(20)
            }
        }
        .preferredColorScheme(.dark)
        .onAppear {
            model.refreshStatus()
            showSetup = !model.photosOK
        }
    }

    // MARK: Header

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Text("RIZZ")
                    .font(.system(size: 44, weight: .black, design: .rounded))
                    .foregroundStyle(Theme.gradient)
                Text("ASSIST")
                    .font(.system(size: 44, weight: .black, design: .rounded))
                    .foregroundStyle(Theme.text)
            }
            Text("Stuck on what to say? Screenshot it. I got you.")
                .font(.system(size: 15, weight: .medium, design: .rounded))
                .foregroundStyle(Theme.sub)
        }
        .padding(.top, 8)
    }

    // MARK: Setup

    private var setupCard: some View {
        card {
            VStack(alignment: .leading, spacing: 14) {
                Button {
                    withAnimation(.easeInOut(duration: 0.2)) { showSetup.toggle() }
                } label: {
                    HStack {
                        Text("SETUP")
                            .font(.system(size: 12, weight: .heavy))
                            .tracking(1.2)
                            .foregroundStyle(Theme.sub)
                        Spacer()
                        Text(model.photosOK ? "Photos ready" : "Photos needed")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(model.photosOK ? Theme.good : Theme.bad)
                        Image(systemName: showSetup ? "chevron.up" : "chevron.down")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Theme.sub)
                    }
                }
                if showSetup {
                    stepRow(1, "Allow Photos", "So I can read your latest screenshot.", done: model.photosOK)
                    if !model.photosOK {
                        Button("Allow Photos") { Task { await model.requestPhotos() } }
                            .buttonStyle(SecondaryButtonStyle())
                    }
                    stepRow(2, "Add the keyboard", "Settings > General > Keyboard > Keyboards > Add New Keyboard > Rizz Assist.", done: false)
                    Button("Open Settings") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                    .buttonStyle(SecondaryButtonStyle())
                    stepRow(3, "Allow Full Access", "Tap Rizz Assist in that list and switch on Allow Full Access. The keyboard needs it to reach the server.", done: false)
                }
            }
        }
    }

    private func stepRow(_ number: Int, _ title: String, _ detail: String, done: Bool) -> some View {
        HStack(alignment: .top, spacing: 12) {
            ZStack {
                Circle().fill(done ? Theme.good : Color.white.opacity(0.1)).frame(width: 26, height: 26)
                if done {
                    Image(systemName: "checkmark").font(.system(size: 12, weight: .black)).foregroundStyle(Color.black)
                } else {
                    Text("\(number)").font(.system(size: 13, weight: .bold)).foregroundStyle(Theme.text)
                }
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 16, weight: .semibold, design: .rounded)).foregroundStyle(Theme.text)
                Text(detail).font(.system(size: 13)).foregroundStyle(Theme.sub)
            }
        }
    }

    // MARK: Tone + main button

    private var toneRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(model.tones) { option in
                    Button {
                        model.tone = option.id
                    } label: {
                        Text(option.label)
                            .font(.system(size: 15, weight: model.tone == option.id ? .bold : .medium, design: .rounded))
                            .foregroundStyle(model.tone == option.id ? Color.white : Theme.sub)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                            .background(model.tone == option.id ? AnyShapeStyle(Theme.gradient) : AnyShapeStyle(Color.white.opacity(0.07)))
                            .clipShape(Capsule())
                    }
                }
            }
        }
    }

    private var mainButton: some View {
        VStack(spacing: 8) {
            Button {
                Task { await model.run(different: false) }
            } label: {
                HStack(spacing: 10) {
                    if model.busy { ProgressView().tint(Color.white) }
                    Text(model.busy ? "Reading the room..." : "Read my latest screenshot")
                }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.busy)
            Text("Take a screenshot of the chat first (side button + Volume Up).")
                .font(.system(size: 12))
                .foregroundStyle(Theme.sub)
        }
    }

    private var errorBanner: some View {
        Text(model.errorText)
            .font(.system(size: 14, weight: .medium))
            .foregroundStyle(Theme.bad)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.bad.opacity(0.12))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func shotCard(_ image: UIImage) -> some View {
        card {
            HStack(spacing: 14) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(width: 52, height: 92)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                VStack(alignment: .leading, spacing: 4) {
                    sectionLabel("SCREENSHOT")
                    Text(model.info).font(.system(size: 13)).foregroundStyle(Theme.text)
                }
                Spacer(minLength: 0)
            }
        }
    }

    // MARK: Results

    private func results(_ result: SuggestResponse) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            card {
                VStack(alignment: .leading, spacing: 8) {
                    sectionLabel("THE READ")
                    Text(result.read)
                        .font(.system(size: 16, weight: .medium, design: .rounded))
                        .foregroundStyle(Theme.text)
                }
            }
            ForEach(result.replies) { reply in
                replyCard(reply)
            }
            card {
                VStack(alignment: .leading, spacing: 8) {
                    sectionLabel("TIP")
                    Text(result.tip).font(.system(size: 15)).foregroundStyle(Theme.sub)
                }
            }
            Button("Give me different ones") { Task { await model.run(different: true) } }
                .buttonStyle(SecondaryButtonStyle())
                .disabled(model.busy)
        }
    }

    private func replyCard(_ reply: Reply) -> some View {
        card {
            VStack(alignment: .leading, spacing: 12) {
                Text(reply.label.uppercased())
                    .font(.system(size: 11, weight: .heavy))
                    .tracking(1.2)
                    .foregroundStyle(Theme.accentB)
                Text(reply.text)
                    .font(.system(size: 21, weight: .semibold, design: .rounded))
                    .foregroundStyle(Theme.text)
                    .fixedSize(horizontal: false, vertical: true)
                Button {
                    UIPasteboard.general.string = reply.text
                    copiedID = reply.id
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                } label: {
                    Label(copiedID == reply.id ? "Copied" : "Copy", systemImage: copiedID == reply.id ? "checkmark" : "doc.on.doc")
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
    }

    // MARK: Helpers

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 12, weight: .heavy))
            .tracking(1.2)
            .foregroundStyle(Theme.sub)
    }

    private func card<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        content()
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Theme.line, lineWidth: 1))
    }
}
