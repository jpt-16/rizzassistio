import SwiftUI
import UIKit

struct KeyboardView: View {
    @ObservedObject var model: KeyboardModel

    var body: some View {
        VStack(spacing: 8) {
            toneRow
            content
            Spacer(minLength: 0)
            Text(model.diagnostics)
                .font(.system(size: 10))
                .foregroundStyle(.secondary)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            bottomRow
        }
        .padding(8)
        .background(Color(.secondarySystemBackground))
    }

    private var toneRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(model.tones) { tone in
                    Button(tone.label) { model.tone = tone.id }
                        .font(.system(size: 14, weight: model.tone == tone.id ? .semibold : .regular))
                        .padding(.horizontal, 12)
                        .frame(minHeight: 32)
                        .background(model.tone == tone.id ? Color.accentColor : Color(.systemBackground))
                        .foregroundStyle(model.tone == tone.id ? Color.white : Color.primary)
                        .clipShape(Capsule())
                }
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle:
            VStack(spacing: 8) {
                Text("Take a screenshot of the chat, then tap:")
                    .font(.system(size: 13)).foregroundStyle(.secondary)
                Button("Get replies") { model.getReplies() }
                    .buttonStyle(.borderedProminent)
                Button("Use screenshot from clipboard") { model.getRepliesFromClipboard() }
                    .font(.system(size: 13))
            }
        case .loading(let message):
            HStack(spacing: 8) {
                ProgressView()
                Text(message).font(.system(size: 14))
            }
            .frame(maxWidth: .infinity, minHeight: 80)
        case .results(let response):
            VStack(spacing: 6) {
                Text(response.read)
                    .font(.system(size: 12)).foregroundStyle(.secondary)
                    .lineLimit(2)
                ForEach(response.replies) { reply in
                    Button {
                        model.insert(reply.text)
                    } label: {
                        Text(reply.text)
                            .font(.system(size: 15))
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 10).padding(.vertical, 8)
                            .background(Color(.systemBackground))
                            .foregroundStyle(Color.primary)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }
            }
        case .failed(let message):
            VStack(spacing: 8) {
                Text(message)
                    .font(.system(size: 13)).foregroundStyle(.red)
                    .multilineTextAlignment(.center)
                HStack {
                    Button("Try again") { model.getReplies() }
                    Button("Use clipboard") { model.getRepliesFromClipboard() }
                }
                .font(.system(size: 13))
            }
        }
    }

    private var bottomRow: some View {
        HStack(spacing: 8) {
            Button { model.switchKeyboard() } label: { Image(systemName: "globe").frame(width: 44, height: 36) }
            Button("Different") { model.different() }.font(.system(size: 14))
            Spacer()
            Button("Refresh") { model.refreshDiagnostics() }.font(.system(size: 12))
            Button { model.delete() } label: { Image(systemName: "delete.left").frame(width: 44, height: 36) }
        }
    }
}
