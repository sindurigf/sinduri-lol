/*
 * The burrow under the meadow: a tunnel with lanterns, and a room with a
 * picture under each of the rabbit's rests.
 */
import { ease, times, wrap } from './math';
import {
  at,
  clip,
  closed,
  curve,
  ink,
  roundBox,
  shape,
  stormTones,
  type Ctx,
  type Path,
  type WorldColors,
} from './paint';
import { VIEWS, type View, type ViewTones } from './views';

/** One layout's burrow, in drawing units. */
export interface Dig {
  /** Ground over a room. */
  readonly roof: number;
  /** A room's scale. */
  readonly room: number;
  /** How high the tunnel is, and how far it climbs between two rooms. */
  readonly tunnel: number;
  readonly climb: number;
  /** How far a root reaches into the tunnel's roof. */
  readonly grip: number;
  /** Lanterns between two rooms, the way from one to the next, and their scale. */
  readonly lamps: number;
  readonly lampGap: number;
  readonly lamp: number;
}

interface Ground {
  readonly dig: Dig;
  readonly colors: WorldColors;
  readonly stops: readonly number[];
  readonly long: number;
  readonly width: number;
  readonly sunX: number;
  readonly radius: number;
  /** A place on the turning world: x, y, turn. */
  readonly spot: (
    x: number,
    scroll: number,
    deep: number,
  ) => readonly [number, number, number];
}

interface Burrow {
  /** How deep a root can go at `x`. */
  freeDepth(x: number): number;
  draw(g: Ctx, t: number, scroll: number): void;
}

const ROOM = { half: 150, high: 84 } as const;
const WALL = 10;
/** The part of a room's canvas around 0 0. */
const FRAME = { half: 164, high: 98, low: 28 } as const;
/** Canvas pixels of a room over the pixels it is shown at: it is drawn turned. */
const SHARPNESS = 1.25;
/** The way the tunnel takes to climb from a room's floor. */
const BEND = 170;
const TUNNEL_STEP = 14;
const TUNNEL_SPARE = 60;
const LAMP_OFF_STAGE = 40;
/** Ground between a root and the roof of a room. */
const ROOT_AIR = 6;
const ROOT_SPREAD = 14;

/** A low dome whose floor follows the world's curve. `reach` is the world's radius in the room's own units. */
const shell = (reach: number): Path => {
  const { half: h, high } = ROOM;
  const drop = h ** 2 / (2 * reach);
  const r = 13;
  return closed(
    [r - h, drop + 1],
    [-h, drop, -h, drop - r],
    [-h, -high * 0.66, -h * 0.82, -high, -h * 0.4, -high],
    [h * 0.4, -high],
    [h * 0.82, -high, h, -high * 0.66, h, drop - r],
    [h, drop, h - r, drop + 1],
    [0, 1 - drop, r - h, drop + 1],
  );
};

const drawLamp = (g: Ctx, { night, bud }: WorldColors): void => {
  ink(g, night, 2, curve([0, -1], [0, 5]));
  shape(g, night, closed([-6.5, 9], [0, 0, 6.5, 9]));
  shape(g, bud, roundBox(-5, 8, 10, 10.5, 3), 2, night);
};

