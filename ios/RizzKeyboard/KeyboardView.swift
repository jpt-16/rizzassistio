import SwiftUI
import UIKit

// Same palette as the app, redefined here because the keyboard is its own target.
enum Theme {
    static let bg = Color(red: 0.05, green: 0.05, blue: 0.07)
    static let card = Color(red: 0.11, green: 0.11, blue: 0.15)
    static let line = Color.white.opacity(0.08)
    static let text = Color.white
    static let sub = Color.white.opacity(0.6)
    static let accentA = Color(red: 0.55, green: 0.36, blue: 1.0)
    static let accentB = Color(red: 1.0, green: 0.30, blue: 0.62)
    static let good = Color(red: 0.25, green: 0.85, blue: 0.55)
    static let bad = Color(red: 1.0, green: 0.42, blue: 0.42)
    static var gradient: LinearGradient {
        LinearGradient(colors: [accentA, accentB], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

struct KeyboardView: View {
    @ObservedObject var model: KeyboardModel
    @State private var insertedID = ""

    var body: some View {
        VStack(spacing: 6) {
            toneRow
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            bottomBar
        }
        .padding(.horizontal, 8)
        .padding(.top, 8)
        .padding(.bottom, 4)
        .background(Theme.bg.ignoresSafeArea())
    }

    // MARK: Tone chips

    private var toneRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(model.tones) { tone in
                    Button {
                        model.tone = tone.id
                    } label: {
                        Text(tone.label)
                            .font(.system(size: 13, weight: model.tone == tone.id ? .bold : .medium, design: .rounded))
                            .foregroundStyle(model.tone == tone.id ? Color.white : Theme.sub)
                            .padding(.horizontal, 12)
                            .frame(height: 28)
                            .background(model.tone == tone.id ? AnyShapeStyle(Theme.gradient) : AnyShapeStyle(Color.white.opacity(0.08)))
                            .clipShape(Capsule())
                    }
                }
            }
        }
        .frame(height: 28)
    }

    // MARK: Main area (fills the space between tone chips and the bottom bar)

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle:
            VStack(spacing: 8) {
                Spacer(minLength: 0)
                Button { model.getReplies() } label: {
                    Text("Read my screenshot")
                        .font(.system(size: 16, weight: .heavy, design: .rounded))
                        .foregroundStyle(Color.white)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(Theme.gradient)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                Text("Take a screenshot of the chat first")
                    .font(.system(size: 11))
                    .foregroundStyle(Theme.sub)
                Button("Use clipboard image instead") { model.getRepliesFromClipboard() }
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(Theme.sub)
                diagnosticsLine
                Spacer(minLength: 0)
            }
        case .loading(let message):
            HStack(spacing: 10) {
                ProgressView().tint(Color.white)
                Text(message)
                    .font(.system(size: 14, weight: .semibold, design: .rounded))
                    .foregroundStyle(Theme.text)
            }
        case .results(let response):
            ScrollView(showsIndicators: false) {
                VStack(spacing: 6) {
                    ForEach(response.replies) { reply in
                        replyKey(reply)
                    }
                }
            }
        case .failed(let message):
            VStack(spacing: 8) {
                Spacer(minLength: 0)
                Text(message)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Theme.bad)
                    .multilineTextAlignment(.center)
                    .lineLimit(4)
                HStack(spacing: 8) {
                    pill("Try again") { model.getReplies() }
                    pill("Use clipboard") { model.getRepliesFromClipboard() }
                }
                diagnosticsLine
                Spacer(minLength: 0)
            }
        }
    }

    private var diagnosticsLine: some View {
        Button { model.refreshDiagnostics() } label: {
            Text(model.diagnostics)
                .font(.system(size: 9))
                .foregroundStyle(Theme.sub.opacity(0.7))
                .lineLimit(2)
                .multilineTextAlignment(.center)
        }
    }

    private func replyKey(_ reply: Reply) -> some View {
        Button {
            model.insert(reply.text)
            insertedID = reply.id
        } label: {
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(reply.label.uppercased())
                        .font(.system(size: 9, weight: .heavy))
                        .tracking(1)
                        .foregroundStyle(Theme.accentB)
                    Text(reply.text)
                        .font(.system(size: 15, weight: .semibold, design: .rounded))
                        .foregroundStyle(Theme.text)
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
                if insertedID == reply.id {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 14))
                        .foregroundStyle(Theme.good)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(Theme.line, lineWidth: 1))
        }
    }

    // MARK: Bottom bar

    private var bottomBar: some View {
        HStack(spacing: 8) {
            iconKey("globe") { model.switchKeyboard() }
            pill("Different ones") { model.different() }
            Spacer(minLength: 0)
            iconKey("delete.left") { model.delete() }
        }
        .frame(height: 36)
    }

    private func iconKey(_ name: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: name)
                .font(.system(size: 17))
                .foregroundStyle(Theme.text)
                .frame(width: 44, height: 34)
                .background(Color.white.opacity(0.08))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        }
    }

    private func pill(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 13, weight: .semibold, design: .rounded))
                .foregroundStyle(Theme.text)
                .padding(.horizontal, 14)
                .frame(height: 34)
                .background(Color.white.opacity(0.08))
                .clipShape(Capsule())
                .overlay(Capsule().stroke(Theme.accentA.opacity(0.7), lineWidth: 1))
        }
    }
}
