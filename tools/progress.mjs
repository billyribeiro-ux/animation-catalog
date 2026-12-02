#!/usr/bin/env node
// The checklist of everything still to do. Writes TODO.md and prints the summary table;
// tools/build.mjs refreshes the file on every build, so the served gallery keeps it current.
//
//   node tools/progress.mjs
//
// One category is finished at a time, in ORDER; the first category with anything left is the
// current one, and `node tools/backlog.mjs assign current <count>` hands out its patterns.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { listPatterns, patternProblems, ROOT } from './lib.mjs';

/** Working order: each category is finished before the next one is started. */
export const ORDER = ['scroll', 'gl', 'text', 'image', 'transition', 'canvas', 'pointer', 'ui'];
const STALE_MS = 3 * 60 * 60 * 1000;
const MARK = { done: 'x', failing: '!', written: '~', half: '!', assigned: '>', todo: ' ' };
const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};
const count = (value) => value.toLocaleString('en-US');
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** State of every pattern in the backlog, per category in working order. */
export function survey() {
  const backlog = readJson(path.join(ROOT, 'backlog.json'), {});
  const claims = readJson(path.join(ROOT, 'reports', 'claims.json'), {});
  const patterns = new Map(listPatterns().map((pattern) => [pattern.id, pattern]));
  const now = Date.now();
  const categories = ORDER.filter((category) => Array.isArray(backlog[category])).map((name) => ({ name, total: 0, done: 0, failing: 0, written: 0, assigned: 0, todo: 0, items: [] }));
  for (const category of categories) {
    for (const row of backlog[category.name]) {
      const { id } = row;
      const pattern = patterns.get(id);
      const report = pattern ? readJson(path.join(ROOT, 'reports', `${id}.json`), null) : null;
      let state = 'todo';
      let note = '';
      if (pattern) {
        const problems = patternProblems(pattern);
        const edited = Math.max(...fs.readdirSync(path.join(ROOT, pattern.dir)).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(ROOT, pattern.dir, name)).mtimeMs));
        if (problems.length) {
          state = 'half';
          note = problems[0];
        } else if (report?.ok === true) {
          // A pass only counts while no file has changed since the gate looked at it.
          state = Date.parse(report.verifiedAt) + 1000 >= edited ? 'done' : 'written';
        } else if (report) {
          state = 'failing';
          note = oneLine(report.problems?.[0] ?? 'gate failed').slice(0, 110);
        } else state = 'written';
      } else if (fs.existsSync(path.join(ROOT, 'patterns', category.name, id.slice(category.name.length + 1)))) {
        state = 'half';
        note = 'folder exists but pattern.json is missing or unreadable';
      } else if (claims[id] && now - claims[id] < STALE_MS) state = 'assigned';
      category.total++;
      if (state === 'done') category.done++;
      else if (state === 'failing' || state === 'half') category.failing++;
      else if (state === 'written') category.written++;
      else if (state === 'assigned') category.assigned++;
      else category.todo++;
      category.items.push({ id, brief: oneLine(row.brief), state, note });
    }
  }
  const current = categories.find((category) => category.done < category.total)?.name ?? null;
  return { categories, current, at: new Date(), done: categories.reduce((sum, category) => sum + category.done, 0), total: categories.reduce((sum, category) => sum + category.total, 0) };
}

const table = (progress) => {
  const head = '| Order | Category | Done | Failing | Written | Assigned | Not started | Total | Finished |\n| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |';
  const rows = progress.categories.map((category) =>
    `| ${category.name === progress.current ? '**now**' : category.done === category.total ? 'done' : ''} | ${category.name} | ${count(category.done)} | ${count(category.failing)} | ${count(category.written)} | ${count(category.assigned)} | ${count(category.todo)} | ${count(category.total)} | ${Math.round((100 * category.done) / category.total)}% |`,
  );
  return [head, ...rows, `| | **All** | ${count(progress.done)} | ${count(progress.categories.reduce((sum, category) => sum + category.failing, 0))} | ${count(progress.categories.reduce((sum, category) => sum + category.written, 0))} | ${count(progress.categories.reduce((sum, category) => sum + category.assigned, 0))} | ${count(progress.categories.reduce((sum, category) => sum + category.todo, 0))} | ${count(progress.total)} | ${Math.round((100 * progress.done) / progress.total)}% |`].join('\n');
};

/** The full checklist as markdown. */
export function renderTodo(progress = survey()) {
  const open = (category) => category.items.filter((item) => item.state !== 'done');
  const closed = (category) => category.items.filter((item) => item.state === 'done');
  const line = (item) => `- [${MARK[item.state]}] \`${item.id}\` — ${item.brief}${item.note ? ` _(${item.note})_` : ''}`;
  const stamp = progress.at.toISOString().slice(0, 16).replace('T', ' ');
  const out = [
    '# Motion Catalog: what is left',
    '',
    `_${count(progress.done)} of ${count(progress.total)} patterns pass the gate. Generated ${stamp} UTC by \`node tools/progress.mjs\`; \`node tools/build.mjs\` refreshes this file on every build, so it stays current while the gallery is served._`,
    '',
    '**Working order: one category at a time, top to bottom.** A category is finished when every pattern in it passes the gate; each new wave of authors works on the first category that still has something left. `node tools/backlog.mjs assign current 6` hands out the next patterns from that category.',
    '',
    table(progress),
    '',
    'Legend: `[x]` passes the gate · `[!]` written but failing the gate (reason in italics) · `[~]` written, awaiting the gate · `[>]` assigned to an author · `[ ]` not started.',
    '',
  ];
  progress.categories.forEach((category, index) => {
    out.push(`## ${index + 1}. ${category.name} — ${count(category.total - category.done)} to do of ${count(category.total)}`, '');
    const remaining = open(category);
    out.push(...(remaining.length ? remaining.map(line) : ['_Nothing left._']), '');
    const finished = closed(category);
    if (finished.length) {
      out.push(`<details><summary>Done (${count(finished.length)})</summary>`, '', ...finished.map(line), '', '</details>', '');
    }
  });
  return out.join('\n');
};

// Run as a command (not imported by build.mjs): write the checklist and print the table.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const progress = survey();
  fs.writeFileSync(path.join(ROOT, 'TODO.md'), renderTodo(progress));
  console.log(table(progress));
}
