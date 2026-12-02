import { expect, it, vi } from 'vitest';
import { redis } from '../shared/lib/redis.js';
import { prisma } from '../shared/lib/prisma.js';
import { loadSceneState } from '../modules/scenes/scene.service.js';

it('loads a new room from PostgreSQL while its cache is unavailable', async () => {
  const read = vi.spyOn(redis, 'get').mockRejectedValue(new Error('offline'));
  const write = vi.spyOn(redis, 'setex').mockRejectedValue(new Error('offline'));
  const data = vi.spyOn(prisma.playerSceneState, 'findUnique').mockResolvedValue(null);
  try {
    const state = await loadSceneState('player', 'room');
    expect(data).toHaveBeenCalledOnce();
    expect(state.playerPosition).toEqual({ x: 0, y: 1.6, z: 4 });
  } finally {
    read.mockRestore();
    write.mockRestore();
    data.mockRestore();
  }
});
