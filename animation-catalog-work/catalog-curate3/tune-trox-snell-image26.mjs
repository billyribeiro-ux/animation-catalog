// image-26, two small cures before the first reader.
// Troxler: the glance's restoration was a faint patch that had half faded by the third still (the
// readout even rose from 65% to 72% dissolved). Wider, stronger, longer-lived trail.
// Snell: the kicker line crossed the bright sky in the breach still with no ground; a shadow
// under the small caps only.
import fs from 'node:fs';
const edit = (file, pairs) => {
  let s = fs.readFileSync(file, 'utf8');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: expected once, found ${n}: ${a.slice(0, 60)}`);
    s = s.replace(a, b);
  }
  fs.writeFileSync(file, s);
};
const P = '/Users/billyribeiro/clones/animation-catalog/patterns/image';
edit(`${P}/troxler-fixation-dissolve/main.js`, [
  ['const TRAIL_RADIUS = 76;', 'const TRAIL_RADIUS = 116;'],
  ['const TRAIL_TTL = 1.4;', 'const TRAIL_TTL = 2.6;'],
  ['* 1.15;', '* 1.5;'],
]);
edit(`${P}/snell-window-tir-breach/index.html`, [
  ['        color: #7fa8a4;\n      }\n      .kicker b {', '        color: #7fa8a4;\n        text-shadow: 0 1px 10px rgba(2, 13, 17, 0.85), 0 0 2px rgba(2, 13, 17, 0.7); /* the breach still is bright behind this line */\n      }\n      .kicker b {'],
]);
console.log('image-26 tuned');
