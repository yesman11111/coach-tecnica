// Sintesi vocale in italiano. Su iOS la voce va "sbloccata" con un tocco dell'utente (prime).

export function createVoice() {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  let enabled = true;
  let voice = null;

  function pickVoice() {
    if (!synth) return;
    const voices = synth.getVoices();
    voice = voices.find((v) => v.lang === 'it-IT') ?? voices.find((v) => v.lang?.startsWith('it')) ?? null;
  }
  if (synth) {
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);
  }

  function speak(text) {
    if (!synth || !enabled || !text) return;
    synth.cancel(); // l'ultimo avviso conta più di quelli vecchi
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT';
    u.rate = 1.1;
    if (voice) u.voice = voice;
    synth.speak(u);
  }

  return {
    speak,
    prime() {
      if (!synth) return;
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.speak(u);
    },
    set enabled(value) {
      enabled = Boolean(value);
      if (!enabled) synth?.cancel();
    },
    get enabled() {
      return enabled;
    },
    get available() {
      return Boolean(synth);
    },
  };
}
