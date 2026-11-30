# One-tap reply helper with an iOS Shortcut

Not a keyboard (that needs a native app), but close: screenshot a chat, double-tap
the back of the phone, pick a reply, paste.

I couldn't test this on an iPhone from the build sandbox. If a step looks
different on your iOS version, tell me which one.

## Build it (Shortcuts app -> + -> Edit; ignore the "Describe a shortcut" box)

Name it **Rizz**. Add exactly these 6 actions:

1. **Get Latest Photos** -> Count `1`. Allow Photos access when asked.
   (The "Take Screenshot" action returns nothing when a Shortcut is started by
   Back Tap, so you take the screenshot yourself first.)
2. **Resize Image** -> Width `700`, Height `Auto` (input: the Photos from step 1)
3. **Convert Image** -> to **JPEG**, quality low/medium (input: the Resized Image)
4. **Get Contents of URL**
   - URL: `https://YOUR-APP.vercel.app/api/suggest?tone=mix&format=texts`
   - Method: **POST**
   - Headers (tap to expand, **Add new header** twice):
     - `Content-Type` = `image/jpeg`
     - `X-Passcode` = your APP_PASSCODE
   - Request Body: **File**, and pick the **Converted Image** variable
5. **Get Dictionary Value** -> key `texts` from *Contents of URL*
6. **Choose from List** -> then **Copy to Clipboard** (*Chosen Item*)

No Base64, no Text action, no JSON fields. Tone can be `mix`, `playful`, `chill`,
`confident` or `deeper` in the URL.

If it errors, add **Show Content** right after step 4 to see the server's message.

## Use it

1. In any chat, take a screenshot (side button + Volume Up).
2. Wait a second for it to save, then double-tap the back of the phone
   (Settings -> Accessibility -> Touch -> Back Tap -> Double Tap -> Rizz).
3. After ~2-3 s pick a reply from the list, then paste it into the chat.

## Notes

- The passcode is stored inside the shortcut. Don't share the shortcut.
- Same limits as the app (30/hour per IP, 150/day).
- The latest photo is used, so take the screenshot right before running it.
- Anything visible in the screenshot (names, notifications) is sent to DeepSeek.
