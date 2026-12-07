import { useEffect, useState, type SyntheticEvent } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { PlayerPageShell } from '@/shared/components/layout/PlayerPageShell';
import { socialApi, type SocialUser } from '../lib/social-api';
import { FriendChatPanel } from './FriendChatPanel';

export function FriendsPage() {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [friends, setFriends] = useState<SocialUser[]>([]);
  const [requests, setRequests] = useState<Array<{ id: string; sender: SocialUser }>>([]);
  const [results, setResults] = useState<SocialUser[]>([]);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [searching, setSearching] = useState(false);
  const [pendingRequest, setPendingRequest] = useState('');
  const [activeFriend, setActiveFriend] = useState<SocialUser | null>(null);
  const load = async () => {
    try {
      const [nextFriends, nextRequests] = await Promise.all([
        socialApi.friends(),
        socialApi.requests(),
      ]);
      setFriends(nextFriends);
      setRequests(nextRequests);
      setError('');
    } catch {
      setError('Social data is unavailable.');
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const search = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    if (value.length < 2 || searching) return;
    setSearching(true);
    setError('');
    setNotice('');
    setResults([]);
    setSearchedQuery('');
    try {
      if (value.includes('@')) {
        await socialApi.inviteByEmail(value);
        setNotice(
          "If possible, your friend request was sent. If the address isn't registered, an invitation email was sent.",
        );
      } else {
        setResults(await socialApi.search(value));
        setSearchedQuery(value);
      }
    } catch {
      setError(
        value.includes('@')
          ? 'Email invite could not be sent. Check the address and try again later.'
          : 'Player search is unavailable. Please try again.',
      );
    } finally {
      setSearching(false);
    }
  };
  const sendRequest = async (player: SocialUser) => {
    setPendingRequest(player.id);
    setError('');
    setNotice('');
    try {
      await socialApi.sendRequest(player.id);
      setNotice(`Friend request sent to @${player.username}.`);
    } catch {
      setError('Friend request could not be sent. Please try again.');
    } finally {
      setPendingRequest('');
    }
  };
  const respond = async (requestId: string, accept: boolean) => {
    setPendingRequest(requestId);
    setError('');
    try {
      await socialApi.respond(requestId, accept);
      await load();
    } catch {
      setError('Friend request could not be updated. Please try again.');
    } finally {
      setPendingRequest('');
    }
  };
  return (
    <PlayerPageShell title="Friends" maxWidth="4xl">
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-emerald-300">
          {notice}
        </p>
      )}
      <section className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[.05] p-5">
        <h2 className="font-bold text-white">Find players</h2>
        <form
          onSubmit={(event) => {
            void search(event);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchedQuery('');
            }}
            placeholder="Username or email to invite"
            aria-label="Search by username or invite by email"
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={searching}
            className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50"
          >
            {searching ? 'Working…' : 'Search / invite'}
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-400">
          Search usernames, or enter an email to send a private friend request or signup invite.
        </p>
        <div className="mt-3 space-y-2">
          {results.map((player) => (
            <div
              key={player.id}
              className="flex items-center justify-between rounded-lg bg-black/20 p-3"
            >
              <span className="text-sm text-slate-200">@{player.username}</span>
              <button
                type="button"
                disabled={pendingRequest === player.id}
                onClick={() => {
                  void sendRequest(player);
                }}
                className="text-xs font-bold text-cyan-200"
              >
                {pendingRequest === player.id ? 'Sending…' : 'Add friend'}
              </button>
            </div>
          ))}
          {!searching &&
            results.length === 0 &&
            searchedQuery === query.trim() &&
            !searchedQuery.includes('@') && (
              <p className="text-sm text-slate-500">No players found. Try another username.</p>
            )}
        </div>
      </section>
      <section>
        <h2 className="mb-3 font-bold text-white">Requests</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">No pending requests.</p>
        ) : (
          <div className="space-y-2">
            {requests.map((request) => (
              <div
                key={request.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[.035] p-4"
              >
                <span className="text-sm text-slate-200">@{request.sender.username}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pendingRequest === request.id}
                    onClick={() => {
                      void respond(request.id, true);
                    }}
                    className="text-xs font-bold text-emerald-300"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={pendingRequest === request.id}
                    onClick={() => {
                      void respond(request.id, false);
                    }}
                    className="text-xs text-rose-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="mb-3 font-bold text-white">Friends · {friends.length}</h2>
        <div className="space-y-2">
          {friends.map((friend) => (
            <div
              key={friend.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[.035] p-4"
            >
              <div>
                <p className="text-sm font-bold text-white">@{friend.username}</p>
                <p className="text-xs text-slate-400">
                  Level {friend.profile?.level ?? 1} · {friend.profile?.xp ?? 0} XP
                </p>
              </div>
              <span
                className={friend.online ? 'text-xs text-emerald-300' : 'text-xs text-slate-500'}
              >
                {friend.online ? 'Online' : 'Offline'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveFriend(friend);
                }}
                className="ml-4 text-xs font-bold text-cyan-200"
              >
                Message
              </button>
            </div>
          ))}
          {friends.length === 0 && (
            <p className="text-sm text-slate-500">
              No friends yet. Search for a username or invite someone by email.
            </p>
          )}
        </div>
      </section>
      {activeFriend && currentUserId && (
        <FriendChatPanel
          key={activeFriend.id}
          friend={activeFriend}
          currentUserId={currentUserId}
          onClose={() => {
            setActiveFriend(null);
          }}
        />
      )}
    </PlayerPageShell>
  );
}
