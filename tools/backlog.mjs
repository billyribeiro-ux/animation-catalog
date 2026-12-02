#!/usr/bin/env node
// The master list of every intended pattern, and who is writing it.
//
//   node tools/backlog.mjs status                         progress per category
//   node tools/backlog.mjs assign <category>|current [count]   claim the next unfinished patterns
//   node tools/backlog.mjs release <id> [<id> ...]        give a claim back
//
// A claim is a timestamp in reports/claims.json. Claims go stale after three hours, so an
// author that stopped does not block a pattern forever. `assign current` hands out patterns
// from the first category in the catalog's working order that still has some (see TODO.md).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, listPatterns } from './lib.mjs';
import { ORDER } from './progress.mjs';

const backlog = JSON.parse(fs.readFileSync(path.join(ROOT, 'backlog.json'), 'utf8'));
const claimsFile = path.join(ROOT, 'reports', 'claims.json');
const STALE_MS = 3 * 60 * 60 * 1000;
const readClaims = () => (fs.existsSync(claimsFile) ? JSON.parse(fs.readFileSync(claimsFile, 'utf8')) : {});
const writeClaims = (claims) => {
  fs.mkdirSync(path.dirname(claimsFile), { recursive: true });
  fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
};
const existing = new Map(listPatterns().map((pattern) => [pattern.id, pattern]));
const isVerified = (id) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${id}.json`), 'utf8')).ok === true;
  } catch {
    return false;
  }
};
const all = Object.entries(backlog).flatMap(([category, rows]) => rows.map((row) => ({ ...row, category })));
const ids = all.map((row) => row.id);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) {
  console.error(`Duplicate ids in backlog.json: ${[...new Set(duplicates)].join(', ')}`);
  process.exit(1);
}

const [command, categoryArgument, countArgument, ...flags] = process.argv.slice(2);
if (command === 'status' || !command) {
  const claims = readClaims();
  const now = Date.now();
  let totals = { all: 0, verified: 0, unverified: 0, claimed: 0, todo: 0 };
  console.log('category     total  verified  unverified  claimed  todo');
  for (const [category, rows] of Object.entries(backlog)) {
    const count = { all: rows.length, verified: 0, unverified: 0, claimed: 0, todo: 0 };
    for (const { id } of rows) {
      if (existing.has(id)) count[isVerified(id) ? 'verified' : 'unverified']++;
      else if (claims[id] && now - claims[id] < STALE_MS) count.claimed++;
      else count.todo++;
    }
    for (const key of Object.keys(totals)) totals[key] += count[key];
    console.log(`${category.padEnd(12)} ${String(count.all).padStart(5)} ${String(count.verified).padStart(9)} ${String(count.unverified).padStart(11)} ${String(count.claimed).padStart(8)} ${String(count.todo).padStart(5)}`);
  }
  console.log(`${'all'.padEnd(12)} ${String(totals.all).padStart(5)} ${String(totals.verified).padStart(9)} ${String(totals.unverified).padStart(11)} ${String(totals.claimed).padStart(8)} ${String(totals.todo).padStart(5)}`);
} else if (command === 'assign') {
  const count = Number(countArgument ?? 12);
  const claims = readClaims();
  const now = Date.now();
  // Wave 1 was assigned by hand; it can be re-claimed only with --all-waves, for rework.
  const availableIn = (rows) => rows.filter(({ id, wave }) => !existing.has(id) && (wave !== 1 || flags.includes('--all-waves')) && (!claims[id] || now - claims[id] >= STALE_MS));
  let rows = backlog[categoryArgument];
  if (categoryArgument === 'current') {
    // One category at a time: the first in working order that still has something to claim.
    const category = ORDER.find((name) => availableIn(backlog[name]).length);
    if (!category) {
      console.log('Nothing left to claim.');
      process.exit(0);
    }
    console.error(`category: ${category}`);
    rows = backlog[category];
  }
  if (!rows) {
    console.error(`Unknown category "${categoryArgument}". Choose: ${Object.keys(backlog).join(', ')} or current`);
    process.exit(1);
  }
  const taken = availableIn(rows).slice(0, count);
  for (const { id } of taken) claims[id] = now;
  writeClaims(claims);
  if (!taken.length) console.log('Nothing left to claim in this category.');
  for (const { id, brief } of taken) console.log(`- \`${id}\` — ${brief}`);
} else if (command === 'release') {
  const claims = readClaims();
  for (const id of process.argv.slice(3)) delete claims[id];
  writeClaims(claims);
} else {
  console.error('Usage: node tools/backlog.mjs status | assign <category|current> [count] [--all-waves] | release <id ...>');
  process.exit(2);
}
