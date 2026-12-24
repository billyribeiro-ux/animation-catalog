// One-shot namers for stage 3: one namer to a lens, three lenses to a category. A namer reads
// the category's small list, its families and the refused names in one message and writes its
// ideas as JSON in the next.
//   node namer4.mjs messages <category>        prints the message of each of the three namers
//   node namer4.mjs collect <category>         merges j4/n-<cat>-<a|b|c>.json into names-<cat>.json
//                                               (one row an id, ids and briefs checked)
import fs from 'node:fs';
import path from 'node:path';

const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const J4 = path.join(WORK, 'j4');
const [command, category] = process.argv.slice(2);
const LENSES = {
  canvas: [['matter and nature not yet drawn'], ['instruments, machines, craft and trades'], ['data, maps, music and games']],
  text: [['writing tools and sign trades'], ['editorial, broadcast and language'], ['type as material, type as data']],
  image: [['photography and print craft'], ['matter acting on an image (liquids, glass, cloth, paper, ink, smoke, ice, heat)'], ['screens, signals and the image as data']],
  transition: [['theatre and stage craft'], ['print, photography and broadcast transitions'], ['mechanisms and interface-native morphs']],
  gl: [['materials and manufacturing not yet drawn (glass, metals, fabrics, wood, ceramics, liquids, smoke)'], ['machines, vehicles and engineering in motion'], ['natural phenomena at large scale (weather, water, terrain, space)']],
  pointer: [['tools and instruments that follow a hand (pens, brushes, gauges, pointers, levers)'], ['games and play (aiming, flicking, catching, stacking, steering)'], ['the cursor itself as a character or an object (creatures, vehicles, magnets, light)']],
  scroll: [['travel and vehicles (routes, rides, elevators, trains, flight)'], ['space and architecture (rooms, corridors, maps, cutaways, scale)'], ['sequences and time (calendars, processes, growth, chapters)']],
  ui: [['everyday controls of the household and the street (switches, dials, locks, ticket machines, dashboards)'], ['money, shopping and records (carts, receipts, ledgers, counters)'], ['communication and status (calls, alerts, timers, progress, forms)']],
};
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

if (command === 'messages') {
  const tiny = path.join(J4, `${category}.tiny.txt`);
  if (!fs.existsSync(tiny)) {
    fs.writeFileSync(tiny, `${read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim()).filter(Boolean)
      .map((line) => { const [id, ...words] = line.split(/\s+/); return `${id} — ${words.filter((word) => !/^[—–]$/.test(word)).slice(0, 10).join(' ')}`; }).join('\n')}\n`);
  }
  if (!fs.existsSync(path.join(WORK, 'rejected-names.md'))) fs.copyFileSync(path.join(WORK, '..', 'catalog-curate', 'rejected-names.md'), path.join(WORK, 'rejected-names.md'));
  const have = ['a', 'b', 'c'].filter((lens) => fs.existsSync(path.join(J4, `n-${category}-${lens}.json`)));
  console.log(`${category}: ${have.length ? `already written: lens ${have.join(', ')}` : 'no lens written yet'}; inputs ${fs.existsSync(tiny) ? 'ready' : 'MISSING'}`);
  ['a', 'b', 'c'].filter((lens) => !have.includes(lens)).forEach((lens, index) => {
    console.log(`${category} lens ${lens}\tRead ${WORK}/NAME4-PROMPT.md first and follow it exactly. Category: ${category}. N: 90 ideas. Your lens: ${LENSES[category][index][0]}. Your output file: ${J4}/n-${category}-${lens}.json. Your final message: one line only.`);
  });
} else if (command === 'collect') {
  const rows = new Map();
  const problems = [];
  for (const lens of ['a', 'b', 'c']) {
    const file = path.join(J4, `n-${category}-${lens}.json`);
    if (!fs.existsSync(file)) { problems.push(`lens ${lens}: no file yet`); continue; }
    let list;
    try { list = JSON.parse(read(file)); } catch (error) { problems.push(`lens ${lens}: not JSON (${String(error.message).slice(0, 80)})`); continue; }
    if (!Array.isArray(list)) { problems.push(`lens ${lens}: not an array`); continue; }
    list.forEach((row, at) => {
      const id = String(row?.id ?? '');
      const brief = String(row?.brief ?? '').trim();
      if (!new RegExp(`^${category}\\.[a-z0-9]+(-[a-z0-9]+){1,4}$`).test(id)) { problems.push(`lens ${lens} row ${at + 1}: bad id "${id.slice(0, 60)}"`); return; }
      if (!brief || brief.length > 300) { problems.push(`lens ${lens} row ${at + 1}: brief of ${brief.length} characters for ${id}`); return; }
      if (rows.has(id)) { problems.push(`lens ${lens} row ${at + 1}: ${id} named twice, the first kept`); return; }
      rows.set(id, { id, brief });
    });
    console.log(`lens ${lens}: ${list.length} rows`);
  }
  if (rows.size) fs.writeFileSync(path.join(WORK, `names-${category}.json`), `${JSON.stringify([...rows.values()], null, 2)}\n`);
  console.log(`names-${category}.json: ${rows.size} rows`);
  for (const problem of problems) console.log(`  ${problem}`);
} else {
  console.log('usage: namer4.mjs messages <category> | collect <category>');
}
