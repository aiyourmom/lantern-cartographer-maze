// Small WebAudio sound bank: every effect is synthesised, no audio files.
// The context starts on the first user gesture, as browsers require.

export function createSoundBank() {
  let context = null;

  function ensureContext() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, seconds, type, volume, delaySeconds = 0, slideTo = null) {
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delaySeconds;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    play(eventName) {
      if (eventName === 'move') tone(220, 0.045, 'triangle', 0.035);
      else if (eventName === 'bump') tone(92, 0.09, 'square', 0.05, 0, 64);
      else if (eventName === 'locked') {
        tone(160, 0.1, 'square', 0.06);
        tone(140, 0.12, 'square', 0.06, 0.09);
      } else if (eventName === 'key') {
        tone(880, 0.12, 'sine', 0.09);
        tone(1318, 0.18, 'sine', 0.09, 0.09);
      } else if (eventName === 'gate') {
        tone(196, 0.35, 'sawtooth', 0.05, 0, 392);
        tone(784, 0.2, 'sine', 0.07, 0.22);
      } else if (eventName === 'thorn') tone(620, 0.22, 'sawtooth', 0.08, 0, 180);
      else if (eventName === 'flare' || eventName === 'flare-pickup') {
        tone(520, 0.3, 'sine', 0.07, 0, 1180);
      } else if (eventName === 'chalk') tone(340, 0.05, 'triangle', 0.04);
      else if (eventName === 'win') {
        [523, 659, 784, 1046].forEach((note, i) => tone(note, 0.34, 'sine', 0.1, i * 0.13));
      }
    },
  };
}
