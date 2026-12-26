import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, type OverviewStats } from '@/shared/lib/admin-api';

import { CommandHologram } from '@/shared/components/ui/CommandHologram';

function StatCard({
  label,
  value,
  sub,
  accent,
  progress,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  progress?: number | undefined;
}) {
  return (
    <div className="command-stat min-w-0 rounded-xl border border-slate-700/50 bg-slate-900 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1.5 text-2xl tabular-nums font-bold ${accent ?? 'text-white'}`}>{value}</p>
      {progress !== undefined && (
        <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-700">
          <div
            className="h-full rounded-full bg-current text-cyan-400"
            style={{ width: String(progress) + '%' }}
          />
        </div>
      )}
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="min-w-0 rounded-xl border border-slate-700/50 bg-slate-900 p-4 animate-pulse">
      <div className="h-3 w-20 rounded bg-slate-700" />
      <div className="mt-3 h-7 w-16 rounded bg-slate-700" />
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  ACCEPTED: 'text-emerald-400',
  WRONG_ANSWER: 'text-rose-400',
  COMPILATION_ERROR: 'text-amber-400',
  RUNTIME_ERROR: 'text-orange-400',
  TIME_LIMIT_EXCEEDED: 'text-orange-300',
  QUEUED: 'text-slate-400',
  RUNNING: 'text-cyan-400',
};

export function OverviewPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [error, setError] = useState('');

  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void adminApi
      .getOverview()
      .then((data) => {
        if (!active) return;
        setStats(data);
        setUpdated(new Date().toLocaleTimeString());
      })
      .catch(() => {
        if (active) setError('Could not refresh statistics. Try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  return (
    <div className="command-overview min-w-0 p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Overview</h1>
          <p className="mt-1 text-sm text-slate-400" aria-live="polite">
            {updated && 'Updated at ' + updated}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link to="/analytics" className="text-cyan-400">
            Activity reports
          </Link>
          <Link to="/system" className="text-cyan-400">
            Service health
          </Link>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setRevision((v) => v + 1);
            }}
            className="rounded-lg border border-slate-600 px-4 py-2 text-white hover:bg-slate-800"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>
      <section className="command-hero" aria-label="Game operations">
        <div className="command-hero-copy">
          <p className="command-kicker">GAME OPERATIONS</p>
          <h2>Mission control</h2>
          <p>Manage the escape universe, from world design to player progression.</p>
          <div className="command-hero-actions">
            <Link to="/challenges/new" className="command-primary">Create challenge</Link>
            <Link to="/worlds" className="command-secondary">Manage worlds</Link>
          </div>
        </div>
        <CommandHologram />
      </section>
      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/30 p-4 text-rose-300">
          {error}
        </p>
      )}
      {(stats || loading) && (
        <>
          {/* Stat grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {!stats ? (
              Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
            ) : (
              <>
                <StatCard label="Total Users" value={stats.totalUsers} />
                <StatCard
                  label="Enabled accounts"
                  value={stats.activeUsers}
                  accent="text-emerald-400"
                />
                <StatCard
                  label="Challenges"
                  value={stats.totalChallenges}
                  sub={`${String(stats.publishedChallenges)} published`}
                />
                <StatCard
                  label="Submissions"
                  value={stats.totalSubmissions}
                  sub={`${String(stats.acceptedSubmissions)} accepted`}
                />
                <StatCard
                  label="Success Rate"
                  progress={stats.totalSubmissions ? stats.successRate : undefined}
                  value={stats.totalSubmissions ? String(stats.successRate) + '%' : 'No data'}
                  accent={stats.successRate >= 50 ? 'text-emerald-400' : 'text-amber-400'}
                />
                <StatCard
                  label="Worlds"
                  value={stats.totalWorlds}
                  sub={`${String(stats.publishedWorlds)} published`}
                />
                <StatCard label="Levels" value={stats.totalLevels} />
                <StatCard label="Achievements" value={stats.totalAchievements} />
              </>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Recent Registrations */}
            <div className="min-w-0 rounded-xl border border-slate-700/50 bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">Recent Registrations</h2>
                <Link to="/users" className="text-xs text-cyan-400 hover:text-cyan-300">
                  View all →
                </Link>
              </div>
              {!stats ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-8 rounded bg-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : stats.recentUsers.length === 0 ? (
                <p className="text-sm text-slate-400">No users yet.</p>
              ) : (
                <div className="space-y-2 [overflow-wrap:anywhere]">
                  {stats.recentUsers.map((u) => (
                    <Link
                      key={u.id}
                      to={`/users/${u.id}`}
                      className="flex flex-wrap gap-2 items-center justify-between rounded-lg px-3 py-2 hover:bg-slate-800 transition"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-200">{u.username}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-xs font-semibold ${u.isActive ? 'text-emerald-400' : 'text-rose-400'}`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                        <p className="text-xs text-slate-400">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Submissions */}
            <div className="min-w-0 rounded-xl border border-slate-700/50 bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">Recent Submissions</h2>
                <Link to="/challenges" className="text-xs text-cyan-400 hover:text-cyan-300">
                  Challenges →
                </Link>
              </div>
              {!stats ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-8 rounded bg-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : stats.recentSubmissions.length === 0 ? (
                <p className="text-sm text-slate-400">No submissions yet.</p>
              ) : (
                <div className="space-y-2 [overflow-wrap:anywhere]">
                  {stats.recentSubmissions.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap gap-2 items-center justify-between rounded-lg px-3 py-2 bg-slate-800/50"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-200">{s.challenge.title}</p>
                        <p className="text-xs text-slate-400">by {s.user.username}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${STATUS_COLORS[s.status] ?? 'text-slate-400'}`}
                      >
                        {s.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
