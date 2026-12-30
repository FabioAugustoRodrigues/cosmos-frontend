import { type Area, isInside, type PlaceMap, type Position, type Room } from './room';

export interface Size {
  width: number;
  height: number;
}

/** The map to show, and where Rember is on it, in the pixels of its room. */
export interface PlaceShown {
  room: string;
  map: PlaceMap;
  at: Position;
  /** Rember is in a room inside this place, such as his house. */
  isInside: boolean;
}

/** The map of the room where Rember is, or of the place around it (RF144). */
export function placeAround(
  rooms: Readonly<Record<string, Room>>,
  room: string,
  feet: Position,
): PlaceShown | undefined {
  const own = rooms[room]?.placeMap;
  if (own !== undefined) return { room, map: own, at: feet, isInside: false };

  for (const [id, { placeMap }] of Object.entries(rooms)) {
    const inside = placeMap?.insides.find((place) => place.room === room);
    if (placeMap === undefined || inside === undefined) continue;
    return { room: id, map: placeMap, at: { x: inside.x, y: inside.y }, isInside: true };
  }
  return undefined;
}

/** The parts under these feet that Rember still has to draw. */
export function areasAt(feet: Position, { areas }: PlaceMap): string[] {
  return areas
    .filter((area) => area.isHome !== true && isInside(feet, area))
    .map(({ name }) => name);
}

/** The part that is on the paper from the start, because he knows it by heart (RN155). */
export function homeOf({ areas }: PlaceMap): string[] {
  return areas.filter(({ isHome }) => isHome === true).map(({ name }) => name);
}

/** From the room to the drawing, on whole pixels, and never outside the paper. */
export function onPaper({ x, y }: Position, { frame }: PlaceMap, size: Size): Position {
  const place = (value: number, start: number, length: number, pixels: number) =>
    Math.max(0, Math.min(pixels - 1, Math.round(((value - start) / length) * pixels)));
  return {
    x: place(x, frame.x, frame.width, size.width),
    y: place(y, frame.y, frame.height, size.height),
  };
}

/** Where the pencil stops: the edge of a part is made of dots, in the order of this table. */
const DOTS = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
/** How wide this edge is, to each side, in pixels of the drawing. */
const EDGE = [-6, -3, 0, 3, 6];

/**
 * Whether each pixel of the drawing is already on the paper. The known things are the names of the
 * areas and the IDs of the scenes of the views (RN155, RN156).
 */
export function drawnParts(
  map: PlaceMap,
  size: Size,
  known: ReadonlySet<string>,
): (x: number, y: number) => boolean {
  const { frame, areas, views } = map;
  const knownAreas = areas.filter(({ name }) => known.has(name));
  const [left, top] = [Math.min(...areas.map(({ x }) => x)), Math.min(...areas.map(({ y }) => y))];
  const right = Math.max(...areas.map(({ x, width }) => x + width)) - 1;
  const bottom = Math.max(...areas.map(({ y, height }) => y + height)) - 1;
  const isKnown = (place: Position) => knownAreas.some((area) => contains(area, place));
  const across = frame.width / size.width;

  return (x, y) => {
    const place = {
      x: frame.x + (x + 0.5) * across,
      y: frame.y + ((y + 0.5) / size.height) * frame.height,
    };
    // Beyond the room, the drawing belongs to the closest part.
    const inRoom = {
      x: Math.max(left, Math.min(right, place.x)),
      y: Math.max(top, Math.min(bottom, place.y)),
    };
    const view = views.find((far) => contains(far, inRoom));
    if (view !== undefined) return known.has(view.scene);

    const near = EDGE.filter((step) =>
      isKnown({ x: Math.max(left, Math.min(right, inRoom.x + step * across)), y: inRoom.y }),
    );
    const dot = DOTS[y % 4]?.[x % 4] ?? 0;
    return near.length / EDGE.length > (dot + 0.5) / 16;
  };
}

/** Two parts side by side never share a place. */
function contains(area: Area, { x, y }: Position): boolean {
  return x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;
}