export const createBurrow = ({
  dig,
  colors,
  stops,
  long,
  width,
  sunX,
  radius,
  spot,
}: Ground): Burrow => {
  const { roof, room, tunnel, climb, grip, lamps, lampGap, lamp } = dig;
  const { night, root } = colors;
  const half = ROOM.half * room;
  const high = ROOM.high * room;
  const floor = roof + high;
  const walls = shell((radius - floor) / room);
  const tones: ViewTones = { ...stormTones(colors), far: root };

  const fromRoom = (x: number): number =>
    Math.min(
      ...stops.map((stop) =>
        Math.abs(wrap(x - stop + long / 2, long) - long / 2),
      ),
    );
  const lump = (x: number): number => Math.sin(x * 0.041 + 1) * 1.8 * room;
  const floorAt = (x: number): number =>
    floor - ease((fromRoom(x) - half) / BEND) * climb;
  const tunnelRoof = (x: number): number => floorAt(x) - tunnel + lump(x);

  const lampPlaces = stops.flatMap((stop, i) => {
    const next = stops[i + 1] ?? (stops[0] ?? 0) + long;
    return times(lamps, (j) =>
      wrap((stop + next) / 2 + (j - (lamps - 1) / 2) * lampGap, long),
    );
  });

  const drawTunnel = (g: Ctx, scroll: number): void => {
    const from = scroll - sunX - TUNNEL_SPARE;
    const steps = Math.ceil((width + TUNNEL_SPARE * 2) / TUNNEL_STEP) + 1;
    const along = (deep: (x: number) => number) =>
      times(steps, (i) => {
        const x = wrap(from + i * TUNNEL_STEP, long);
        return spot(x, scroll, deep(x));
      });
    shape(g, root, (p) => {
      const top = along(tunnelRoof);
      const bottom = along((x) => floorAt(x) + lump(x) * 0.3).reverse();
      for (const [i, [x, y]] of [...top, ...bottom].entries())
        p[i ? 'lineTo' : 'moveTo'](x, y);
      p.closePath();
    });
  };

  const drawLamps = (g: Ctx, t: number, scroll: number): void => {
    for (const [i, place] of lampPlaces.entries()) {
      const [x, y, turn] = spot(place, scroll, tunnelRoof(place));
      if (x > -LAMP_OFF_STAGE && x < width + LAMP_OFF_STAGE)
        at(g, x, y, turn + Math.sin(t * 1.1 + i) * 0.07, lamp, () =>
          drawLamp(g, colors),
        );
    }
  };

  const drawStill = (g: Ctx, view: View): void => {
    ink(g, root, WALL * 2, walls);
    clip(g, walls, () => {
      shape(g, night, walls);
      view.still(g, tones);
    });
  };

  const painted = new Map<View, HTMLCanvasElement>();
  /** The still part of a room, painted once; null where the browser has no canvas left. */
  const paintedRoom = (g: Ctx, view: View): HTMLCanvasElement | null => {
    const found = painted.get(view);
    if (found) return found;
    const { a, b } = g.getTransform();
    const scale = Math.hypot(a, b) * SHARPNESS;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(FRAME.half * 2 * scale);
    canvas.height = Math.ceil((FRAME.high + FRAME.low) * scale);
    const paper = canvas.getContext('2d');
    if (!paper) return null;
    paper.scale(scale, scale);
    paper.translate(FRAME.half, FRAME.high);
    drawStill(paper, view);
    painted.set(view, canvas);
    return canvas;
  };

  const drawRoom = (g: Ctx, view: View, t: number): void => {
    const { half: side, high: top, low } = FRAME;
    const picture = paintedRoom(g, view);
    if (picture) g.drawImage(picture, -side, -top, side * 2, top + low);
    else drawStill(g, view);
    clip(g, walls, () => view.moving(g, tones, t));
  };

  return {
    freeDepth: (x) => {
      const away = fromRoom(x);
      const share = away / half;
      const top =
        share >= 1
          ? tunnelRoof(x)
          : roof + (1 - Math.sqrt(1 - share ** 3)) * high * 0.8;
      return top + (away < half + ROOT_SPREAD ? -ROOT_AIR : grip);
    },
    draw: (g, t, scroll) => {
      drawTunnel(g, scroll);
      drawLamps(g, t, scroll);
      for (const [i, stop] of stops.entries()) {
        const view = VIEWS[i % VIEWS.length];
        const [x, y, turn] = spot(stop, scroll, floor);
        const side = FRAME.half * room;
        if (view && x > -side && x < width + side)
          at(g, x, y, turn, room, () => drawRoom(g, view, t));
      }
    },
  };
};
