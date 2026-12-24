// Scratch design solver v2: final bearing angles whose lines cross in a visible cocked
// hat, with every ruled line kept clear of the title cartouche and the chapter box.
const W = 1280, H = 720;
const o = [
  { x: 0.045 * W, y: 0.4 * H },
  { x: 0.895 * W, y: 0.305 * H },
  { x: 0.43 * W, y: 0.795 * H },
];
const NOM = [95, 256, 31];
const CART = { x0: 45 - 14, y0: 37 - 14, x1: 455 + 14, y1: 265 + 14 };
const CHIP = { x0: 52 - 14, y0: 540 - 14, x1: 482 + 14, y1: 683 + 14 };
const dirOf = (deg) => {
  const r = (deg * Math.PI) / 180;
  return { x: Math.sin(r), y: -Math.cos(r) };
};
const inter = (p1, d1, p2, d2) => {
  const det = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / det;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// does the ruled ray from origin (forward far, back 30px) intrude into the box?
const hitsBox = (p, d, box) => {
  const test = (q) =>
    q.x > box.x0 && q.x < box.x1 && q.y > box.y0 && q.y < box.y1;
  for (let t = -30; t <= 2400; t += 8) {
    if (test({ x: p.x + d.x * t, y: p.y + d.y * t })) return true;
  }
  return false;
};

let best = null;
for (let a1 = 92.5; a1 <= 98.5; a1 += 0.25) {
  for (let a2 = 253.5; a2 <= 258.5; a2 += 0.25) {
    for (let a3 = 28.5; a3 <= 33.5; a3 += 0.25) {
      const d = [dirOf(a1), dirOf(a2), dirOf(a3)];
      if (d.some((dd, i) => hitsBox(o[i], dd, CART) || hitsBox(o[i], dd, CHIP))) continue;
      const A = inter(o[0], d[0], o[1], d[1]);
      const B = inter(o[1], d[1], o[2], d[2]);
      const C = inter(o[2], d[2], o[0], d[0]);
      if (!A || !B || !C) continue;
      const sides = [dist(A, B), dist(B, C), dist(C, A)];
      const maxS = Math.max(...sides), minS = Math.min(...sides);
      const cx = (A.x + B.x + C.x) / 3, cy = (A.y + B.y + C.y) / 3;
      const okSpot =
        A.x > 480 && B.x > 480 && C.x > 480 &&
        A.x < 830 && B.x < 830 && C.x < 830 &&
        A.y > 275 && B.y > 275 && C.y > 275 &&
        A.y < 520 && B.y < 520 && C.y < 520;
      if (!okSpot) continue;
      if (minS < 30 || maxS > 92) continue;
      const score =
        Math.abs(maxS - 80) * 0.8 +
        Math.abs(minS - 52) * 1.7 +
        Math.abs(cx - 700) * 0.15 +
        Math.abs(cy - 340) * 0.25 +
        Math.abs(a1 - NOM[0]) * 1.2 +
        Math.abs(a2 - NOM[1]) * 1.2 +
        Math.abs(a3 - NOM[2]) * 1.2;
      if (!best || score < best.score) {
        best = { score, a1, a2, a3, A, B, C, sides, cx, cy };
      }
    }
  }
}
if (best) {
  console.log('best angles:', best.a1, best.a2, best.a3, 'score', best.score.toFixed(2));
  console.log('A', best.A, '\nB', best.B, '\nC', best.C);
  console.log('sides', best.sides.map((s) => s.toFixed(1)).join(', '));
  console.log('centroid', best.cx.toFixed(1), best.cy.toFixed(1));
  console.log('deltas', best.a1 - NOM[0], best.a2 - NOM[1], best.a3 - NOM[2]);
} else {
  console.log('no solution in range');
}
