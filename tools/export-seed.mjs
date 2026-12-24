#!/usr/bin/env node
/**
 * Exports a compact SSR seed (`src/lib/data/seed.json`) from `catalog.json`, `card-size.json`,
 * and `tools/progress.mjs`.
 *
 * Why a seed file instead of bundling all 6.1 MB of `catalog.json`:
 * SSR renders the full editorial shell, live progress telemetry, filter rails, and first page
 * of cards immediately (< 45 KB), then the browser hydrates the complete 4,880+ pattern index
 * from `/catalog.json` with zero layout shift.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { survey } from './progress.mjs';

const catalogPath = path.join(ROOT, 'catalog.json');
const cardSizePath = path.join(ROOT, 'card-size.json');
const outDir = path.join(ROOT, 'src', 'lib', 'data');
const outFile = path.join(outDir, 'seed.json');

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const verified = catalog.filter((entry) => entry.verified === true);
const cardSize = fs.existsSync(cardSizePath)
  ? JSON.parse(fs.readFileSync(cardSizePath, 'utf8'))
  : {};
const progress = survey();

const tagCounts = new Map();
const libCounts = new Map();
const interactionCounts = new Map();
for (const item of verified) {
  for (const tag of item.tags) {
    tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  for (const lib of item.libs) {
    libCounts.set(lib, (libCounts.get(lib) ?? 0) + 1);
  }
  const inter = item.interaction ?? 'scroll';
  interactionCounts.set(inter, (interactionCounts.get(inter) ?? 0) + 1);
}

const tags = [...tagCounts.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name, count]) => ({ name, count }));

const libraries = [...libCounts.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name, count]) => ({ name, count }));

const interactions = [...interactionCounts.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name, count]) => ({ name, count }));

const seed = {
  generatedAt: new Date().toISOString(),
  totalVerified: verified.length,
  totalCatalog: catalog.length,
  progress: {
    done: progress.done,
    total: progress.total,
    current: progress.current,
    categories: progress.categories.map((cat) => ({
      name: cat.name,
      done: cat.done,
      failing: cat.failing,
      written: cat.written,
      assigned: cat.assigned,
      todo: cat.todo,
      total: cat.total,
    })),
  },
  libraries,
  interactions,
  tags,
  fullSizeOnly: Array.isArray(cardSize.failures) ? cardSize.failures : [],
  phoneFull: Array.isArray(cardSize.phone?.failures) ? cardSize.phone.failures : [],
  initialPatterns: verified.slice(0, 36),
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(seed, null, 2) + '\n');
console.log(
  `exported src/lib/data/seed.json: ${verified.length} verified, ${tags.length} tags, ${libraries.length} libs`,
);
