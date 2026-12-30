import type { Position } from './room.ts';
import { WALK_SPEED } from './walking.ts';

/** How far behind the camera stays when Rember walks, in pixels, so that he is still in the middle. */
const FARTHEST = 7;
/** How long the camera takes to do most of the way, in seconds. */
const LAG_TIME = 0.22;
/** Someone who went this far in one frame was placed there, and did not walk. */
const JUMP = 24;

/** How far behind someone the camera is, after they moved like this. It has the weight of a hand. */
export function lagAfter(lag: Position, moved: Position, seconds: number): Position {
  if (seconds <= 0) return lag;
  if (Math.hypot(moved.x, moved.y) > JUMP) return { x: 0, y: 0 };

  const part = 1 - Math.exp(-seconds / LAG_TIME);
  const wanted = (move: number) => {
    const speed = move / seconds / WALK_SPEED;
    return Math.max(-1, Math.min(1, speed)) * FARTHEST;
  };
  return {
    x: lag.x + (wanted(moved.x) - lag.x) * part,
    y: lag.y + (wanted(moved.y) - lag.y) * part,
  };
}
