// Log flume: the foam streaks of the current are drawn before the logs, so no streak shows on a log.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/log-flume-timber-run/main.js';
let s = fs.readFileSync(F, 'utf8');
function swap(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`found ${n} times: ${a.slice(0, 70)}`);
  s = s.replace(a, () => b);
}
const block = `  // Foam streaks advancing with the current
  ctx.setLineDash([16 * u, 22 * u]);
  ctx.lineDashOffset = -((tt * 0.14 * u) % (38 * u));
  ctx.strokeStyle = 'rgba(214,240,244,0.7)';
  ctx.lineWidth = 4.5 * u;
  ctx.stroke(channelPath);
  ctx.setLineDash([9 * u, 30 * u]);
  ctx.lineDashOffset = -((tt * 0.2 * u) % (39 * u));
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3 * u;
  ctx.stroke(channelPath);
  ctx.setLineDash([]);

`;
swap(block, '');
const anchor = `  // Riding logs, centred on the water line and clipped to the trough so no log
  // bridges a wall or the angle of a bend.
`;
swap(anchor, block.replace('// Foam streaks advancing with the current\n', '// Foam streaks advancing with the current, drawn first so they pass under every log\n') + anchor);
fs.writeFileSync(F, s);
console.log('flume tuned: the foam streaks moved before the riders');
