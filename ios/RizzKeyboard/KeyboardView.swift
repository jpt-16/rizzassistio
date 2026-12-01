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
        VStack(spacing: 8) {
            toneRow
            content
            Spacer(minLength: 0)
            footer
        }
        .padding(10)
        .background(Theme.bg)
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
                            .frame(minHeight: 30)
                            .background(model.tone == tone.id ? AnyShapeStyle(Theme.gradient) : AnyShapeStyle(Color.white.opacity(0.08)))
                            .clipShape(Capsule())
                    }
                }
            }
        }
    }

    // MARK: Main area

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle:
            VStack(spacing: 10) {
                Text("Screenshot the chat, then tap")
                    .font(.system(size: 12))
                    .foregroundStyle(Theme.sub)
                Button { model.getReplies() } label: {
                    Text("Read my screenshot")
                        .font(.system(size: 17, weight: .heavy, design: .rounded))
                        .foregroundStyle(Color.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(Theme.gradient)
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                Button("Use clipboard image instead") { model.getRepliesFromClipboard() }
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Theme.sub)
            }
            .padding(.top, 6)
        case .loading(let message):
            HStack(spacing: 10) {
                ProgressView().tint(Color.white)
                Text(message)
                    .font(.system(size: 14, weight: .semibold, design: .rounded))
                    .foregroundStyle(Theme.text)
            }
            .frame(maxWidth: .infinity, minHeight: 110)
        case .results(let response):
            ScrollView(showsIndicators: false) {
                VStack(spacing: 8) {
                    Text(response.read)
                        .font(.system(size: 12))
                        .foregroundStyle(Theme.sub)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    ForEach(response.replies) { reply in
                        replyKey(reply)
                    }
                }
            }
        case .failed(let message):
            VStack(spacing: 10) {
                Text(message)
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(Theme.bad)
                    .multilineTextAlignment(.center)
                HStack(spacing: 10) {
                    pill("Try again") { model.getReplies() }
                    pill("Use clipboard") { model.getRepliesFromClipboard() }
                }
            }
            .padding(.top, 8)
        }
    }

    private func replyKey(_ reply: Reply) -> some View {
        Button {
            model.insert(reply.text)
            insertedID = reply.id
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(reply.label.uppercased())
                        .font(.system(size: 10, weight: .heavy))
                        .tracking(1)
                        .foregroundStyle(Theme.accentB)
                    Spacer()
                    if insertedID == reply.id {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 13))
                            .foregroundStyle(Theme.good)
                    }
                }
                Text(reply.text)
                    .font(.system(size: 16, weight: .semibold, design: .rounded))
                    .foregroundStyle(Theme.text)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Theme.line, lineWidth: 1))
        }
    }

    // MARK: Footer

    private var footer: some View {
        VStack(spacing: 4) {
            Button { model.refreshDiagnostics() } label: {
                Text(model.diagnostics)
                    .font(.system(size: 9))
                    .foregroundStyle(Theme.sub.opacity(0.7))
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            HStack(spacing: 8) {
                Button { model.switchKeyboard() } label: {
                    Image(systemName: "globe")
                        .font(.system(size: 18))
                        .foregroundStyle(Theme.text)
                        .frame(width: 46, height: 38)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                pill("Different ones") { model.different() }
                Spacer(minLength: 0)
                Button { model.delete() } label: {
                    Image(systemName: "delete.left")
                        .font(.system(size: 18))
                        .foregroundStyle(Theme.text)
                        .frame(width: 46, height: 38)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
            }
        }
    }

    private func pill(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 13, weight: .semibold, design: .rounded))
                .foregroundStyle(Theme.text)
                .padding(.horizontal, 14)
                .frame(minHeight: 38)
                .background(Color.white.opacity(0.08))
                .clipShape(Capsule())
                .overlay(Capsule().stroke(Theme.accentA.opacity(0.7), lineWidth: 1))
        }
    }
}
