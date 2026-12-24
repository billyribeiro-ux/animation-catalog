// Reads the harness's model-io rollouts of one session's subagents and prints, per agent,
// when its last model request started and ended, how long requests are taking lately, and
// whether the latest ones ended in an error (rate limit, overload, usage limit).
//   node /tmp/catalog-curate3/agents3.mjs [minutes=90]
import fs from 'node:fs';
import path from 'node:path';

const parent = 'sess_01235dc9-3c59-454e-a879-06791b8a11a3';
const minutes = Number(process.argv[2] ?? 90);
const dir = '/Users/billyribeiro/.zcode/cli/rollout';
const agentsDir = `/Users/billyribeiro/.zcode/cli/agents/${parent}`;
const since = Date.now() - minutes * 60_000;
const rows = [];
for (const file of fs.readdirSync(dir)) {
  const match = /^model-io-(sess_subagent_(agent_[0-9a-f-]+))\.jsonl$/.exec(file);
  if (!match) continue;
  const full = path.join(dir, file);
  const stat = fs.statSync(full);
  if (stat.mtimeMs < since) continue;
  let description = '?';
  try {
    description = JSON.parse(fs.readFileSync(path.join(agentsDir, match[2], 'metadata.json'), 'utf8')).description ?? '?';
  } catch {}
  const lines = fs.readFileSync(full, 'utf8').split('\n').filter(Boolean);
  const requests = [];
  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const text = JSON.stringify(entry);
    const at = entry.time ?? entry.timestamp ?? entry.at ?? entry.ts ?? '';
    requests.push({ at: typeof at === 'number' ? at : Date.parse(at) || 0, keys: Object.keys(entry).slice(0, 8), error: /"(status|code)":\s*(429|5\d\d)|rate.?limit|overloaded|usage limit|"error"/i.test(text) ? text.match(/.{0,60}(rate.?limit|overloaded|usage limit|429|"error").{0,120}/i)?.[0] : '', len: line.length });
  }
  const dated = requests.filter((request) => request.at > 0);
  const last = dated.length ? new Date(Math.max(...dated.map((request) => request.at))) : null;
  const errors = requests.filter((request) => request.error).slice(-2).map((request) => request.error.slice(0, 200));
  rows.push({ description, agent: match[2].slice(6, 14), lines: lines.length, last: last ? `${last.toISOString().slice(11, 19)} UTC` : 'n/a', idleMin: last ? Math.round((Date.now() - last.getTime()) / 60_000) : -1, keys: requests.at(-1)?.keys.join(',') ?? '', errors });
}
rows.sort((a, b) => b.idleMin - a.idleMin);
const now = new Date();
console.log(`${now.toISOString().slice(11, 19)} UTC: ${rows.length} agents with model traffic in the last ${minutes} minutes; keys of a rollout line: ${rows.at(-1)?.keys ?? ''}`);
for (const row of rows) console.log(`${String(row.idleMin).padStart(4)} min idle  ${String(row.lines).padStart(4)} lines  last ${row.last}  ${row.description.slice(0, 34).padEnd(34)} ${row.errors.join(' ; ')}`);
