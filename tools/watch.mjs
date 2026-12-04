#!/usr/bin/env node
// Runs the quality gate automatically for patterns as they are written, so authors spend
// their turns on writing and fixing rather than on running the gate.
//
//   node tools/watch.mjs [intervalSeconds] [batchSize] [categories]
//
// Every interval it gates up to `batchSize` patterns whose files have been quiet for 45
// seconds and that have no passing report newer than their last edit. The gate is serial,
// so with many authors at once run one watcher per group of categories, for example
// `node tools/watch.mjs 30 20 canvas,gl`: each pattern then belongs to exactly one watcher.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, listPatterns, patternProblems, sleep } from './lib.mjs';

const INTERVAL = Number(process.argv[2] ?? 30) * 1000;
const BATCH = Number(process.argv[3] ?? 20);
const QUIET_MS = 45_000;
// With several watchers side by side, each one only looks at its own categories.
const ONLY = (process.argv[4] ?? '').split(',').map((name) => name.trim()).filter(Boolean);
// A pattern that failed is re-checked after its next edit; without one it is retried only
// now and then, in case the failure was transient (a mid-load frame, a busy machine).
const RETRY_MS = 10 * 60_000;

const newestSource = (dir) =>
  Math.max(...fs.readdirSync(dir).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(dir, name)).mtimeMs));
const reportOf = (id) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
};
const due = () => {
  const now = Date.now();
  return listPatterns().filter((pattern) => {
    if (patternProblems(pattern).length) return false;
    if (ONLY.length && !ONLY.includes(pattern.category)) return false;
    const edited = newestSource(path.join(ROOT, pattern.dir));
    if (now - edited < QUIET_MS) return false;
    const report = reportOf(pattern.id);
    if (!report) return true;
    const gatedAt = Date.parse(report.verifiedAt);
    if (gatedAt + 1000 < edited) return true;
    // A page that failed is re-checked after its next edit, or now and then in case the failure
    // was transient; a crashed probe is retried at once, since it says nothing about the page.
    return report.ok !== true && (report.crashed === true || now - gatedAt > RETRY_MS);
  });
};
const gate = (ids) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'tools', 'verify.mjs'), ...ids], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('close', () => resolve(output));
  });

for (;;) {
  const pending = due();
  if (pending.length) {
    const ids = pending.slice(0, BATCH).map((pattern) => pattern.id);
    const output = await gate(ids);
    const lines = output.split('\n');
    const passed = lines.filter((line) => line.startsWith('✓')).length;
    const failed = lines.filter((line) => line.startsWith('✗')).length;
    console.log(`${new Date().toISOString()}  gated ${ids.length}: ${passed} passed, ${failed} failed, ${Math.max(0, pending.length - ids.length)} still waiting`);
  }
  await sleep(INTERVAL);
}
