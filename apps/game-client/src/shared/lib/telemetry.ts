import type { TelemetryEventName } from '@code-to-escape/shared';
import {
  getTelemetryConsent,
  sendTelemetryEvents,
  type TelemetryConsent,
  type TelemetryEventInput,
} from '@/shared/lib/telemetry-api';

const FLUSH_INTERVAL_MS = 10_000;
const MAX_BUFFER = 25;

let enabled = false;
let buffer: TelemetryEventInput[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let initializedForUser: string | null = null;
let sessionId = '';
let generation = 0;
let pending: Promise<void> | undefined;

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

export function isTelemetryEnabled(): boolean {
  return enabled;
}

/**
 * Buffers an engagement event. No-op unless the player has opted in, so nothing
 * is ever held in memory before consent.
 */
export function trackEvent(name: TelemetryEventName, payload?: Record<string, unknown>): void {
  if (!enabled) return;
  buffer.push(payload ? { name, payload } : { name });
  if (buffer.length >= MAX_BUFFER) void flushTelemetry();
}

export async function flushTelemetry(): Promise<void> {
  if (!enabled || buffer.length === 0) return;
  const batch = buffer;
  buffer = [];
  try {
    await sendTelemetryEvents(sessionId, batch);
  } catch {
    // Best-effort: drop the batch rather than growing an unbounded retry queue.
  }
}

/** Applies a consent decision fetched from the server (initial load or toggle). */
export function applyTelemetryConsent(consent: TelemetryConsent): void {
  generation++;
  pending = undefined;
  if (!consent.optIn) {
    stopCollection();
    return;
  }
  if (enabled) return;
  enabled = true;
  sessionId = createSessionId();
  trackEvent('session_start');
  timer = setInterval(() => void flushTelemetry(), FLUSH_INTERVAL_MS);
}

/** Concurrent route changes wait for the same consent decision. */
export async function initTelemetry(userId: string): Promise<void> {
  if (initializedForUser === userId) return pending;
  resetTelemetry();
  initializedForUser = userId;
  const request = generation;
  pending = getTelemetryConsent()
    .then((consent) => {
      if (request === generation) applyTelemetryConsent(consent);
    })
    .catch(() => {
      if (request === generation) resetTelemetry();
    });
  return pending;
}

function stopCollection(): void {
  if (timer) clearInterval(timer);
  timer = null;
  enabled = false;
  buffer = [];
  sessionId = '';
}

export function resetTelemetry(): void {
  generation++;
  pending = undefined;
  stopCollection();
  initializedForUser = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void flushTelemetry();
  });
}
