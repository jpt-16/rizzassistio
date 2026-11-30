import Foundation

enum APIError: LocalizedError {
    case server(String)
    case badResponse
    case network(String)

    var errorDescription: String? {
        switch self {
        case .server(let message): return message
        case .badResponse: return "The server sent something unexpected. Try again."
        case .network(let message): return "Can't reach the server. \(message)"
        }
    }
}

enum APIClient {
    /// Uploads the JPEG as the raw request body (the server's raw-upload path).
    static func suggest(jpeg: Data, tone: String, avoid: [String] = []) async throws -> SuggestResponse {
        guard var comps = URLComponents(string: Config.baseURL + "/api/suggest") else { throw APIError.badResponse }
        var items = [URLQueryItem(name: "tone", value: tone)]
        for text in avoid { items.append(URLQueryItem(name: "avoid", value: String(text.prefix(200)))) }
        comps.queryItems = items
        guard let url = comps.url else { throw APIError.badResponse }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.httpBody = jpeg
        request.timeoutInterval = 25
        request.setValue("image/jpeg", forHTTPHeaderField: "Content-Type")
        request.setValue(Config.passcode, forHTTPHeaderField: "X-Passcode")

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: request)
        } catch {
            throw APIError.network(error.localizedDescription)
        }
        guard let http = response as? HTTPURLResponse else { throw APIError.badResponse }
        if http.statusCode == 200 {
            guard let decoded = try? JSONDecoder().decode(SuggestResponse.self, from: data) else { throw APIError.badResponse }
            return decoded
        }
        if let body = try? JSONDecoder().decode(APIErrorBody.self, from: data) {
            throw APIError.server(body.error)
        }
        throw APIError.server("Server error (\(http.statusCode)).")
    }
}
