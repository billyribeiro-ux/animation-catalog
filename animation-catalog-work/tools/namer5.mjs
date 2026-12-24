// Naming rounds for stage 3. One namer to a lens writes j4/r<round>-<category>-<lens>.json under
// NAME4-PROMPT.md; collect checks the rows and appends them to that lens's file
// (j4/n-<category>-<lens>.json), so pick3.mjs ranks them with the first round's ideas. Canvas has
// no lens files: its rows go to names-canvas.json.
//   node namer5.mjs messages [3] [category ...]   prints the message of each namer not yet collected
//   node namer5.mjs collect <category> [3]        appends the round's files that exist
// A 3 anywhere among the arguments selects the third round (PLAN3, LENSES3, NOTE3); without it the
// second round's plan is used.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const J4 = path.join(WORK, 'j4');
const [command, ...rest] = process.argv.slice(2);
const round = rest.includes('3') ? 3 : 2;
const categories = rest.filter((arg) => arg !== '3');
const LENSES = {
  canvas: { a: 'matter and nature not yet drawn', b: 'instruments, machines, craft and trades', c: 'data, maps, music and games' },
  text: { a: 'writing tools and sign trades', b: 'editorial, broadcast and language', c: 'type as material, type as data' },
  image: { a: 'photography and print craft', b: 'matter acting on an image (liquids, glass, cloth, paper, ink, smoke, ice, heat)', c: 'screens, signals and the image as data' },
  transition: { a: 'theatre and stage craft', b: 'print, photography and broadcast transitions', c: 'mechanisms and interface-native morphs' },
  gl: { a: 'materials and manufacturing not yet drawn (glass, metals, fabrics, wood, ceramics, liquids, smoke)', b: 'machines, vehicles and engineering in motion', c: 'natural phenomena at large scale (weather, water, terrain, space)' },
  pointer: { a: 'tools and instruments that follow a hand (pens, brushes, gauges, pointers, levers)', b: 'games and play (aiming, flicking, catching, stacking, steering)', c: 'the cursor itself as a character or an object (creatures, vehicles, magnets, light)' },
  scroll: { a: 'travel and vehicles (routes, rides, elevators, trains, flight)', b: 'space and architecture (rooms, corridors, maps, cutaways, scale)', c: 'sequences and time (calendars, processes, growth, chapters)' },
  ui: { a: 'everyday controls of the household and the street (switches, dials, locks, ticket machines, dashboards)', b: 'money, shopping and records (carts, receipts, ledgers, counters)', c: 'communication and status (calls, alerts, timers, progress, forms)' },
};
// What each category still lacked once waves 10 and 11 have swapped (rows to replace minus free
// stock): text 43, image 37, pointer 29, scroll 25, ui 16, transition 14. Lens and ideas a namer.
// The first round mined crafts, trades, tools and machines, so the second round took other lenses.
const PLAN = {
  text: [['c', 40], ['b', 40]],
  image: [['c', 40], ['b', 40]],
  pointer: [['b', 40], ['c', 25]],
  scroll: [['c', 40]],
  ui: [['c', 35]],
  transition: [['c', 40]],
};
const NOTE = 'This is the second naming round for the category: about 300 of the 600 rows in your list were named by a first round that mined crafts, trades, tools and machines heavily, so stay away from those; the list in front of you is what exists.';
// Third round (2026-12-18): vetting the second round's stock kept too few image and text rows for
// the rows still to be replaced (image 42 kept of a need of 47, text 69 of 67, before the craft
// sweep trims). Print and photography craft are exhausted on disk, so this round takes other lenses.
const PLAN3 = { image: [['a', 20], ['b', 20]], text: [['a', 12]] };
const LENSES3 = {
  image: {
    a: 'light, optics and the seeing eye: perception tricks, depth, colour science, lenses, mirrors, shadows',
    b: 'the image as data, signal and instrument readout, and screens not yet drawn',
  },
  text: { a: 'language play, records and documents, and the reading interface not yet drawn' },
};
const NOTE3 = 'This is the third naming round for the category: most of the 600 rows in your list were named by two earlier rounds that mined crafts, trades, tools, machines, print and photography heavily, so stay away from all of those; the list in front of you is what exists on disk. Two waves are not on disk yet and must not be repeated: read vet/w10-final.txt, vet/w11-final.txt and the kept rows vet/w12/kept-<category>-*.txt (under the folder that holds the prompt). The dropped rows in vet/w12-report-<category>-*.txt show which crafts are exhausted.';
const activePlan = round === 3 ? PLAN3 : PLAN;
const activeLenses = round === 3 ? LENSES3 : LENSES;
const activeNote = round === 3 ? NOTE3 : NOTE;
const roundFile = (category, lens) => path.join(J4, `r${round}-${category}-${lens}.json`);
const doneFile = (category, lens) => `${roundFile(category, lens)}.done`;

