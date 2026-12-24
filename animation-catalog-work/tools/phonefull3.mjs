// Stage 3: adds the phone-sized card list to the catalog's card-size.json and teaches the gallery
// build to use it. The phone-size probe (cardsmoke3.mjs at a 358×201 strip, density 2) tried every
// pattern inside a phone-sized card; the ones that did not run there play at full size in the
// viewer while their card is that small, and inside the card at the desktop size. Idempotent.
//   node phonefull3.mjs <results.jsonl> [--patch] [--build]
// --patch writes the rule into tools/build.mjs (once); --build then rebuilds the catalog.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const [resultsFile, ...flags] = process.argv.slice(2);
if (!resultsFile || !fs.existsSync(resultsFile)) throw new Error('pass the phone-size results file (cardsmoke-358x201-dpr2*.jsonl)');
const rows = fs.readFileSync(resultsFile, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
const failed = [...new Set(rows.filter((row) => row.ok !== true).map((row) => row.id))].sort();
const size = rows.find((row) => row.size)?.size ?? 'phone';
const cardSizeFile = `${ROOT}/card-size.json`;
const cardSize = JSON.parse(fs.readFileSync(cardSizeFile, 'utf8'));
const full = new Set(cardSize.failures ?? []);
const phone = failed.filter((id) => !full.has(id));
cardSize.phone = {
  size,
  note: `Patterns that did not paint, move or answer their interaction inside a phone-sized gallery card's live frame (a ${size.replace('x', '×').replace('-dpr', ' strip at density ')}), when every pattern was tried there with the gate's own driving. While a card is that small the gallery plays these at full size (1280×720) in the viewer; at the desktop card size they play inside the card. Re-run the check after fixing one and update this list.`,
  checkedAt: new Date(fs.statSync(resultsFile).mtimeMs).toISOString(),
  tried: rows.length,
  failures: phone,
};
fs.writeFileSync(cardSizeFile, JSON.stringify(cardSize, null, 2) + '\n');
console.log(`card-size.json: ${full.size} play at full size at every size; ${phone.length} more while the card is phone-sized (${failed.length} failed there, ${failed.length - phone.length} of them already on the first list)`);

const buildFile = `${ROOT}/tools/build.mjs`;
let build = fs.readFileSync(buildFile, 'utf8');
const replaceOnce = (text, from, to) => {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`expected exactly one match in tools/build.mjs, found ${count}: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
};
if (build.includes('cardSize.phone')) {
  console.log('tools/build.mjs already carries the phone rule');
} else {
  build = replaceOnce(build,
    "const fullSizeOnly = new Set(fs.existsSync(cardSizeFile) ? JSON.parse(fs.readFileSync(cardSizeFile, 'utf8')).failures : []);",
    "// `phone` in the same file names the patterns that did not run inside a phone-sized card (a\n// 358×201 strip): the gallery plays those in the viewer only while their card is that small.\nconst cardSize = fs.existsSync(cardSizeFile) ? JSON.parse(fs.readFileSync(cardSizeFile, 'utf8')) : {};\nconst fullSizeOnly = new Set(cardSize.failures ?? []);\nconst phoneFull = new Set(cardSize.phone?.failures ?? []);");
  build = replaceOnce(build,
    "      const toggle = (card, button) => {\n        if (card.dataset.live === 'full') return openViewer(card, button);",
    "      // A pattern that cannot show its effect inside a phone-sized card (card-size.json, \"phone\")\n      // plays in the viewer while its card is that small, and inside the card at the desktop size.\n      const phoneFull = new Set(${JSON.stringify([...phoneFull])});\n      const toggle = (card, button) => {\n        if (card.dataset.live === 'full' || (phoneFull.has(card.dataset.id) && card.querySelector('.strip').getBoundingClientRect().width < 380)) return openViewer(card, button);");
  build = replaceOnce(build,
    'of them play at full size`);',
    'of them play at full size, ${phoneFull.size} more while their card is phone-sized`);');
  if (!flags.includes('--patch')) throw new Error('tools/build.mjs needs the rule: run again with --patch to write it');
  fs.writeFileSync(buildFile, build);
  console.log('tools/build.mjs: phone rule written');
}
if (flags.includes('--build')) {
  const out = execFileSync(process.execPath, ['tools/build.mjs', '--strict'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  console.log(out.split('\n').filter(Boolean).slice(-4).join('\n'));
}
