let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function bez(ctrl, t) {
  const [p0, p1, p2, p3] = ctrl;
  const u = 1 - t;
  return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0],
          u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]];
}
const LANES_CTRL = [
  [[0.02, 0.6], [0.3, 0.46], [0.58, 0.64], [0.98, 0.52]],
  [[0.04, 0.22], [0.34, 0.3], [0.6, 0.14], [0.96, 0.24]],
  [[0.52, 0.99], [0.48, 0.82], [0.56, 0.68], [0.62, 0.56]],
];
const lanes = [];
lanes.push(LANES_CTRL.map((ctrl) => Array.from({ length: 12 }, (_, k) => bez(ctrl, k / 11))));
{
  const m = 0.09, a = m * 0.45;
  lanes.push([
    Array.from({ length: 12 }, (_, k) => {
      const per = (k / 11) * 4;
      if (per < 1) return [a + per * (1 - 2 * a), a];
      if (per < 2) return [1 - a, a + (per - 1) * (1 - 2 * a)];
      if (per < 3) return [1 - a - (per - 2) * (1 - 2 * a), 1 - a];
      return [a, 1 - a - (per - 3) * (1 - 2 * a)];
    }),
    Array.from({ length: 12 }, (_, k) => {
      const t = (k / 11) * Math.PI * 2;
      return [0.5 + Math.cos(t) * 0.24, 0.5 + Math.sin(t) * 0.26];
    }),
    Array.from({ length: 12 }, (_, k) => [0.5 + Math.sin((k / 11) * Math.PI) * 0.03, 0.76 + (k / 11) * 0.2]),
  ]);
}
{
  lanes.push([
    Array.from({ length: 12 }, (_, k) => [0.485 + Math.sin((k / 11) * Math.PI) * 0.008, k / 11]),
    Array.from({ length: 12 }, (_, k) => [k / 11, 0.5 + Math.sin((k / 11) * Math.PI) * 0.008]),
    Array.from({ length: 12 }, (_, k) => {
      const t = (k / 11) * Math.PI * 2;
      return [0.5 + Math.cos(t) * 0.475, 0.5 + Math.sin(t) * 0.465];
    }),
  ]);
}
const PX = 486, PY = 86, PW = 704, PH = 562;
const px = ([u, v]) => [Math.round(PX + u * PW), Math.round(PY + v * PH)];
for (const set of [1, 2]) {
  console.log('--- lane set', set, '---');
  lanes[set].forEach((line, i) => {
    console.log('lane', i, line.map(px).map((p) => `(${p[0]},${p[1]})`).join(' '));
  });
}
