/**
 * Original geometry for QP ornament (QP-0201A visual exploration).
 *
 * Everything here is computed from first principles — no third-party pattern
 * artwork is traced or copied. The motif is the classic eight-fold
 * "khatam" star (two overlapping squares) laid on a square lattice, which
 * produces the traditional star-and-cross field. The tradition is public
 * heritage; this implementation and its proportions are original to QP.
 *
 * Pure functions only, so they can be unit-tested without a DOM.
 */

export type Point = readonly [number, number];

const TAU = Math.PI * 2;

/** Round to 3 dp so SVG output is stable and diff-friendly. */
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Smallest tile / rosette radius we draw. Below this, 3-dp rounding starts to
 * collapse vertices together, so the call is rejected instead of rendering a
 * degenerate path.
 */
export const MIN_TILE = 4;
export const MIN_RADIUS = 1;

function assertFinite(values: Record<string, number>) {
  for (const [name, v] of Object.entries(values)) {
    if (!Number.isFinite(v)) throw new RangeError(`${name} must be a finite number`);
  }
}

/**
 * Inner-vertex radius of an 8-point star built from two overlapping squares
 * of circumradius R: the concave vertices sit where the edges of the two
 * squares cross, at R·cos(45°)/cos(22.5°) ≈ 0.7654·R.
 */
export const KHATAM_INNER_RATIO = Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8);

/**
 * Vertices of an n-point star, alternating outer and inner, starting with an
 * outer point on the positive x-axis (rotated by `rotation` radians).
 * For the khatam use n = 8 and inner = R · KHATAM_INNER_RATIO.
 */
export function starPoints(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  n = 8,
  rotation = 0,
): Point[] {
  if (!Number.isInteger(n) || n < 3) throw new RangeError("n must be an integer ≥ 3");
  assertFinite({ cx, cy, outer, inner, rotation });
  if (!(outer > 0) || !(inner > 0) || inner >= outer) {
    throw new RangeError("require 0 < inner < outer");
  }
  const pts: Point[] = [];
  for (let i = 0; i < n * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const a = rotation + (i * TAU) / (n * 2);
    pts.push([r3(cx + radius * Math.cos(a)), r3(cy + radius * Math.sin(a))]);
  }
  return pts;
}

/** Regular polygon vertices (used for octagon centres). */
export function polygonPoints(cx: number, cy: number, radius: number, n: number, rotation = 0): Point[] {
  if (!Number.isInteger(n) || n < 3) throw new RangeError("n must be an integer ≥ 3");
  assertFinite({ cx, cy, radius, rotation });
  if (!(radius > 0)) throw new RangeError("radius must be > 0");
  return Array.from({ length: n }, (_, i) => {
    const a = rotation + (i * TAU) / n;
    return [r3(cx + radius * Math.cos(a)), r3(cy + radius * Math.sin(a))] as Point;
  });
}

/** Closed SVG path data from a point list. */
export function toPath(points: readonly Point[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M${first[0]} ${first[1]}` + rest.map(([x, y]) => `L${x} ${y}`).join("") + "Z";
}

/** A khatam star of circumradius R centred on (cx, cy). */
export function khatam(cx: number, cy: number, R: number): Point[] {
  return starPoints(cx, cy, R, R * KHATAM_INNER_RATIO, 8, 0);
}

/**
 * One repeat tile (size × size) of the star-and-cross field.
 *
 * Stars sit on the four tile corners with R = size/2, so neighbouring stars
 * meet point-to-point at each edge midpoint and the space between four
 * stars closes into a cross. A second, inset star (the "strap") gives the
 * double-line interlace reading at small sizes. Returned as path strings:
 * `stars` (outer outlines) and `straps` (inset outlines), drawn as strokes.
 */
export function starAndCrossTile(size: number, strapInset = 0.78) {
  assertFinite({ size, strapInset });
  if (!(size >= MIN_TILE)) throw new RangeError(`size must be ≥ ${MIN_TILE}`);
  if (!(strapInset > 0 && strapInset < 1)) throw new RangeError("strapInset must be in (0, 1)");
  const R = size / 2;
  const corners: Point[] = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ];
  return {
    size,
    stars: corners.map(([x, y]) => toPath(khatam(x, y, R))),
    straps: corners.map(([x, y]) => toPath(khatam(x, y, R * strapInset))),
    /** The cross's centre carries a small octagon "boss" for rhythm. */
    boss: toPath(polygonPoints(size / 2, size / 2, size * 0.09, 8, Math.PI / 8)),
  };
}

/**
 * A free-standing rosette: khatam star, inset strap, and octagonal centre.
 * Centred on (0, 0) in a viewBox of [-R, -R, 2R, 2R].
 */
export function rosette(R: number) {
  assertFinite({ R });
  if (!(R >= MIN_RADIUS)) throw new RangeError(`R must be ≥ ${MIN_RADIUS}`);
  return {
    star: toPath(khatam(0, 0, R)),
    strap: toPath(khatam(0, 0, R * 0.74)),
    core: toPath(polygonPoints(0, 0, R * 0.3, 8, Math.PI / 8)),
  };
}

/**
 * One tile of a restrained mashrabiya-inspired lattice: a turned octagonal
 * bead at the centre of the tile, joined to its neighbours by four plain
 * spindles, with a small square bead at each corner where the spindles meet.
 * Read as a border band, it suggests the turned-wood screen without copying
 * any particular screen. Returned as stroke paths in a size×size tile.
 */
export function mashrabiyaTile(size: number) {
  assertFinite({ size });
  if (!(size >= MIN_TILE)) throw new RangeError(`size must be ≥ ${MIN_TILE}`);
  const c = size / 2;
  const bead = size * 0.18;
  const corner = size * 0.08;
  const spindles = [
    `M${c - bead} ${c}H0`,
    `M${c + bead} ${c}H${size}`,
    `M${c} ${c - bead}V0`,
    `M${c} ${c + bead}V${size}`,
  ];
  const corners: Point[] = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ];
  return {
    size,
    bead: toPath(polygonPoints(c, c, bead, 8, Math.PI / 8)),
    inner: toPath(polygonPoints(c, c, bead * 0.5, 4, Math.PI / 4)),
    spindles,
    corners: corners.map(([x, y]) => toPath(polygonPoints(x, y, corner, 4, Math.PI / 4))),
  };
}
