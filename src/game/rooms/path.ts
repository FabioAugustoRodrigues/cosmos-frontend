import { type Area, isInside, type Position, type Solid } from './room.ts';
import { touchesSolid } from './walking.ts';

/** Distance between the points tried, in pixels. Small enough for every gap people fit in. */
const GRID = 4;
/** Distance between the checks along a straight line. Smaller than the feet. */
const CHECK = 3;

export interface Path {
  /** The corners of the way, without the start. */
  points: Position[];
  /** False when something closes the way. The path then ends as close as possible. */
  reached: boolean;
}

interface Node extends Position {
  /** Place on the grid, counted from the start. */
  column: number;
  row: number;
  walked: number;
  /** The shortest the whole way can be through here. */
  total: number;
  from: Node | undefined;
}

/** Finds the way around the walls and the furniture, for people who walk alone in a scene (RF50). */
export function findPath(
  start: Position,
  goal: Position,
  solids: readonly Solid[],
  room: Area,
): Path {
  const free = (a: Position, b: Position) => isFree(a, b, solids);
  const distance = (a: Position) => Math.hypot(goal.x - a.x, goal.y - a.y);
  const first: Node = {
    x: start.x,
    y: start.y,
    column: 0,
    row: 0,
    walked: 0,
    total: distance(start),
    from: undefined,
  };
  const best = new Map([['0,0', 0]]);
  /** The nodes to try, with the most promising one at the end. */
  const open = [first];
  let closest = first;

  for (let node = open.pop(); node !== undefined; node = open.pop()) {
    // A shorter way to the same place was found after this one.
    if (node.walked > (best.get(`${node.column},${node.row}`) ?? 0)) continue;
    if (distance(node) < distance(closest)) closest = node;

    if (distance(node) <= GRID && free(node, goal)) {
      return { points: straighten([...wayTo(node), goal], free), reached: true };
    }

    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const [column, row] = [node.column + i, node.row + j];
        const key = `${column},${row}`;
        const next = { x: node.x + i * GRID, y: node.y + j * GRID };
        const walked = node.walked + Math.hypot(i, j) * GRID;

        if (walked >= (best.get(key) ?? Infinity) || !isInside(next, room)) continue;
        if (!free(node, next)) continue;

        best.set(key, walked);
        const total = walked + distance(next);
        insert(open, { ...next, column, row, walked, total, from: node });
      }
    }
  }

  return { points: straighten(wayTo(closest), free), reached: false };
}

/** Keeps the list in order, from the longest way to the shortest. */
function insert(open: Node[], node: Node): void {
  let [low, high] = [0, open.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((open[middle]?.total ?? 0) > node.total) low = middle + 1;
    else high = middle;
  }
  open.splice(low, 0, node);
}

/** Walks a distance along the path. Returns the new position, the way left and the direction. */
export function followPath(from: Position, points: readonly Position[], distance: number) {
  let position = from;
  let left = distance;
  let direction: Position = { x: 0, y: 0 };
  const way = [...points];

  for (let next = way[0]; next !== undefined && left > 0; next = way[0]) {
    const [dx, dy] = [next.x - position.x, next.y - position.y];
    const length = Math.hypot(dx, dy);
    if (length > 0) direction = { x: dx / length, y: dy / length };

    if (length > left) {
      position = { x: position.x + direction.x * left, y: position.y + direction.y * left };
      break;
    }
    position = next;
    left -= length;
    way.shift();
  }

  return { position, points: way, direction };
}

function isFree(a: Position, b: Position, solids: readonly Solid[]): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / CHECK));

  for (let i = 1; i <= steps; i++) {
    const part = i / steps;
    const point = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
    if (touchesSolid(point, solids)) return false;
  }
  return true;
}

function wayTo(end: Node): Position[] {
  const points: Position[] = [];
  for (let node: Node | undefined = end; node !== undefined; node = node.from) {
    points.unshift({ x: node.x, y: node.y });
  }
  return points;
}

/** Skips every point that a straight line can skip, so that people do not walk in zigzag. */
function straighten(
  points: readonly Position[],
  free: (a: Position, b: Position) => boolean,
): Position[] {
  const corners: Position[] = [];
  let at = 0;

  while (at < points.length - 1) {
    let next = points.length - 1;
    const here = points[at] as Position;
    while (next > at + 1 && !free(here, points[next] as Position)) next--;
    corners.push(points[next] as Position);
    at = next;
  }
  return corners;
}
