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
