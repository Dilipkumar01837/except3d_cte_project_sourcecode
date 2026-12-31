import { useState } from 'react';
import { circuit } from './mission';

export function MissionCircuit({
  slug,
  onCode,
  results,
  cleared,
}: {
  slug: string;
  results?: boolean[] | undefined;
  cleared?: boolean;
  onCode?: () => void;
}) {
  const game = circuit(slug);
  const [step, setStep] = useState(0);
  const [miss, setMiss] = useState('');
  if (!game) return null;
  const done = step === game.rounds.length;
  const round = game.rounds[Math.min(step, game.rounds.length - 1)];
  if (!round) return null;
  const [signal, correct, b, c, hint] = round;
  const options = (step === 0 ? [b, correct, c] : [c, b, correct]).filter(Boolean);
  const count = results?.length ?? 0;
  const passed = results?.filter(Boolean).length ?? 0;
  const distance = count ? passed / count : cleared ? 1 : step / game.rounds.length;
  const feedback = count
    ? passed === count
      ? 'All sample checkpoints passed. Submit to verify the full mission.'
      : 'Check example ' +
        String((results?.indexOf(false) ?? 0) + 1) +
        '. Compare the printed output with the target.'
    : cleared
      ? 'Mission cleared. You can practice again.'
      : '';
  return (
    <section className="mission-rail" aria-label="Practice circuit">
      <div className="rail-label">
        {game.name} / {count ? 'Code run' : 'Practice'} {count ? passed : step} of{' '}
        {count || game.rounds.length}
      </div>
      {feedback && <p role="status">{feedback}</p>}
      <svg viewBox="0 0 360 48" aria-hidden="true">
        <path d="M0 46L42 16 69 37 118 6 164 43 237 12 265 37 312 9 360 46" fill="#394870" />
        {game.name === 'Lake ferry' ? (
          <path
            d="M0 36 Q15 28 30 36 T60 36 T90 36 T120 36 T150 36 T180 36 T210 36 T240 36 T270 36 T300 36 T330 36 T360 36 V48H0Z"
            fill="#328bc1"
          />
        ) : game.name === 'Orbital shuttle' ? (
          <g fill="#f8ae83">
            <circle cx="240" cy="15" r="12" />
            <ellipse cx="240" cy="15" rx="25" ry="4" stroke="#ffbc83" fill="none" />
          </g>
        ) : ['Firefly bridge', 'Canopy lift'].includes(game.name) ? (
          [52, 74, 106, 222, 248, 290].map((x) => (
            <path
              key={x}
              transform={'translate(' + String(x) + ' 0)'}
              d="M-12 31 0 4 12 31Z"
              fill="#4490a4"
            />
          ))
        ) : game.name === 'Ice crossing' ? (
          <path d="M92 22L118 6 138 22 118 16Z M208 24L237 12 250 24Z" fill="#c4eeff" />
        ) : (
          [65, 140, 225, 280].map((x) => (
            <circle
              key={x}
              cx={x}
              cy="21"
              r="12"
              stroke="#e38549"
              strokeDasharray="5 2"
              strokeWidth="5"
              fill="#202c4b"
            />
          ))
        )}

        <path d="M20 33H340" stroke="#8298bc" strokeWidth="4" strokeDasharray="6 3" />
        <path d={'M20 33H' + String(20 + 320 * distance)} stroke="#ffc35a" strokeWidth="4" />
        {[20, 180, 340].map((x) => (
          <circle key={x} cx={x} cy="33" r="6" fill="#ffe2a0" />
        ))}
        <g style={{ transform: 'translateX(' + String(320 * distance) + 'px)' }}>
          <path d="M4 18H12L18 10H26L35 21 30 27H7Z" fill="#ff6653" />
          <path d="M17 18L20 13H24L28 18Z" fill="#fff" />
        </g>
      </svg>
      {count > 0 && (
        <div className="rail-options">
          {results?.map((ok, index) => (
            <span key={index}>
              {ok ? 'Passed' : 'Retry'} {index + 1}
            </span>
          ))}
        </div>
      )}
      <strong>
        {count
          ? passed === count
            ? 'Examples passed'
            : 'Crossing paused'
          : done
            ? 'Practice complete'
            : game.task}
      </strong>
      {!count && !done && (
        <>
          <output>{signal}</output>
          <div className="rail-options">
            {options.map((x) => (
              <button
                type="button"
                key={x}
                aria-pressed={miss === x}
                onClick={() => {
                  if (x !== correct) {
                    setMiss(x);
                    return;
                  }
                  setMiss('');
                  setStep(step + 1);
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      {!count && (
        <p aria-live="polite">
          {done
            ? 'Now write the rule for any input. Run the examples, then submit to earn XP.'
            : miss
              ? 'Try again. ' + hint
              : step
                ? 'First checkpoint reached. Try the next signal.'
                : 'Choose the right output to move the rover.'}
        </p>
      )}
      {!count && done && (
        <button
          type="button"
          onClick={() => {
            setStep(0);
          }}
        >
          Replay
        </button>
      )}
      {onCode && (
        <button type="button" className="rail-code" onClick={onCode}>
          {done ? 'Program the crossing' : 'Open code editor'}
        </button>
      )}
    </section>
  );
}
