import { describe, expect, it } from 'vitest';
import { worldArtwork, worldArtPreviews } from './world-art';

describe('world environment artwork', () => {
  it('provides a unique local image for every featured world', () => {
    expect(new Set(worldArtPreviews.map((world) => world.image)).size).toBe(worldArtPreviews.length);
    for (const world of worldArtPreviews) {
      expect(worldArtwork(world.slug, '/legacy.webp')).toBe(world.image);
    }
  });

  it('preserves artwork for worlds without a local featured environment', () => {
    expect(worldArtwork('custom-world', '/custom.webp')).toBe('/custom.webp');
    expect(worldArtwork('custom-world', null)).toBeUndefined();
  });
});
