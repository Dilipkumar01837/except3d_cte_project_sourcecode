import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';
import './forest-gate.css';

export function HomePage() {
  const signedIn = useAuthStore((state) => state.isAuthenticated);
  const destination = signedIn ? '/worlds' : '/register';
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [open, setOpen] = useState(false);

  return (
    <div className="forest-quest">
      <div className="quest-shell">
        <header className="quest-header">
          <span>Python Forest</span>
          <span>Gate puzzle · Preview</span>
        </header>
        <section className="quest-stage" aria-labelledby="gate-title">
          <img
            src={open ? '/forest-gate-open.png' : '/forest-gate.png'}
            width="480"
            height="232"
            alt={
              open
                ? 'The stone arch glows green and the path is open.'
                : 'A cloaked traveler reaches a locked stone arch in a moonlit pine forest.'
            }
          />
          <div className="quest-title">
            <h1 id="gate-title">
              The Forest
              <br />
              <em>Gate</em>
            </h1>
          </div>
        </section>
        <div className="quest-console">
          <section>
            <h2>{open ? 'Passage unlocked' : 'Crack the gate code'}</h2>
            <p>
              {open
                ? 'Six sparks. The lock clicks and the stones slide apart.'
                : 'Someone scratched three lines of Python into the arch. The lock takes one number. What does the last line print?'}
            </p>
            <pre>
              <code>
                <span>torches</span> = 2{'\n'}
                <span>sparks</span> = 3{'\n'}
                <b>print</b>(torches * sparks)
              </code>
            </pre>
          </section>
          <section className="quest-controls">
            {open ? (
              <Link className="quest-action" to={destination}>
                {signedIn ? 'Choose a world' : 'Create a player profile'}
              </Link>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (answer.trim() === '6') {
                    setOpen(true);
                    setFeedback('Correct! The gate opens.');
                  } else {
                    setFeedback('Still locked. Multiply the two values and try again.');
                  }
                }}
              >
                <label htmlFor="gate-code">Gate code</label>
                <div className="quest-input">
                  <input
                    id="gate-code"
                    required
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Enter output"
                    value={answer}
                    onChange={(event) => {
                      setAnswer(event.target.value);
                      setFeedback('');
                    }}
                  />
                  <button className="quest-action" type="submit">
                    Unlock →
                  </button>
                </div>
              </form>
            )}
            <p role="status">{feedback}</p>
            {open ? (
              <button
                className="quest-link"
                onClick={() => {
                  setOpen(false);
                  setAnswer('');
                  setFeedback('');
                }}
              >
                Replay puzzle
              </button>
            ) : (
              <Link className="quest-link" to={destination}>
                {signedIn ? 'Go to worlds' : 'Skip to registration'}
              </Link>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
