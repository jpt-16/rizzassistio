# One-tap "scan the chat" with an iOS Shortcut

Not a keyboard (that needs a native app), but close: tap once, the shortcut
screenshots whatever chat is on screen, asks the API, shows the 3 replies, and
copies the one you pick. Then you paste it into the chat.

I couldn't test this on an iPhone from the build sandbox. If a step looks
different on your iOS version, tell me which one and I'll adjust.

## Build it (Shortcuts app → + → New Shortcut)

Name it **Rizz**. Add these actions in order:

1. **Get Latest Photos** → Count `1` (the iOS "Take Screenshot" action often returns nothing when a Shortcut is started by Back Tap, so you take the screenshot yourself first and the Shortcut grabs it). First run asks for Photos access: Allow Full Access.
2. **Resize Image** → Width `700`, Height `Auto` (input must be the Photos result)
3. **Convert Image** → to **JPEG**, quality low/medium
4. **Base64 Encode** → set **Line Breaks: None**
5. **Text** → `data:image/jpeg;base64,` followed by the *Base64 Encoded* variable (one line, no spaces)
6. **Get Contents of URL**
   - URL: `https://YOUR-APP.vercel.app/api/suggest`
   - Method: **POST**, Request Body: **JSON**
   - Add fields (all Text unless noted):
     - `image` = the Text from step 5
     - `passcode` = your APP_PASSCODE
     - `tone` = `mix`
     - `format` = `texts`
7. **Get Dictionary Value** → key `texts` from *Contents of URL*
8. **Choose from List** → input: the list from step 7 (prompt: "Pick one")
9. **Copy to Clipboard** → *Chosen Item*
10. (optional) **Show Notification** → "Copied"

Tip: if you get an error, add **Show Result** after step 6 to see the API's message
(wrong passcode, daily limit, etc.).

## Trigger it without opening the app

Settings → Accessibility → Touch → **Back Tap** → Double Tap (or Triple Tap) → pick **Rizz**.
Or: Settings → Action Button → Shortcut → **Rizz** (iPhone 15 Pro and newer).

Now in any chat: take a screenshot (side button + Volume Up), wait a second for it to save, double-tap the back of the phone, wait ~2-3s, pick a reply, paste.

## Notes

- The passcode is stored inside the shortcut. Don't share the shortcut.
- It uses the same limits as the app (30/hour per IP, 150/day).
- The screenshot includes your whole screen. Crop mentally: the model reads only the chat, but anything else visible (notifications, other names) is sent to DeepSeek too.
