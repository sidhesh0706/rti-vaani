const recognitionConstructor = () =>
  globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;

let activeRecognition = null;
let settleActiveSpeech = null;

export function createRecognition({ locale, onInterim, onFinal, onError, onEnd }) {
  const Constructor = recognitionConstructor();
  if (!Constructor) {
    onError?.('unavailable');
    onEnd?.();
    return null;
  }

  const recognition = new Constructor();
  let ended = false;
  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  const finish = () => {
    if (ended) return;
    ended = true;
    if (activeRecognition === recognition) activeRecognition = null;
    onEnd?.();
  };

  recognition.onresult = event => {
    if (ended) return;
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const alternative = result[0];
      if (!alternative?.transcript) continue;
      if (result.isFinal) onFinal?.({ text: alternative.transcript.trim(), confidence: alternative.confidence });
      else onInterim?.(alternative.transcript);
    }
  };
  recognition.onerror = event => {
    if (ended) return;
    const code = event.error;
    if (code === 'not-allowed') onError?.('permission');
    else if (code === 'service-not-allowed' || code === 'audio-capture') onError?.('unavailable');
    else onError?.(code || 'recognition');
  };
  recognition.onend = finish;

  return {
    start() {
      if (activeRecognition && activeRecognition !== recognition) activeRecognition.stop();
      activeRecognition = recognition;
      try { recognition.start(); }
      catch (error) { onError?.(error.name === 'NotAllowedError' ? 'permission' : 'start'); finish(); }
    },
    stop() { try { recognition.stop(); } catch { finish(); } },
    cancel() {
      finish();
      try { recognition.abort(); } catch { /* Already stopped. */ }
    }
  };
}

export function stopSpeaking() {
  settleActiveSpeech?.(false);
  globalThis.speechSynthesis?.cancel();
}

export function speak(value, locale) {
  const synthesis = globalThis.speechSynthesis;
  if (!synthesis || typeof globalThis.SpeechSynthesisUtterance !== 'function') return Promise.resolve(false);
  stopSpeaking();
  const voices = synthesis.getVoices?.() ?? [];
  const exact = voices.find(voice => voice.lang?.toLowerCase() === locale.toLowerCase());
  const language = locale.slice(0, 2).toLowerCase();
  const matching = exact ?? voices.find(voice => voice.lang?.toLowerCase().startsWith(language));
  if (!matching) return Promise.resolve(false);

  return new Promise(resolve => {
    const utterance = new globalThis.SpeechSynthesisUtterance(value);
    utterance.lang = locale;
    utterance.voice = matching;
    let settled = false;
    const settle = result => {
      if (settled) return;
      settled = true;
      if (settleActiveSpeech === settle) settleActiveSpeech = null;
      resolve(result);
    };
    settleActiveSpeech = settle;
    utterance.onend = () => settle(true);
    utterance.onerror = () => settle(false);
    try { synthesis.speak(utterance); }
    catch { settle(false); }
  });
}
