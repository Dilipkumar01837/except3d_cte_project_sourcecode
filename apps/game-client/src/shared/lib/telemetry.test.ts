import { afterEach, expect, it, vi } from 'vitest';
import { getTelemetryConsent, sendTelemetryEvents } from './telemetry-api';
import {
  applyTelemetryConsent,
  flushTelemetry,
  initTelemetry,
  resetTelemetry,
  trackEvent,
} from './telemetry';

vi.mock('./telemetry-api', () => ({ getTelemetryConsent: vi.fn(), sendTelemetryEvents: vi.fn() }));
const yes = { optIn: true, consentAt: null, consentVersion: null };
afterEach(() => {
  resetTelemetry();
  vi.clearAllMocks();
});

it('isolates users, including while the next consent request is pending', async () => {
  vi.mocked(getTelemetryConsent).mockResolvedValue(yes);
  await initTelemetry('a');
  trackEvent('feature_visit', { path: '/private' });
  await Promise.all([initTelemetry('b'), initTelemetry('b')]);
  await flushTelemetry();
  expect(getTelemetryConsent).toHaveBeenCalledTimes(2);
  expect(sendTelemetryEvents).toHaveBeenCalledWith(expect.any(String), [{ name: 'session_start' }]);
});

it('discards pending events on withdrawal and ignores stale opt-ins', async () => {
  vi.mocked(getTelemetryConsent).mockResolvedValue(yes);
  const pending = initTelemetry('a');
  applyTelemetryConsent({ ...yes, optIn: false });
  await pending;
  await flushTelemetry();
  expect(sendTelemetryEvents).not.toHaveBeenCalled();
  applyTelemetryConsent(yes);
  trackEvent('feature_visit');
  applyTelemetryConsent({ ...yes, optIn: false });
  applyTelemetryConsent(yes);
  await flushTelemetry();
  expect(sendTelemetryEvents).toHaveBeenCalledWith(expect.any(String), [{ name: 'session_start' }]);
});
