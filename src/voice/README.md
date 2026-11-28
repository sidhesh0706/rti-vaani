# Voice adapter contract

Add `browser.js` alongside this file. Export:

- `createRecognition({ locale, onInterim, onFinal, onError, onEnd })` returning `{ start, stop, cancel }`. Call `onInterim(text)` for interim updates and `onFinal({ text, confidence })` for finalized segments. Confidence is optional. Call `onEnd()` when listening ends, including after errors, and send string error codes to `onError`.
- `speak(text, locale)` resolving to `true` when readback was available and finished, or `false` when a suitable voice was unavailable.
- `stopSpeaking()` to cancel readback.

The app falls back to the device's Web Speech synthesis if the adapter is absent. Optional microphone support is loaded from the adapter. Wispr Flow enters text into standard form controls and uses the same Continue handler as typed text.
