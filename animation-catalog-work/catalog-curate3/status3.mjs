// One screen of state for the stage 3 loop: model request rate and latency over the last ten
// minutes (harness log), strength judging progress, pair and family verdict progress, naming
// files, the card-size and gallery runs, and how many small judges are marked as running.
//   node /tmp/catalog-curate3/status3.mjs [minutes=10]
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const dir = '/tmp/catalog-curate3';
const minutes = Number(process.argv[2] ?? 10);
const now = Date.now();
const stamp = (ms) => new Date(ms).toISOString().slice(11, 16);
console.log(`== ${stamp(now)} UTC`);
// The harness log is large: read only its last 40 MB.
const logs = fs.readdirSync('/Users/billyribeiro/.zcode/cli/log').filter((name) => /^zcode-\d{4}-\d{2}-\d{2}\.jsonl$/.test(name)).sort();
try {
  const full = `/Users/billyribeiro/.zcode/cli/log/${logs.at(-1)}`;
  const size = fs.statSync(full).size;
  const handle = fs.openSync(full, 'r');
  const buffer = Buffer.alloc(Math.min(size, 40 * 1024 * 1024));
  fs.readSync(handle, buffer, 0, buffer.length, size - buffer.length);
  fs.closeSync(handle);
  const since = now - minutes * 60_000;
  let done = 0;
  let failed = 0;
  const agents = new Set();
  const durs = [];
  for (const line of buffer.toString('utf8').split('\n')) {
    const match = /"timestamp":"([\dT:.\-]+Z)"/.exec(line);
    if (!match || Date.parse(match[1]) < since) continue;
    if (line.includes('"Model request completed"')) {
      done++;
      const duration = /"durationMs":(\d+)/.exec(line);
      if (duration) durs.push(Number(duration[1]));
      const session = /"sessionId":"([^"]+)"/.exec(line);
      if (session) agents.add(session[1]);
    } else if (line.includes('"Model request attempt failed"')) failed++;
  }
  durs.sort((a, b) => a - b);
  console.log(`model: ${done} requests in the last ${minutes} min (${(done / minutes).toFixed(1)} per min), ${failed} rate-limited attempts, ${agents.size} agents served, median latency ${durs.length ? (durs[durs.length >> 1] / 1000).toFixed(0) : 0} s`);
} catch (error) {
  console.log(`model: log not read (${String(error.message).slice(0, 80)})`);
}
try {
  const tally = execSync(`node ${dir}/tally3.mjs --brief`, { encoding: 'utf8' }).trim().split('\n');
  console.log(`strength: ${tally.at(-2)}`);
  // A slice is open while its two counts differ ("gl-1 judged 64/100: ..."); the total line has no fraction.
  const open = tally.filter((line) => { const counts = /judged\s+(\d+)\/(\d+)/.exec(line); return counts && counts[1] !== counts[2]; }).map((line) => line.split(/\s+best\s/)[0].replace(/\s+/g, ' ').trim());
  if (open.length) console.log(`  open slices: ${open.join('; ')}`);
} catch (error) {
  console.log(`strength: tally failed (${String(error.message).slice(0, 80)})`);
}
const lines = (file) => (fs.existsSync(`${dir}/${file}`) ? fs.readFileSync(`${dir}/${file}`, 'utf8').split('\n').filter(Boolean).length : 0);
const parts = [];
for (const file of fs.readdirSync(dir).filter((name) => /^(pairs-verdict3|familyverdict3)-/.test(name)).sort()) {
  const kind = file.startsWith('pairs') ? 'pairplan3-' : 'famplan3-';
  parts.push(`${file.replace(/^(pairs|family)verdict3-/, '').replace('.txt', '')} ${lines(file)}/${lines(kind + file.slice(file.indexOf('-') + 1))}`);
}
console.log(`verdicts round 1 (verdicts/plan): ${parts.join(' | ') || 'none yet'}`);
console.log(`names: ${fs.readdirSync(dir).filter((name) => /^names3-.*\.json$/.test(name)).sort().map((name) => `${name.slice(9, -5)} ${JSON.parse(fs.readFileSync(`${dir}/${name}`, 'utf8')).length}`).join(', ') || 'none yet'}`);
for (const file of fs.readdirSync(dir).filter((name) => /^cardsmoke-.*\.jsonl$/.test(name)).sort()) {
  const rows = fs.readFileSync(`${dir}/${file}`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  console.log(`card size: ${file.slice(10, -6)} ${rows.length} tried, ${rows.filter((row) => !row.ok).length} failed`);
}
for (const file of fs.readdirSync(dir).filter((name) => /^galleryplay.*\.jsonl$/.test(name)).sort()) {
  const rows = fs.readFileSync(`${dir}/${file}`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  console.log(`gallery play: ${file.replace('.jsonl', '')} ${rows.length} cards, ${rows.filter((row) => !row.ok).length} failed, ${rows.filter((row) => row.mode === 'full').length} at full size`);
}
const running = fs.existsSync(`${dir}/chunk3-running.txt`) ? fs.readFileSync(`${dir}/chunk3-running.txt`, 'utf8').split('\n').filter((line) => line.startsWith('agent_')) : [];
console.log(`small judges marked running: ${running.length}`);
