import assert from "node:assert/strict";
import test from "node:test";
import {
  KHATAM_INNER_RATIO,
  MIN_TILE,
  khatam,
  polygonPoints,
  rosette,
  starAndCrossTile,
  starPoints,
  toPath,
} from "../../lib/ornament/geometry.ts";
import { toHijri } from "../../lib/hijri.ts";

const dist = ([x, y]: readonly [number, number]) => Math.hypot(x, y);

test("khatam inner ratio is where the two squares' edges cross", () => {
  assert.ok(Math.abs(KHATAM_INNER_RATIO - 0.76537) < 1e-4);
});

test("an 8-point star alternates outer and inner radii, 16 vertices", () => {
  const pts = khatam(0, 0, 10);
  assert.equal(pts.length, 16);
  pts.forEach((p, i) => {
    const expected = i % 2 === 0 ? 10 : 10 * KHATAM_INNER_RATIO;
    assert.ok(Math.abs(dist(p) - expected) < 0.01, `vertex ${i}`);
  });
});

test("the star is eight-fold symmetric", () => {
  const pts = khatam(0, 0, 10);
  const rot = (a: number, [x, y]: readonly [number, number]) =>
    [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  for (let i = 0; i < 16; i++) {
    const [x, y] = rot(Math.PI / 4, pts[i]);
    const [tx, ty] = pts[(i + 2) % 16];
    assert.ok(Math.abs(x - tx) < 0.01 && Math.abs(y - ty) < 0.01, `vertex ${i}`);
  }
});

/** Parse "Mx yLx y…Z" back into points. */
const parsePath = (d: string) =>
  [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

test("tile repeats seamlessly: corner stars are translates and meet at every edge midpoint", () => {
  const size = 40;
  const t = starAndCrossTile(size);
  const [tl, tr, bl, br] = t.stars.map(parsePath);
  // Each corner star is the top-left star shifted by the tile size, so tile N's
  // right-edge star and tile N+1's left-edge star are the same outline.
  const shift = (pts: (readonly [number, number])[], dx: number, dy: number) =>
    pts.map(([x, y]) => [Math.round((x + dx) * 1000) / 1000, Math.round((y + dy) * 1000) / 1000]);
  assert.deepEqual(tr, shift(tl, size, 0));
  assert.deepEqual(bl, shift(tl, 0, size));
  assert.deepEqual(br, shift(tl, size, size));
  // Neighbouring stars touch point-to-point at the four edge midpoints.
  const has = (pts: (readonly [number, number])[], p: [number, number]) =>
    pts.some(([x, y]) => x === p[0] && y === p[1]);
  for (const [a, b, mid] of [
    [tl, tr, [20, 0]],
    [bl, br, [20, 40]],
    [tl, bl, [0, 20]],
    [tr, br, [40, 20]],
  ] as const) {
    assert.ok(has(a, mid as [number, number]) && has(b, mid as [number, number]), `meet at ${mid}`);
  }
});

test("tile returns four stars, four straps and a boss", () => {
  const t = starAndCrossTile(32);
  assert.equal(t.stars.length, 4);
  assert.equal(t.straps.length, 4);
  assert.match(t.boss, /^M[\d.\- ]+(L[\d.\- ]+){7}Z$/);
});

test("straps and rosette parts are scaled copies inside their star (nested)", () => {
  const t = starAndCrossTile(40, 0.78);
  t.stars.forEach((star, i) => {
    const outer = parsePath(star);
    const inner = parsePath(t.straps[i]);
    const [cx, cy] = [[0, 0], [40, 0], [0, 40], [40, 40]][i];
    assert.equal(inner.length, outer.length);
    inner.forEach(([x, y], k) => {
      const [ox, oy] = outer[k];
      // same ray from the centre, 0.78 of the distance → strictly inside
      assert.ok(Math.abs(x - cx - 0.78 * (ox - cx)) < 0.01 && Math.abs(y - cy - 0.78 * (oy - cy)) < 0.01, `star ${i} vertex ${k}`);
    });
  });
  const r = rosette(50);
  const rd = (d: string) => Math.max(...parsePath(d).map(dist));
  assert.ok(rd(r.core) < rd(r.strap) && rd(r.strap) < rd(r.star));
  for (const d of [r.star, r.strap, r.core]) assert.ok(d.startsWith("M") && d.endsWith("Z"));
  assert.equal(toPath([]), "");
  assert.equal(polygonPoints(0, 0, 1, 8).length, 8);
});

test("invalid geometry is rejected, not drawn", () => {
  assert.throws(() => starPoints(0, 0, 5, 6), RangeError);
  assert.throws(() => starPoints(0, 0, 5, 2, 2), RangeError);
  assert.throws(() => starAndCrossTile(0), RangeError);
  assert.throws(() => starAndCrossTile(10, 1), RangeError);
  assert.throws(() => rosette(-1), RangeError);
  // non-finite input never reaches a path as Infinity / NaN
  assert.throws(() => starPoints(0, 0, Infinity, 2), RangeError);
  assert.throws(() => starPoints(NaN, 0, 5, 2), RangeError);
  assert.throws(() => khatam(0, Infinity, 10), RangeError);
  assert.throws(() => polygonPoints(0, 0, 0, 8), RangeError);
  assert.throws(() => polygonPoints(0, 0, NaN, 8), RangeError);
  assert.throws(() => starAndCrossTile(Infinity), RangeError);
  // tiles small enough to collapse under 3-dp rounding are refused
  assert.throws(() => starAndCrossTile(MIN_TILE - 0.01), RangeError);
  assert.doesNotThrow(() => starAndCrossTile(MIN_TILE));
});

test("Hijri date is calculated with Umm al-Qura and states it", () => {
  // 1 Ramadan 1447 AH = 18 Feb 2026 in the Umm al-Qura calendar.
  const h = toHijri(new Date("2026-02-18T12:00:00Z"));
  assert.equal(h.method, "islamic-umalqura");
  assert.match(h.en, /^1 Ramadan 1447 AH$/);
  assert.match(h.ar, /رمضان/);
  assert.match(h.ar, /١٤٤٧/);
  assert.equal(h.iso, "2026-02-18");
  assert.throws(() => toHijri(new Date("nope")), RangeError);
});

test("Hijri date and its <time> value describe the same civil day in the chosen zone", () => {
  // 17 Feb 2026 22:00 UTC is already 18 Feb (1 Ramadan) in Riyadh, UTC+3.
  const instant = new Date("2026-02-17T22:00:00Z");
  const utc = toHijri(instant, "UTC");
  const riyadh = toHijri(instant, "Asia/Riyadh");
  assert.equal(utc.iso, "2026-02-17");
  assert.equal(riyadh.iso, "2026-02-18");
  assert.match(riyadh.en, /^1 Ramadan 1447 AH$/);
  assert.notEqual(utc.en, riyadh.en);
  // 18 Feb 2026 05:00 UTC is still 17 Feb in Denver, UTC−7.
  const denver = toHijri(new Date("2026-02-18T05:00:00Z"), "America/Denver");
  assert.equal(denver.iso, "2026-02-17");
  assert.equal(denver.en, utc.en);
  assert.throws(() => toHijri(instant, "Not/AZone"), RangeError);
});

test("mashrabiya tile: spindles reach every edge midpoint, so tiles join", async () => {
  const { mashrabiyaTile } = await import("../../lib/ornament/geometry.ts");
  const t = mashrabiyaTile(40);
  assert.deepEqual(t.spindles.map((s) => s.split(/[HV]/)[1]), ["0", "40", "0", "40"]);
  assert.equal(t.corners.length, 4);
  assert.throws(() => mashrabiyaTile(1), RangeError);
});
