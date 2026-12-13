import { getAccessToken } from '@/shared/lib/session';
import { useEffect, useState, type SyntheticEvent } from 'react';
import { io } from 'socket.io-client';
import { socialApi, type SocialMessage, type SocialUser } from '../lib/social-api';

interface FriendChatPanelProps {
  friend: SocialUser;
  currentUserId: string;
  onClose: () => void;
}

function mergeMessages(current: SocialMessage[], incoming: SocialMessage[]): SocialMessage[] {
  const messages = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) messages.set(message.id, message);
  return [...messages.values()].sort(
    (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
  );
}

export function FriendChatPanel({ friend, currentUserId, onClose }: FriendChatPanelProps) {
  const [messages, setMessages] = useState<SocialMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    const socket = io('/', {
      auth: (authenticate) => {
        authenticate({ token: getAccessToken() });
      },
    });

    void socialApi
      .messages(friend.id)
      .then((history) => {
        if (active) setMessages((current) => mergeMessages(current, history));
        return socialApi.markMessagesRead(friend.id);
      })
      .catch(() => {
        if (active) setError('Could not load this conversation.');
      });

    socket.on('social:chat-message', (message: SocialMessage) => {
      const belongsToConversation =
        (message.senderId === currentUserId && message.recipientId === friend.id) ||
        (message.senderId === friend.id && message.recipientId === currentUserId);
      if (belongsToConversation) {
        setMessages((current) => mergeMessages(current, [message]));
        if (message.senderId === friend.id) void socialApi.markMessagesRead(friend.id);
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [currentUserId, friend.id]);

  const send = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      const message = await socialApi.sendMessage(friend.id, body);
      setMessages((current) => mergeMessages(current, [message]));
      setDraft('');
    } catch {
      setError('Message could not be sent. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label={`Conversation with ${friend.username}`}
      className="rounded-2xl border border-cyan-300/20 bg-slate-950/70 p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold text-white">Chat with @{friend.username}</h2>
        <button type="button" onClick={onClose} className="text-sm text-slate-400 hover:text-white">
          Close
        </button>
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-rose-300">
          {error}
        </p>
      )}
      <div
        aria-live="polite"
        className="mb-4 max-h-72 min-h-20 space-y-2 overflow-y-auto rounded-lg bg-black/20 p-3"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-slate-500">Start the conversation.</p>
        ) : (
          messages.map((message) => (
            <p
              key={message.id}
              className={
                message.senderId === currentUserId
                  ? 'ml-auto w-fit max-w-[85%] rounded-lg bg-cyan-300/15 px-3 py-2 text-sm text-cyan-50'
                  : 'w-fit max-w-[85%] rounded-lg bg-white/10 px-3 py-2 text-sm text-slate-100'
              }
            >
              {message.body}
            </p>
          ))
        )}
      </div>
      <form
        onSubmit={(event) => {
          void send(event);
        }}
        className="flex gap-2"
      >
        <label className="sr-only" htmlFor="friend-message">
          Message @{friend.username}
        </label>
        <input
          id="friend-message"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          maxLength={2000}
          placeholder="Write a message"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}
