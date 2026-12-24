// Waits until every listed id has a passing gate report newer than its newest source file, or
// until the timeout; prints the capture times of each when done. Run it in the background.
//   node /tmp/catalog-curate/wait.mjs <minutes> <id...>
import fs from 'node:fs';
import path from 'node:path';
import { sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const [minutes, ...ids] = process.argv.slice(2);
const deadline = Date.now() + Number(minutes) * 60_000;
const stateOf = (id) => {
  const dir = path.join(ROOT, 'patterns', id.replace('.', '/'));
  let report = null;
  try {
    report = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${id}.json`), 'utf8'));
  } catch {}
  if (!fs.existsSync(dir)) return { fresh: false, ok: false, at: '--', captured: '[]', problem: 'not written yet' };
  const edited = Math.max(...fs.readdirSync(dir).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(dir, name)).mtimeMs));
  const fresh = report?.verifiedAt ? new Date(report.verifiedAt).getTime() >= edited : false;
  return { fresh, ok: report?.ok === true, at: report?.verifiedAt?.slice(11, 19) ?? '--', captured: JSON.stringify(report?.capturedMs ?? []), problem: (report?.problems ?? []).join('; ').slice(0, 140) };
};
for (;;) {
  const states = ids.map((id) => ({ id, ...stateOf(id) }));
  const waiting = states.filter((row) => !(row.fresh && row.ok));
  if (!waiting.length) {
    for (const row of states) console.log(`${row.id.padEnd(42)} ok ${row.at} captured ${row.captured}`);
    break;
  }
  if (Date.now() > deadline) {
    for (const row of states) console.log(`${row.id.padEnd(42)} ${row.ok ? `ok ${row.at}` : 'not passing'} captured ${row.captured} ${row.fresh ? '' : '(frames older than the files)'} ${row.problem}`);
    break;
  }
  await sleep(20_000);
}
