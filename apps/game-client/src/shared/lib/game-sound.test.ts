import { afterEach, describe, expect, it, vi } from 'vitest';
import { playGameSound, setGameSound, soundEnabled } from './game-sound';

describe('game audio preferences', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts muted and stores the explicit choice between visits', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key),
      setItem: (key: string, value: string) => values.set(key, value),
    });
    vi.stubGlobal('AudioContext', undefined);
    expect(soundEnabled()).toBe(false);
    expect(setGameSound(true)).toBe(true);
    expect(soundEnabled()).toBe(true);
    expect(setGameSound(false)).toBe(false);
    expect(soundEnabled()).toBe(false);
  });

  it('keeps playing silently when the storage API is unavailable', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(setGameSound(true)).toBe(false);
    expect(() => {
      playGameSound('unlock');
    }).not.toThrow();
  });
});
