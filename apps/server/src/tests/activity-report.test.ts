import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({
  count: vi.fn().mockResolvedValue(0),
  findMany: vi.fn().mockResolvedValue([]),
}));
vi.mock('../shared/lib/prisma.js', () => ({ prisma: { telemetryEvent: mocks, user: mocks } }));
import { activityReport } from '../modules/admin/activity.controller.js';
describe('admin activity reports', () => {
  it('rejects invalid dates before querying', async () => {
    mocks.count.mockClear();
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await activityReport(
      { query: { from: 'bad' } } as unknown as Request,
      res as unknown as Response,
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mocks.count).not.toHaveBeenCalled();
  });
  it('exports accounts without needing activity events', async () => {
    const res = { setHeader: vi.fn(), type: vi.fn().mockReturnThis(), send: vi.fn() };
    await activityReport(
      { query: { kind: 'accounts' } } as unknown as Request,
      res as unknown as Response,
    );
    expect(res.send.mock.calls[0]?.[0]).toContain('college');
    expect(res.setHeader).toHaveBeenCalledWith('X-Total-Count', '0');
  });
  it('restricts per-user report queries', async () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await activityReport(
      { query: { userId: 'player-1' } } as unknown as Request,
      res as unknown as Response,
    );
    expect(mocks.findMany.mock.calls.at(-1)?.[0]).toMatchObject({
      where: { userId: 'player-1' },
      take: 100,
    });
  });
});
