import { useState } from 'react';
import { setGameSound, soundEnabled } from '../lib/game-sound';
import './game-feedback.css';

export function GameSoundToggle() {
  const [enabled, setEnabled] = useState(soundEnabled);
  return (
    <button
      type="button"
      aria-label="Game sound"
      aria-pressed={enabled}
      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold"
      onClick={() => {
        setEnabled(setGameSound(!enabled));
      }}
    >
      Sound {enabled ? 'on' : 'off'}
    </button>
  );
}
