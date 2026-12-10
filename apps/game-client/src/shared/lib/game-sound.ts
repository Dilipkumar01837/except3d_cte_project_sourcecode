const preference = 'cte:game-sound';
let audio: AudioContext | undefined;

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(preference) === 'on';
  } catch {
    return false;
  }
}

export function setGameSound(enabled: boolean): boolean {
  try {
    localStorage.setItem(preference, enabled ? 'on' : 'off');
  } catch {
    return false;
  }
  if (enabled) playGameSound('pass');
  return enabled;
}

export function playGameSound(cue: 'pass' | 'fail' | 'unlock'): void {
  if (!soundEnabled() || typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    const context = audio;
    void context
      .resume()
      .then(() => {
        if (!soundEnabled() || context.state !== 'running') return;
        const notes = cue === 'unlock' ? [330, 440, 660] : cue === 'pass' ? [440, 550] : [280, 220];
        notes.forEach((frequency, index) => {
          const start = context.currentTime + index * 0.09;
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(0.035, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
          oscillator.connect(gain).connect(context.destination);
          oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
          };
          oscillator.start(start);
          oscillator.stop(start + 0.16);
        });
      })
      .catch(() => undefined);
  } catch {
    /* Gameplay also works when audio is unavailable. */
  }
}
