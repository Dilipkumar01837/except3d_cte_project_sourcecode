import { clamp, type Vec2 } from './room-geometry';

export const ROOM_3D_BOUNDS = { minX: -7.5, maxX: 7.5, minZ: -6, maxZ: 5.2 };

/** Frame-rate independent, normalized movement; a stalled frame cannot teleport a player. */
export function moveIn3D(position: Vec2, dx: number, dz: number, elapsedSeconds: number): Vec2 {
  const length = Math.hypot(dx, dz);
  const step = 4.5 * Math.max(0, Math.min(elapsedSeconds, 0.05));
  const x = length ? dx * step / length : 0;
  const z = length ? dz * step / length : 0;
  return {
    x: clamp(position.x + x, ROOM_3D_BOUNDS.minX, ROOM_3D_BOUNDS.maxX),
    y: clamp(position.y + z, ROOM_3D_BOUNDS.minZ, ROOM_3D_BOUNDS.maxZ),
  };
}
