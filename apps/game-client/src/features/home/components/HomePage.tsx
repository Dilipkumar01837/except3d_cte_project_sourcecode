import { trustPages } from '@code-to-escape/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { worldApi, type WorldSummary } from '@/features/worlds/lib/world-api';
import { leaderboardApi, type LeaderboardEntry } from '@/features/leaderboard/lib/leaderboard-api';
import { worldArtwork, worldArtPreviews } from '@/shared/components/world-art';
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
  const signedIn = useAuthStore((state) => state.status === 'authed');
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
      <section
        className="cinematic-hero cte-immersive"
        aria-labelledby="cinematic-title"
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse') return;
          const scene = event.currentTarget;
          const bounds = scene.getBoundingClientRect();
          if (!bounds.width || !bounds.height) return;
          const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * -22;
          const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * -15;
          scene.style.setProperty('--scene-x', `${x.toFixed(2)}px`);
          scene.style.setProperty('--scene-y', `${y.toFixed(2)}px`);
        }}
        onPointerLeave={(event) => {
          event.currentTarget.style.removeProperty('--scene-x');
          event.currentTarget.style.removeProperty('--scene-y');
        }}
      >
        <div className="cte-atmosphere" aria-hidden="true" />
        <div className="cinematic-hero-content">
          <p className="cinematic-kicker">THE ESCAPE PROTOCOL</p>
          <h1 id="cinematic-title">
            CODE
            <br />
            <span>TO ESCAPE</span>
          </h1>
          <p className="cinematic-hero-line">
            YOUR CODE IS THE KEY.
          </p>
          <p className="cinematic-copy">
            Solve coding challenges in 3D escape rooms with a 2D fallback. Get AI hints, earn XP,
            climb the leaderboards and race in live duels.
          </p>
          <p className="cinematic-copy">
            Seven languages: Python, JavaScript, TypeScript, Java, C++, Go and Rust. Grading
            availability varies by language.
          </p>
          <div className="cinematic-actions">
            <Link className="cinematic-button" to={destination}>
              ▶ BEGIN YOUR ESCAPE
            </Link>
            <Link className="cinematic-button cinematic-button-outline" to="/explore">
              EXPLORE MISSIONS
            </Link>
          </div>
          <nav className="cte-main-menu" aria-label="Game modes">
            <a href="#playable-demo"><strong>Training ground</strong><span>Try the first puzzle without signing in</span></a>
            <Link to={signedIn ? '/duels' : '/login'}><strong>Multiplayer arena</strong><span>Race another runner</span></Link>
            <Link to={signedIn ? '/profile' : '/register'}><strong>Runner profile</strong><span>Build your player identity</span></Link>
          </nav>
        </div>
        <span className="cinematic-hero-index">THE ESCAPE PROTOCOL</span>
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
                ↗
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
            ENTER THE STORY →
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
            ALL WORLDS →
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
                    backgroundImage: `linear-gradient(0deg, #080808 3%, #08080855 75%), url(${worldArtwork(world.slug, world.imageUrl) || '/broken-simulation.webp'})`,
                  }}
                >
                  <span className="cinematic-number">
                    WORLD {String(index + 1).padStart(2, '0')} /{' '}
                    {progress?.isUnlocked ? 'OPEN' : 'LOCKED'}
                  </span>
                  <div>
                    <h3>{world.name}</h3>
                    <p>
                      {world._count.levels} missions · Difficulty {world.difficulty} ·{' '}
                      {progress?.completionPercent ?? 0}% complete
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="cte-preview-worlds">
            <p className="cte-world-caption">The worlds reveal themselves when you enter the system.</p>
            {worldArtPreviews.map((world) => (
              <Link
                key={world.slug}
                to={destination}
                className="cte-preview-world"
                style={{ backgroundImage: `linear-gradient(0deg,#070b14 2%,#070b1410 70%),url('${world.image}')` }}
              >
                <h3>{world.title}</h3>
                <span>Discover world ↗</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="cinematic-section cinematic-how" id="how-to-play">
        <p className="cinematic-kicker">YOUR ESCAPE ROUTE</p>
        <h2>
          How it <span>works</span>
        </h2>
        <ol>
          {[
            ['Solve a challenge', 'Read the clue, write code and run the tests.'],
            ['Earn XP', 'Submit a correct solution to earn experience.'],
            ['Unlock the next room', 'Follow the newly opened path to your next mission.'],
          ].map(([title, description], index) => (
            <li key={title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <h3>Sample challenges</h3>
        <ul>
          <li>Sum of Two Numbers</li>
          <li>Even or Odd</li>
          <li>Largest of Three Numbers</li>
        </ul>
      </section>

      <section id="playable-demo" className="cinematic-section cinematic-preview" aria-labelledby="preview-title">
        <div>
          <p className="cinematic-kicker">PLAYABLE PREVIEW / PYTHON FOREST</p>
          <h2 id="preview-title">
            CRACK THE <span>GATE.</span>
          </h2>
          <figure>
            <img
              src={open ? '/forest-gate-open.png' : '/forest-gate.png'}
              loading="lazy"
              alt={open ? 'The forest gate is open' : 'A locked gate in Python Forest'}
            />
            <figcaption>Python Forest gate illustration</figcaption>
          </figure>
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
                CONTINUE ↗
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
                UNLOCK GATE ↗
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
              FULL RANKINGS →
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
          ENTER THE SYSTEM ↗
        </Link>
      </section>
      <footer className="cinematic-footer">
        <strong>CODE TO ESCAPE</strong>
        <nav aria-label="Footer navigation">
          <Link to="/explore">Missions</Link>
          <Link to={destination}>Worlds</Link>
          <Link to={signedIn ? '/duels' : '/register'}>Multiplayer</Link>
          {trustPages.map((page) => (
            <Link key={page.path} to={page.path}>
              {page.heading}
            </Link>
          ))}
          <a href="#how-to-play">How to play</a>
        </nav>
        <small>CODE IS THE KEY.</small>
      </footer>
    </div>
  );
}
