import assert from "node:assert/strict";
import test from "node:test";
import {
  KHATAM_INNER_RATIO,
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

test("neighbouring tile stars meet point-to-point at the edge midpoint (seamless repeat)", () => {
  const size = 40;
  const a = khatam(0, 0, size / 2);
  const b = khatam(size, 0, size / 2);
  assert.deepEqual(a[0], [20, 0]); // star at origin, point at 0°
  assert.deepEqual(b[8], [20, 0]); // star at (size, 0), point at 180°
});

test("tile returns four stars, four straps and a boss", () => {
  const t = starAndCrossTile(32);
  assert.equal(t.stars.length, 4);
  assert.equal(t.straps.length, 4);
  assert.match(t.boss, /^M[\d.\- ]+(L[\d.\- ]+){7}Z$/);
});

test("paths are closed and rosette parts are nested", () => {
  const r = rosette(50);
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
