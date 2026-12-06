import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { worldApi, type WorldSummary } from '@/features/worlds/lib/world-api';
import { leaderboardApi, type LeaderboardEntry } from '@/features/leaderboard/lib/leaderboard-api';
import './cinematic-home.css';

const mechanics = [
  [
    '01',
    'Escape Room Missions',
    'Decode clues, write the solution, and unlock the next chamber.',
    '/worlds',
  ],
  [
    '02',
    'Competitive Coding Duels',
    'Race another player against the same challenge in real time.',
    '/duels',
  ],
  [
    '03',
    'Adaptive AI Hints',
    'Get guidance when a mission stalls, then solve it yourself.',
    '/challenges',
  ],
  ['04', 'World Progression', 'Earn XP, open new worlds, and climb the rankings.', '/leaderboard'],
] as const;

export function HomePage() {
  const signedIn = useAuthStore((state) => state.isAuthenticated);
  const destination = signedIn ? '/worlds' : '/register';
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [open, setOpen] = useState(false);
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    void worldApi
      .list()
      .then((data) => {
        if (active) setWorlds(data);
      })
      .catch(() => {});
    void leaderboardApi
      .list('global')
      .then((data) => {
        if (active) setLeaders(data.leaderboard.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [signedIn]);

  return (
    <div className="cinematic-home">
      <section className="cinematic-hero" aria-labelledby="cinematic-title">
        <div className="cinematic-hero-content">
          <p className="cinematic-kicker">THE SYSTEM / ACTIVE</p>
          <h1 id="cinematic-title">
            CODE
            <br />
            <span>TO ESCAPE</span>
          </h1>
          <p className="cinematic-hero-line">
            THE SYSTEM THINKS YOU&apos;RE TRAPPED.
            <br />
            PROVE IT WRONG.
          </p>
          <p className="cinematic-copy">
            Infiltrate digital worlds, solve programming challenges, defeat rogue AI systems and
            escape before the system shuts you down.
          </p>
          <div className="cinematic-actions">
            <Link className="cinematic-button" to={destination}>
              BEGIN YOUR ESCAPE â†—
            </Link>
            <a className="cinematic-button cinematic-button-outline" href="#missions">
              EXPLORE MISSIONS
            </a>
          </div>
        </div>
        <span className="cinematic-hero-index">CTE / 001 â€” THE ESCAPE PROTOCOL</span>
      </section>

      <section id="missions" className="cinematic-section">
        <p className="cinematic-kicker">FIELD MANUAL / CORE SYSTEMS</p>
        <h2>
          FOUR WAYS TO <span>BREAK FREE.</span>
        </h2>
        <div className="cinematic-mechanic-grid">
          {mechanics.map(([number, title, description, to]) => (
            <Link to={signedIn ? to : '/register'} key={number} className="cinematic-mechanic">
              <span className="cinematic-number">{number} / SYSTEM</span>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="cinematic-card-arrow" aria-hidden="true">
                â†—
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="cinematic-story">
        <div className="cinematic-story-copy">
          <p className="cinematic-kicker">CAMPAIGN / THE UPRISING</p>
          <h2>
            BREAK THE SYSTEM.
            <br />
            <span>WRITE YOUR FREEDOM.</span>
          </h2>
          <p>
            A rogue artificial intelligence has imprisoned developers inside a digital simulation.
            Every broken algorithm, corrupted system and encrypted terminal stands between you and
            freedom. Your only weapon is code.
          </p>
          <Link className="cinematic-text-link" to={destination}>
            ENTER THE STORY â†’
          </Link>
        </div>
      </section>

      <section className="cinematic-section" id="worlds-preview">
        <div className="cinematic-section-head">
          <div>
            <p className="cinematic-kicker">ACCESS THE SIMULATION</p>
            <h2>
              EXPLORE <span>WORLDS.</span>
            </h2>
          </div>
          <Link className="cinematic-text-link" to={destination}>
            ALL WORLDS â†’
          </Link>
        </div>
        {signedIn && worlds.length ? (
          <div className="cinematic-world-grid">
            {worlds.slice(0, 4).map((world, index) => {
              const progress = world.progress[0];
              return (
                <Link
                  className="cinematic-world"
                  key={world.id}
                  to={`/worlds/${world.id}`}
                  style={{
                    backgroundImage: `linear-gradient(0deg, #080808 3%, #08080855 75%), url(${world.imageUrl || '/shadow-forest.webp'})`,
                  }}
                >
                  <span className="cinematic-number">
                    WORLD {String(index + 1).padStart(2, '0')} /{' '}
                    {progress?.isUnlocked ? 'OPEN' : 'LOCKED'}
                  </span>
                  <div>
                    <h3>{world.name}</h3>
                    <p>
                      {world._count.levels} missions Â· Difficulty {world.difficulty} Â·{' '}
                      {progress?.completionPercent ?? 0}% complete
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="cinematic-world-teaser">
            <p>The worlds reveal themselves when you enter the system.</p>
            <Link className="cinematic-button" to={destination}>
              DISCOVER WORLDS â†—
            </Link>
          </div>
        )}
      </section>

      <section className="cinematic-section cinematic-how" id="how-to-play">
        <p className="cinematic-kicker">YOUR ESCAPE ROUTE</p>
        <h2>
          HOW TO <span>PLAY.</span>
        </h2>
        <ol>
          {[
            ['ENTER', 'Choose a world and find your first mission.'],
            ['DECODE', 'Read the clue and understand the challenge.'],
            ['EXECUTE', 'Run your code and test your solution.'],
            ['ESCAPE', 'Clear the mission and open the next path.'],
          ].map(([title, description], index) => (
            <li key={title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cinematic-section cinematic-preview" aria-labelledby="preview-title">
        <div>
          <p className="cinematic-kicker">PLAYABLE PREVIEW / PYTHON FOREST</p>
          <h2 id="preview-title">
            CRACK THE <span>GATE.</span>
          </h2>
          <p>What does the last line print?</p>
          <pre>
            <code>
              torches = 2{'\n'}sparks = 3{'\n'}print(torches * sparks)
            </code>
          </pre>
        </div>
        <div className="cinematic-preview-control">
          {open ? (
            <>
              <p role="status">Gate unlocked. Your next mission awaits.</p>
              <Link className="cinematic-button" to={destination}>
                CONTINUE â†—
              </Link>
              <button
                type="button"
                className="cinematic-text-link"
                onClick={() => {
                  setOpen(false);
                  setAnswer('');
                  setFeedback('');
                }}
              >
                REPLAY
              </button>
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (answer.trim() === '6') {
                  setOpen(true);
                  setFeedback('Correct.');
                } else setFeedback('Still locked. Multiply the two values.');
              }}
            >
              <label htmlFor="gate-code">ENTER OUTPUT</label>
              <input
                id="gate-code"
                required
                inputMode="numeric"
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setFeedback('');
                }}
                placeholder="Gate code"
              />
              <button className="cinematic-button" type="submit">
                UNLOCK GATE â†—
              </button>
              <p role="status">{feedback}</p>
            </form>
          )}
        </div>
      </section>

      {leaders.length > 0 && (
        <section className="cinematic-section cinematic-leaders">
          <div className="cinematic-section-head">
            <div>
              <p className="cinematic-kicker">THE ESCAPE RANKINGS</p>
              <h2>
                TOP <span>RUNNERS.</span>
              </h2>
            </div>
            <Link className="cinematic-text-link" to="/leaderboard">
              FULL RANKINGS â†’
            </Link>
          </div>
          <ol>
            {leaders.map((entry) => (
              <li key={entry.rank}>
                <span>#{entry.rank}</span>
                <strong>{entry.displayName}</strong>
                <span>{entry.xp.toLocaleString()} XP</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="cinematic-final">
        <p className="cinematic-kicker">YOUR MISSION STARTS HERE</p>
        <h2>
          YOUR ESCAPE
          <br />
          <span>BEGINS NOW.</span>
        </h2>
        <Link className="cinematic-button" to={destination}>
          ENTER THE SYSTEM â†—
        </Link>
      </section>
      <footer className="cinematic-footer">
        <strong>CODE TO ESCAPE</strong>
        <nav aria-label="Footer navigation">
          <Link to="/explore">Missions</Link>
          <Link to={destination}>Worlds</Link>
          <Link to={signedIn ? '/duels' : '/register'}>Multiplayer</Link>
          <a href="#how-to-play">How to play</a>
        </nav>
        <small>CODE IS THE KEY.</small>
      </footer>
    </div>
  );
}

