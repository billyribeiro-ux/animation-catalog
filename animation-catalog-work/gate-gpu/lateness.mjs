// Lateness of the first capture after the interaction, per mode.
// Patterns with click, hover or time interactions; scroll patterns sample at settle, not at offsets.
// capturedMs[1] is the first capture after the interaction (capturedMs[0] is the pre-interaction frame
// for click/hover; for time it is the load frame at firstMs).
// Planned offset per the brief: pattern.stepMs ?? 650. For time patterns the gate actually plans
// capturedMs[1] at firstMs + step, so the bare-step figure is also broken out separately there.
import fs from 'node:fs';
import path from 'node:path';
const BASE = '/Users/billyribeiro/clones/animation-catalog-work/gate-gpu';
const measurements = JSON.parse(fs.readFileSync(path.join(BASE, 'measurements.json'), 'utf8'));
const plannedOf = {};
for (const entry of measurements.patterns) {
  const any = entry.software[0] ?? entry.gpu[0];
  if (!any) continue;
  if (!['click', 'hover', 'time'].includes(any.interaction)) continue;
  // pattern.json stepMs/firstMs, read fresh from the catalog (read-only)
  const [cat, name] = entry.id.split('.');
  const pattern = JSON.parse(fs.readFileSync(path.join('/Users/billyribeiro/clones/animation-catalog/patterns', cat, name, 'pattern.json'), 'utf8'));
  plannedOf[entry.id] = { interaction: any.interaction, step: pattern.stepMs ?? pattern.settleMs ?? 650, firstMs: pattern.firstMs ?? 250 };
}
const late = { software: [], gpu: [] };
for (const entry of measurements.patterns) {
  const plan = plannedOf[entry.id];
  if (!plan) continue;
  for (const mode of ['software', 'gpu']) {
    for (const run of entry[mode]) {
      if (!run) continue;
      const times = (run.capturedMs ?? []).filter(Number.isFinite);
      // click/hover: capturedMs[0] is null (pre-interaction frame), so the first finite value
      // is the first capture after the interaction. time: capturedMs[0] is the load frame at
      // firstMs, so the first capture at a step offset is the second finite value.
      const first = plan.interaction === 'time' ? times[1] : times[0];
      if (first == null) continue;
      late[mode].push({ id: entry.id, round: run.round, first, stepLateness: first - plan.step, planLateness: first - (plan.interaction === 'time' ? plan.firstMs + plan.step : plan.step) });
    }
  }
}
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
for (const mode of ['software', 'gpu']) {
  const rows = late[mode];
  console.log(`\nmode=${mode} n=${rows.length}`);
  console.log(`  step-basis  median=${median(rows.map((r) => r.stepLateness))}  worst=${Math.max(...rows.map((r) => r.stepLateness))}`);
  console.log(`  gate-plan basis median=${median(rows.map((r) => r.planLateness))}  worst=${Math.max(...rows.map((r) => r.planLateness))}`);
  const worst = [...rows].sort((a, b) => b.stepLateness - a.stepLateness).slice(0, 6);
  for (const r of worst) console.log(`  worst: ${r.id.padEnd(44)} ${r.round} first=${r.first}ms late(step)=${r.stepLateness}ms late(plan)=${r.planLateness}ms`);
}
fs.writeFileSync(path.join(BASE, 'lateness.json'), JSON.stringify(late, null, 2) + '\n');
