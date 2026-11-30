import Foundation

struct Reply: Codable, Identifiable {
    let label: String
    let text: String
    var id: String { label + text }
}

struct SuggestResponse: Codable {
    let read: String
    let replies: [Reply]
    let tip: String
}

struct APIErrorBody: Codable {
    let error: String
}
