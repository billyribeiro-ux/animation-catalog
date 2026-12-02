#!/usr/bin/env node
// One-screen health check while authors are running:
//   node tools/health.mjs [quietMinutes=5]
// Prints the verified count, how many patterns were edited in the last ten minutes, the
// patterns that have been failing or ungated for `quietMinutes` (their authors may be stuck in
// the model queue, so these are the ones to fix directly), and whether the gallery and the
// gate watcher are alive.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT, listPatterns, patternProblems } from './lib.mjs';

const QUIET = Number(process.argv[2] ?? 5) * 60_000;
const now = Date.now();
const newestSource = (dir) =>
  Math.max(...fs.readdirSync(dir).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(dir, name)).mtimeMs));
const reportOf = (id) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
};

const counts = new Map();
const stuck = [];
let verified = 0;
let touched = 0;
for (const pattern of listPatterns()) {
  const dir = path.join(ROOT, pattern.dir);
  const edited = newestSource(dir);
  const report = reportOf(pattern.id);
  const ok = report?.ok === true && Date.parse(report.verifiedAt) + 1000 >= edited;
  const entry = counts.get(pattern.category) ?? { total: 0, verified: 0 };
  entry.total++;
  if (ok) {
    entry.verified++;
    verified++;
  }
  counts.set(pattern.category, entry);
  if (now - edited < 600_000) touched++;
  if (now - edited >= QUIET && !ok) {
    const problems = patternProblems(pattern);
    const reason = problems.length ? `pattern.json or files: ${problems.join('; ')}` : report ? (report.problems ?? []).join(' | ') : 'not gated yet';
    stuck.push(`${pattern.id.padEnd(40)} edited ${String(Math.round((now - edited) / 60_000)).padStart(3)}m ago  ${reason.replace(/\s*\n+\s*/g, ' ').slice(0, 110)}`);
  }
}

// The gallery is recognised by its checklist, so another project's server on the same port
// is not mistaken for it. CATALOG_PORT overrides the default port.
const port = process.env.CATALOG_PORT ?? '4174';
const gallery = await new Promise((resolve) => {
  const request = http.get(`http://127.0.0.1:${port}/TODO.md`, (response) => (response.resume(), resolve(response.statusCode === 200 ? `up on ${port}` : `not on ${port} (got ${response.statusCode})`)));
  request.on('error', () => resolve(`down (nothing listening on ${port})`));
  request.setTimeout(3000, () => (request.destroy(), resolve(`down (nothing listening on ${port})`)));
});
let watcher = 'not running';
try {
  execSync('pgrep -f "tools/watch.mjs"');
  watcher = 'running';
} catch {}

console.log(`${new Date().toISOString().slice(11, 16)} UTC  verified ${verified}  touched in the last 10 min ${touched}  gallery ${gallery}  watcher ${watcher}`);
console.log([...counts].map(([category, { total, verified: done }]) => `${category} ${done}/${total}`).join('  '));
console.log(`failing or ungated for ${QUIET / 60_000}+ min: ${stuck.length}`);
for (const line of stuck) console.log(`  ${line}`);
