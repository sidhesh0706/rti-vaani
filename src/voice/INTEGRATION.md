# Voice integration notes

The adapter in `browser.js` is optional and implements the contract in `README.md`.

- Wispr Flow remains the primary demo path: it types into the existing textarea, so the normal Continue handler receives ordinary text. No Wispr Flow SDK, audio capture, or API key is used.
- Browser microphone input uses the Web Speech API when `SpeechRecognition` or `webkitSpeechRecognition` is available. Interim text is display-only; final text is appended by `src/app.js`, preserving text already accepted in the field.
- Readback uses a matching `en-IN`, `kn-IN`, or `hi-IN` voice, with a same-language fallback. If no voice exists, `speak()` resolves `false` and the UI displays the `missingVoice` message.
- The UI stops readback before listening and cancels listening before readback. Permission, silence, network, and unavailable-API errors are surfaced through the existing `micError`/`micMissing` messages.

Manual checks for the integration:

1. Use Wispr Flow in the initial complaint field and press Continue.
2. Use the browser microphone for a Kannada road complaint; verify interim text does not replace accepted text.
3. On review, use Wispr Flow to enter `Change the village to Kallur` and verify the existing command parser handles it.
4. Deny microphone permission and verify the typed/Wispr Flow fallback remains usable.
5. Disable or remove a matching Kannada TTS voice and verify text remains visible with the unavailable-readback message.

Device/browser availability of Wispr Flow, microphone permissions, speech recognition, and Kannada voices must be recorded from the actual demo device.
