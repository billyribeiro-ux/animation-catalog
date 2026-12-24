// Aggregate the round folders into measurements.json and print the comparison table.
// usage: node aggregate.mjs
import fs from 'node:fs';
import path from 'node:path';

const BASE = '/Users/billyribeiro/clones/animation-catalog-work/gate-gpu';
const ROUNDS = [
  ['software', 1, 'sw-r1'],
  ['software', 2, 'sw-r2'],
  ['gpu', 1, 'gpu-r1'],
  ['gpu', 2, 'gpu-r2'],
];
const ORDER = [
  'transition.xray-conveyor-ghost-reveal', 'transition.chase-quoin-lockup-lift', 'transition.die-cut-window-lift',
  'transition.aerial-silks-cocoon-spiral', 'gl.double-rainbow-rain-shaft', 'gl.supernova-shock-remnant',
  'gl.stout-nitro-cascade-settle', 'canvas.terminal', 'scroll.camera-spline', 'text.line-mask-reveal',
  'gl.biome-grass-field-instanced-wind', 'canvas.polygraph-ink-trace', 'transition.page-film-burn-flash',
  'canvas.cloth', 'scroll.physics-confetti-enter-burst', 'text.svg-neon-tube-flicker',
  'ui.mockup-device-float', 'image.overhead-projector-keystone-glow',
];

const runs = [];
for (const [mode, repeat, round] of ROUNDS) {
  const roundDir = path.join(BASE, round);
  if (!fs.existsSync(roundDir)) { console.error(`missing round dir ${round}`); continue; }
  for (const lane of fs.readdirSync(roundDir).filter((n) => /^lane\d+$/.test(n))) {
    const reportsDir = path.join(roundDir, lane, 'reports');
    if (!fs.existsSync(reportsDir)) continue;
    for (const file of fs.readdirSync(reportsDir)) {
      if (!file.endsWith('.json')) continue;
      const report = JSON.parse(fs.readFileSync(path.join(reportsDir, file), 'utf8'));
      runs.push({ round, mode, repeat, lane, ...report });
    }
  }
}

// Per pattern+mode: the two repeats side by side.
const byPattern = new Map();
for (const run of runs) {
  if (!byPattern.has(run.id)) byPattern.set(run.id, {});
  const slot = byPattern.get(run.id);
  slot[`${run.mode}${run.repeat}`] = run;
}
const measurements = { generatedAt: new Date().toISOString(), runs, patterns: [] };
for (const id of ORDER) {
  const slot = byPattern.get(id) ?? {};
  measurements.patterns.push({
    id,
    software: [slot.software1 ?? null, slot.software2 ?? null],
    gpu: [slot.gpu1 ?? null, slot.gpu2 ?? null],
  });
}
fs.writeFileSync(path.join(BASE, 'measurements.json'), JSON.stringify(measurements, null, 2) + '\n');

// Console table: one line per pattern and mode, repeats side by side.
const short = (run) => run
  ? `ok=${run.ok ? 'Y' : 'N'} wall=${(run.wallMs / 1000).toFixed(1)}s cap=[${run.captureMs.join(',')}] at=[${(run.capturedMs ?? []).map((v) => (v == null ? '-' : v)).join(',')}] chg=${(Math.max(0, ...run.changed) * 100).toFixed(1)}% paint=${run.painted.map((v) => v.toFixed(2)).join('/')}`
  : 'MISSING';
for (const entry of measurements.patterns) {
  console.log(`\n## ${entry.id}`);
  console.log(`  sw1 ${short(entry.software[0])}`);
  console.log(`  sw2 ${short(entry.software[1])}`);
  console.log(`  gpu1 ${short(entry.gpu[0])}`);
  console.log(`  gpu2 ${short(entry.gpu[1])}`);
}
const missing = measurements.patterns.flatMap((p) => ['software', 'gpu'].flatMap((m) => [1, 2].map((r) => (p[m][r - 1] ? null : `${m}${r}:${p.id}`)))).filter(Boolean);
console.log(`\nmissing slots: ${missing.length ? missing.join(', ') : 'none'}`);
const failures = runs.filter((r) => !r.ok);
console.log(`failed runs: ${failures.length}`);
for (const f of failures) console.log(`  ${f.round} ${f.id}: ${f.problems.join(' | ').slice(0, 300)}`);
