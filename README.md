# RTI‑Vaani

A mobile-first, local prototype for turning a village-road concern into a request for government records. The road and applicant in **Try a fictional sample** are demonstration data.

## Run it

From the repo root, run:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). No credentials or `.env` file are needed. The first Docker build fetches the Node base image if it is missing.

For local development without Docker, use Node.js 22 or later:

```sh
npm start
npm test
```

There are no package dependencies. `PORT` is optional for local runs and defaults to `3000`. The app does not automatically read a `.env` file.

## Demo

1. Select Kannada for the Kannada demo, or keep English to follow these example commands.
2. Select **Start speaking** and dictate the issue into the focused field using your installed Wispr Flow shortcut. Tap **Continue** after each answer. You can also type throughout. **Try a fictional sample** moves directly to a populated review.
3. On the review screen, dictate **Change the village to Kallur**. Verify the updated location and confirm.
4. Open **Edit draft**. Dictate **Why are you asking for request two?** Then enter **Remove request three** and confirm.
5. Download the application. It should show Kallur and omit both the third request and the plain-language explanations.
6. **Proceed to filing** opens a simulation. Verify the responsible authority independently before using a draft outside the prototype.

Readback uses available device voices. The browser microphone is enabled by the teammate's adapter described in [the voice contract](src/voice/README.md). Wispr Flow dictation uses an installed Wispr Flow app and accepts ordinary text input throughout.

Save on this device stores a finalized draft, including entered contact details, in the current browser. Use fictional details on a shared demo machine. The app server serves static files and does not receive entered answers or completed drafts.

The template is based on [the Right to Information Act, 2005](https://www.indiacode.nic.in/bitstream/123456789/6926/1/the_right_to_information_act%2C_2005.pdf), Sections 6(1), 6(2) and 7(5).
