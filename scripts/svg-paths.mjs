/* Path helpers for the rabbit scripts. Traces hold absolute M, L, C and Z. */

/** A Potrace path in relative commands on whole trace units, a twentieth of a pixel at the roundel's largest: a third of the bytes. */
export const relative = (d) => {
  let [x, y, x0, y0] = [0, 0, 0, 0];
  let out = '';
  const num = (n) =>
    n < 0 || out.endsWith(' ') || /[a-z]$/.test(out) ? `${n}` : ` ${n}`;
  for (const [, op, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    if (!'MLCZ'.includes(op))
      throw new Error(
        `svg-paths: the trace has a ${op} command; relative() writes only M, L, C and Z.`,
      );
    const n = (args.match(/-?\d+(\.\d+)?/g) ?? []).map((v) =>
      Math.round(Number(v)),
    );
    if (op === 'Z') {
      out += 'z';
      [x, y] = [x0, y0];
      continue;
    }
    out += op.toLowerCase();
    const step = op === 'C' ? 6 : 2;
    for (let i = 0; i < n.length; i += step) {
      const pts = n.slice(i, i + step);
      for (let j = 0; j < pts.length; j += 2) {
        out += num(pts[j] - x);
        out += num(pts[j + 1] - y);
      }
      [x, y] = pts.slice(-2);
      /* Pairs after a moveto's first are linetos: only the first opens the subpath. */
      if (op === 'M' && i === 0) [x0, y0] = [x, y];
    }
  }
  return out;
};

/** The SVG with every path written by `relative`. */
export const shipped = (source) =>
  source.replace(/ d="([^"]+)"/g, (_, d) => ` d="${relative(d)}"`);

/* Units of the thinned grid per unit of the drawing. */
export const FINE = 4;
const CURVE_STEPS = 6;
const THIN = 1.2;
/* Rings under this many units each way are under half a pixel in a tab. */
const SPECK = 6;

const flatten = (d, { a, b, c, e, f, g }) => {
  const at = (x, y) => [(a * x + c * y + e) * FINE, (b * x + g * y + f) * FINE];
  const rings = [];
  let ring = null;
  for (const [, op, args] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const n = args.match(/-?\d+(\.\d+)?/g).map(Number);
    if (op === 'M') rings.push((ring = [at(n[0], n[1])]));
    else if (op === 'L') ring.push(at(n[0], n[1]));
    else {
      for (let k = 0; k < n.length; k += 6) {
        const [p0x, p0y] = ring.at(-1);
        const [p1, p2, p3] = [
          at(n[k], n[k + 1]),
          at(n[k + 2], n[k + 3]),
          at(n[k + 4], n[k + 5]),
        ];
        for (let s = 1; s <= CURVE_STEPS; s += 1) {
          const t = s / CURVE_STEPS;
          const u = 1 - t;
          ring.push([
            u ** 3 * p0x +
              3 * u * u * t * p1[0] +
              3 * u * t * t * p2[0] +
              t ** 3 * p3[0],
            u ** 3 * p0y +
              3 * u * u * t * p1[1] +
              3 * u * t * t * p2[1] +
              t ** 3 * p3[1],
          ]);
        }
      }
    }
  }
  return rings;
};

/* Ramer-Douglas-Peucker: drops points within THIN of the line between kept ones. */
const thin = (points) => {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points.at(-1);
  const length = Math.hypot(bx - ax, by - ay) || 1;
  let far = 0;
  let at = 0;
  points.forEach(([x, y], i) => {
    const distance =
      Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
    if (distance > far) [far, at] = [distance, i];
  });
  if (far <= THIN) return [points[0], points.at(-1)];
  return [
    ...thin(points.slice(0, at + 1)).slice(0, -1),
    ...thin(points.slice(at)),
  ];
};

/* A closed ring starts and ends on one point, so it is split at the point farthest from it. */
const thinRing = (ring) => {
  const [x0, y0] = ring[0];
  let at = 0;
  ring.forEach(([x, y], i) => {
    if (
      Math.hypot(x - x0, y - y0) >
      Math.hypot(ring[at][0] - x0, ring[at][1] - y0)
    )
      at = i;
  });
  return [...thin(ring.slice(0, at + 1)).slice(0, -1), ...thin(ring.slice(at))];
};

/* Whole numbers with a space only where a minus sign does not part them. */
const packed = (numbers) =>
  numbers
    .map(Math.round)
    .map((n, i) => (i > 0 && n >= 0 ? ` ${n}` : `${n}`))
    .join('');

/* Catmull-Rom through the kept points, so the thinned outline stays round instead of faceted. Its handles mirror each other, which is what `s` leaves out. */
const smooth = (ring) => {
  const n = ring.length;
  const p = (i) => ring[(i + n) % n];
  const handle = (i, axis) => (p(i + 1)[axis] - p(i - 1)[axis]) / 6;
  const curves = ring.map(([x, y], i) => {
    const [nx, ny] = p(i + 1);
    const end = [
      nx - handle(i + 1, 0) - x,
      ny - handle(i + 1, 1) - y,
      nx - x,
      ny - y,
    ];
    return i === 0
      ? `c${packed([handle(0, 0), handle(0, 1), ...end])}`
      : `s${packed(end)}`;
  });
  return `M${packed(ring[0])}${curves.join('')}z`;
};

const reach = (ring) =>
  Math.max(
    ...[0, 1].map((axis) => {
      const along = ring.map((point) => point[axis]);
      return Math.max(...along) - Math.min(...along);
    }),
  );

/** Relative curves, flattened, thinned and rounded to whole units of a grid FINE times the drawing's. */
export const compact = (d, m) =>
  flatten(d, m)
    .map((ring) =>
      thinRing(ring).map(([x, y]) => [Math.round(x), Math.round(y)]),
    )
    .filter((ring) => ring.length > 2 && reach(ring) > SPECK)
    .map(smooth)
    .join('');
