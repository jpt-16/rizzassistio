# Rizz Assist iOS app + keyboard: Xcode setup (milestone 1)

Goal of this milestone: find out whether the keyboard can read your latest screenshot,
and get replies typed straight into TikTok/Instagram. Personal use, free Apple ID.

I can't compile Swift where I work, so expect a round or two of fixing build errors:
send me the Xcode error text or a screenshot.

## 1. Create the project (about 5 min)

1. Xcode -> **File > New > Project > iOS > App**.
   - Product Name: `RizzAssist`, Interface: **SwiftUI**, Language: **Swift**.
   - Team: your Apple ID (**Personal Team**). Bundle Identifier: something unique, e.g. `com.yourname.RizzAssist`.
2. Replace the template's two files with ours:
   - Open `ios/RizzAssist/RizzAssistApp.swift` and `ios/RizzAssist/ContentView.swift` from this repo,
     and paste their contents over the template's files of the same name.
3. **File > New > Target > iOS > Custom Keyboard Extension**.
   - Product Name: `RizzKeyboard`. If asked to activate the scheme, choose Cancel (keep RizzAssist).
4. In the `RizzKeyboard` folder: replace the template `KeyboardViewController.swift` with ours, and
   add `KeyboardView.swift` and `KeyboardModel.swift` (right-click the RizzKeyboard group >
   **Add Files to "RizzAssist"...**, tick only the **RizzKeyboard** target).

## 2. Shared files (both targets)

1. **Add Files to "RizzAssist"...** and select these 5 files from `ios/Shared/`:
   `Models.swift`, `APIClient.swift`, `ImageEncoder.swift`, `ScreenshotProvider.swift`, and your `Config.swift`.
   Tick **both** targets: `RizzAssist` and `RizzKeyboard`.
2. Create `Config.swift` first: copy `ios/Shared/Config.example.swift` to `ios/Shared/Config.swift`
   and fill in your passcode (same `APP_PASSCODE` as Vercel). Add **only** `Config.swift`, not the
   `.example` file (two `Config` enums would clash). `Config.swift` is git-ignored.

## 3. Settings in Xcode

- **RizzKeyboard** target > **Info** tab (or its `Info.plist`): under `NSExtension > NSExtensionAttributes`
  set **RequestsOpenAccess** to **YES**. Without it the keyboard cannot use the network.
- **Both targets > Info tab**: add **Privacy - Photo Library Usage Description** =
  `Reads your latest screenshot to suggest replies.`
- **Both targets > Signing & Capabilities**: Automatically manage signing, Team = Personal Team.
- If Xcode says "missing import of defining module 'Combine'": add `import Combine` at the top of `KeyboardModel.swift` (already in the repo copy).
- If you get Swift concurrency errors: Build Settings > search **Swift Language Version** > set to **Swift 5**
  (for both targets).

## 4. Run on your iPhone 17e

1. Plug it in. iPhone: Settings > Privacy & Security > **Developer Mode** on (it restarts).
2. Pick your iPhone as the run destination, scheme **RizzAssist**, press Run.
3. First time: iPhone Settings > General > VPN & Device Management > trust your Apple ID.
4. The free-account build expires after 7 days; just press Run again from Xcode.

## 5. Turn it on

1. In the app: tap **Allow Photos** (Full Access is best).
2. iPhone Settings > General > Keyboard > Keyboards > **Add New Keyboard...** > **Rizz Assist**.
3. Tap **Rizz Assist** in that list and switch on **Allow Full Access**.

## 6. Test, in this order

1. **App test.** Take a screenshot of a chat (side button + Volume Up). In the app tap
   **Try latest screenshot**. You should see the thumbnail, size/time, and 3 replies with Copy.
   If this fails, the problem is Photos, the server, or Config, not the keyboard.
2. **Keyboard diagnostics.** Open Notes or an Instagram DM, hold the globe key, pick Rizz Assist.
   The small grey line shows `Full Access | Photos | clipboard`. Send me a screenshot of that line.
3. **Keyboard replies.** Take a screenshot, switch to the keyboard, tap **Get replies**.
   Tap a reply to type it into the message box. **Different** asks for new ones.

## If the keyboard can't read Photos

Tap the screenshot thumbnail that appears after taking a screenshot, choose **Copy**, then in the
keyboard tap **Use screenshot from clipboard**. Tell me which of Photos/clipboard worked; that
decides the next version.

## Known limits

- The passcode is compiled into the app: personal use only.
- Free Apple ID builds expire every 7 days.
- Needs the Vercel app deployed (it is) with the raw-upload path (it is).
