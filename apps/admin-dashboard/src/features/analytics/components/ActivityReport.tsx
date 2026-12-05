import { useEffect, useState } from 'react';
import { apiClient } from '@/shared/lib/api-client';

interface Activity {
  id: string;
  createdAt: string;
  name: string;
  sessionId: string | null;
  payload: Record<string, unknown> | null;
  user: {
    id: string;
    username: string;
    email: string;
    profile: {
      collegeName: string | null;
      stream: string | null;
      mobileNumber: string | null;
    } | null;
  };
}
export function ActivityReport({ userId }: { userId?: string }) {
  const [events, setEvents] = useState<Activity[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    void apiClient
      .get<{ data: { events: Activity[]; total: number } }>('/admin/activity', {
        params: { userId, page, from: from + 'T00:00:00Z', to: to + 'T23:59:59.999Z' },
      })
      .then((r) => {
        if (active) {
          setEvents(r.data.data.events);
          setTotal(r.data.data.total);
        }
      })
      .catch(() => {
        if (active) setError('Activity could not be loaded.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [userId, page, from, to]);
  const download = async (accounts = false) => {
    setBusy(true);
    setError('');
    try {
      const snapshotTo = new Date(
        Math.min(Date.now(), new Date(to + 'T23:59:59.999Z').getTime()),
      ).toISOString();
      let csv = '';
      let exportPage = 1;
      let count = Infinity;
      while ((exportPage - 1) * 1000 < count) {
        const r = await apiClient.get<string>('/admin/activity', {
          params: {
            userId,
            page: exportPage,
            from: from + 'T00:00:00Z',
            to: snapshotTo,
            format: 'csv',
            kind: accounts ? 'accounts' : undefined,
          },
          responseType: 'text',
        });
        count = Number(r.headers['x-total-count']);
        csv += exportPage === 1 ? r.data : '\r\n' + r.data.slice(r.data.indexOf('\r\n') + 2);
        exportPage++;
      }
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = accounts ? 'player-accounts.csv' : 'player-activity.csv';
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch {
      setError('Export failed. Please retry.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 rounded-xl border border-slate-700 p-4">
      <button
        disabled={busy}
        onClick={() => {
          void download(true);
        }}
        className="rounded border border-slate-500 px-3 py-2"
      >
        Download account details CSV
      </button>
      <h2 className="text-lg font-bold">Player activity</h2>
      <p className="text-sm text-slate-400">
        Recorded activity from players who enabled analytics. Feature time measures focused, visible
        page time and is approximate. Dates use UTC.
      </p>
      <div className="flex flex-wrap gap-3">
        <label>
          From{' '}
          <input
            type="date"
            className="input"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          To{' '}
          <input
            type="date"
            className="input"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <button
          disabled={busy}
          onClick={() => {
            void download();
          }}
          className="rounded bg-cyan-300 px-4 text-slate-950"
        >
          Download CSV
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p role="status">Loading activity...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th>Player</th>
                <th>Time (UTC)</th>
                <th>Feature / event</th>
                <th>Seconds</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>{e.user.username}</td>
                  <td>{new Date(e.createdAt).toISOString()}</td>
                  <td>
                    {typeof e.payload?.['path'] === 'string' ? e.payload['path'] : e.name} �{' '}
                    {e.name}
                  </td>
                  <td>
                    {e.name === 'feature_time'
                      ? typeof e.payload?.['seconds'] === 'number'
                        ? String(e.payload['seconds'])
                        : ''
                      : '�'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {events.length === 0 && <p>No recorded activity in this date range.</p>}
        </div>
      )}
      <div className="flex gap-3">
        <button
          disabled={busy || page === 1}
          onClick={() => {
            setPage((p) => p - 1);
          }}
        >
          Previous
        </button>
        <span>
          {total} events � Page {page}
        </span>
        <button
          disabled={busy || page * 100 >= total}
          onClick={() => {
            setPage((p) => p + 1);
          }}
        >
          Next
        </button>
      </div>
    </section>
  );
}