if (command === 'messages') {
  for (const [category, plan] of Object.entries(activePlan)) {
    if (categories.length && !categories.includes(category)) continue;
    for (const [lens, count] of plan) {
      if (fs.existsSync(doneFile(category, lens)) || fs.existsSync(roundFile(category, lens))) {
        console.log(`${category} lens ${lens}: already written`);
        continue;
      }
      console.log(`Read ${WORK}/NAME4-PROMPT.md first and follow it exactly. Category: ${category}. N: ${count} ideas. Your lens: ${activeLenses[category][lens]}. ${activeNote} Your output file: ${roundFile(category, lens)}. Your final message: one line only.`);
    }
  }
} else if (command === 'collect') {
  const category = categories[0];
  const plan = activePlan[category];
  if (!plan) throw new Error('name a category of the plan');
  const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
  const known = new Set(Object.values(backlog).flat().map((row) => row.id));
  const lensFiles = ['a', 'b', 'c'].map((lens) => path.join(J4, `n-${category}-${lens}.json`));
  const separate = lensFiles.every((file) => fs.existsSync(file));
  const namesFile = path.join(WORK, `names-${category}.json`);
  const merged = separate ? [] : JSON.parse(fs.readFileSync(namesFile, 'utf8'));
  merged.forEach((row) => known.add(row.id));
  let added = 0;
  for (const [lens] of plan) {
    const file = roundFile(category, lens);
    if (!fs.existsSync(file)) { console.log(`${category} lens ${lens}: no file yet`); continue; }
    let list;
    try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { console.log(`${category} lens ${lens}: not JSON (${String(error.message).slice(0, 80)})`); continue; }
    if (!Array.isArray(list)) { console.log(`${category} lens ${lens}: not an array`); continue; }
    const keep = [];
    list.forEach((row, at) => {
      const id = String(row?.id ?? '');
      const brief = String(row?.brief ?? '').trim();
      const words = brief.split(/\s+/).filter(Boolean).length;
      if (!new RegExp(`^${category}\\.[a-z0-9]+(-[a-z0-9]+){1,4}$`).test(id)) { console.log(`  ${category} lens ${lens} row ${at + 1}: bad id "${id.slice(0, 60)}"`); return; }
      if (known.has(id)) { console.log(`  ${id}: already known, skipped`); return; }
      if (words < 14 || brief.length > 260) console.log(`  ${id}: brief of ${words} words, ${brief.length} characters (pick3 will flag it)`);
      known.add(id);
      keep.push({ id, brief });
    });
    if (separate) {
      const target = lensFiles['abc'.indexOf(lens)];
      const rows = JSON.parse(fs.readFileSync(target, 'utf8'));
      rows.push(...keep);
      fs.writeFileSync(target, `${JSON.stringify(rows, null, 2)}\n`);
    }
    merged.push(...keep);
    added += keep.length;
    console.log(`${category} lens ${lens}: ${list.length} rows read, ${keep.length} kept`);
    fs.renameSync(file, doneFile(category, lens));
  }
  if (!separate) fs.writeFileSync(namesFile, `${JSON.stringify(merged, null, 2)}\n`);
  console.log(`${category}: ${added} ideas added to the ${separate ? 'lens files' : 'names file'}`);
} else {
  console.log('usage: namer5.mjs messages [3] [category ...] | collect <category> [3]');
}
