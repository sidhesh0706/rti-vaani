import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRecognition, speak, stopSpeaking } from '../src/voice/browser.js';

function setBrowserGlobal(t, key, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { value, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, key, previous);
    else delete globalThis[key];
  });
}

test('recognition reports denied permission and ignores callbacks after cancellation', t => {
  let browserRecognition;
  setBrowserGlobal(t, 'SpeechRecognition', class {
    constructor() { browserRecognition = this; }
    start() {}
    abort() { this.onerror({ error: 'aborted' }); }
  });

  const errors = [];
  const results = [];
  let ends = 0;
  const session = createRecognition({
    locale: 'kn-IN', onFinal: result => results.push(result),
    onError: error => errors.push(error), onEnd: () => { ends++; }
  });
  session.start();
  browserRecognition.onerror({ error: 'not-allowed' });
  session.cancel();
  const result = [{ transcript: 'discard this', confidence: 0.5 }];
  result.isFinal = true;
  browserRecognition.onresult({ resultIndex: 0, results: [result] });
  browserRecognition.onend();
  assert.deepEqual(errors, ['permission']);
  assert.deepEqual(results, []);
  assert.equal(ends, 1);
});

test('cancelling readback settles its promise even when the browser sends no event', async t => {
  const voice = { lang: 'kn-IN' };
  setBrowserGlobal(t, 'SpeechSynthesisUtterance', class {});
  setBrowserGlobal(t, 'speechSynthesis', {
    getVoices: () => [voice],
    speak() {},
    cancel() {}
  });
  const reading = speak('ಕನ್ನಡ', 'kn-IN');
  stopSpeaking();
  assert.equal(await reading, false);
  assert.equal(await speak('Hindi', 'hi-IN'), false);
});
