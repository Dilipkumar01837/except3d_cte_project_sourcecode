import { describe, expect, it } from 'vitest';
import { moveIn3D } from './room-3d-movement';

describe('3D room movement', () => {
  it('normalizes diagonal travel', () => {
    const straight = moveIn3D({ x: 0, y: 0 }, 1, 0, 0.05);
    const diagonal = moveIn3D({ x: 0, y: 0 }, 1, 1, 0.05);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(Math.hypot(straight.x, straight.y));
  });
  it('caps catch-up and clamps to playable bounds', () => {
    expect(moveIn3D({ x: 0, y: 0 }, 1, 0, 10)).toEqual({ x: 0.225, y: 0 });
    expect(moveIn3D({ x: 7.49, y: -5.99 }, 1, -1, 0.05)).toEqual({ x: 7.5, y: -6 });
  });
  it('does not move for no input or a negative frame delta', () => {
    expect(moveIn3D({ x: 2, y: 3 }, 0, 0, 0.05)).toEqual({ x: 2, y: 3 });
    expect(moveIn3D({ x: 2, y: 3 }, 1, 1, -1)).toEqual({ x: 2, y: 3 });
  });
});
