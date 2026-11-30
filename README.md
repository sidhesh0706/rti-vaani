# RTI‑Vaani

A mobile-first, local prototype for turning a village-road concern into a request for government records. The road and applicant in **Try a fictional sample** are demonstration data.

## Run it

From the repo root, run:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Mock mode starts without credentials or a `.env` file. The first Docker build installs Chromium and its system dependencies.

For local development without Docker, use Node.js 22 or later:

```sh
npm ci
npx playwright install chromium
npm start
```

`PORT` defaults to `3000` for local runs. On Linux desktops, run `npx playwright install --with-deps chromium` if Chromium's system libraries are missing. The server loads a local `.env` when present.

## Demo

1. Select Kannada for the Kannada demo, or keep English to follow these example commands.
2. Select **Start speaking** and dictate the issue into the focused field using your installed Wispr Flow shortcut. Tap **Continue** after each answer. You can also type throughout. **Try a fictional sample** moves directly to a populated review.
3. On the review screen, dictate **Change the village to Kallur**. Verify the updated location and confirm.
4. Open **Edit draft**. Dictate **Why are you asking for request two?** Then enter **Remove request three** and confirm.
5. Download the application. It should show Kallur and omit both the third request and the plain-language explanations.
6. On **Edit draft**, open **Automated submission demo**, check **Run the mock submission after I confirm this draft**, and enter fictional details. Optionally attach a PDF, PNG, or JPEG and select WhatsApp delivery. Confirm by voice or button. You can also confirm first and open the same form via **Proceed to filing**.
7. On Windows or macOS running `npm start`, the Playwright Chromium window opens visibly with a 350 ms delay between actions. The default Docker build uses headless Chromium. The final screen shows the mock tracking ID, reminder date, PDF, and simulated WhatsApp message if requested.

Readback uses available device voices. The browser microphone is enabled by the teammate's adapter described in [the voice contract](src/voice/README.md). Wispr Flow dictation uses an installed Wispr Flow app and accepts ordinary text input throughout.

The home screen also offers **I’m helping someone else**. It uses the same interview and reminds the helper to verify the resident’s details and consent.

Save on this device stores a finalized draft in the current browser. The server receives case details and any attachment only when you opt into the mock submission. Use fictional details for demos. Mock records, evidence, and generated PDFs are stored in `.auto-submit-data/` locally or the named Docker volume. Check the responsible authority independently before using a draft outside the prototype.

The template is based on [the Right to Information Act, 2005](https://www.indiacode.nic.in/bitstream/123456789/6926/1/the_right_to_information_act%2C_2005.pdf), Sections 6(1), 6(2) and 7(5).

## Verify the add-on independently

After installing Chromium:

```sh
npm run test:auto-submit
```

The test starts a temporary server and data directory. It drives the standalone mock portal with real Playwright, submits evidence, verifies the protected PDF and deduplication, queries the mock WhatsApp webhook with text and an audio-note fixture, and drives the existing confirmation screen into the automated receipt. No WhatsApp traffic leaves the test.

## Endpoints and live WhatsApp

- `GET /mock-portal` provides the standalone demo form. `POST /mock-portal` creates a simulated receipt.
- `POST /api/auto-submissions` takes multipart form data, including optional evidence, and coordinates the Playwright submission, PDF, and WhatsApp confirmation.
- `GET /generated-pdfs/<tracking_id>.pdf?expires=…&signature=…` offers a 24-hour signed PDF link. A bare tracking ID does not grant access.
- `POST /webhooks/whatsapp` returns a TwiML status response. In mock mode, direct testing requires a loopback connection and the configured `WHATSAPP_MOCK_WEBHOOK_TOKEN` in the `X-RTI-Demo-Token` header.

For a trusted live WhatsApp demo, enable `WHATSAPP_MODE=twilio` in a local `.env`, set the Twilio account credentials and sender, and set `PUBLIC_BASE_URL` to the externally reachable HTTPS origin. Set `TWILIO_ALLOWED_RECIPIENTS` to your opted-in demo numbers. Direct the sender's incoming webhook to `/webhooks/whatsapp`; the server validates Twilio's signature. A case is still submitted only to the mock portal.

During an open WhatsApp conversation window, the server queues the confirmation text and PDF as separate messages. For an outbound message outside the window, configure an approved `twilio/media` template via `TWILIO_WHATSAPP_TEMPLATE_SID`. Its body variables 1–4 are the tracking ID, department, locality, and reminder date. Configure its media URL as the public origin plus `/generated-pdfs/{{5}}`, with an approved PDF example. [Twilio media requirements](https://www.twilio.com/docs/whatsapp/tutorial/send-and-receive-media-messages-twilio-api-whatsapp)

The existing Web Speech recognizer accepts device microphone input. For WhatsApp audio attachments, optionally provide an OpenAI-compatible transcription endpoint via `WHATSAPP_STT_URL`; it receives only audio from an authenticated Twilio media response. Without it, the webhook returns the latest case status and asks the user to type the tracking ID for a specific case. The 30-day date is a follow-up reminder, and the app performs no automatic legal escalation.
