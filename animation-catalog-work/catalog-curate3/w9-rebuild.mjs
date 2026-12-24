// Wave 9 after the craft sweep of 2026-12-13: appends the replacement lines to the assign files
// (a line is taken from vet/w9-replace.txt, or from picked-ui.txt for the radiator), rewrites
// w9-ids.txt from the files, gives every id its backlog row, and sets a claim for each.
// The brief of two rows gained a sentence (see "extra"); the backlog row gets the same text.
// Safe to run again: a line already in its file is left alone.
//   node w9-rebuild.mjs
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const read = (file) => fs.readFileSync(file, 'utf8');
const idOf = (line) => line.split('`')[1];
const briefOf = (line) => line.replace(/^- `[^`]+` — /, '');
const linesOf = (file) => read(file).split('\n').filter(Boolean);

const stock = linesOf(`${DIR}/vet/w9-replace.txt`);
const picked = linesOf(`${DIR}/picked-ui.txt`);
const extra = {
  'ui.radiator-bleed-key-hiss': ' Stills: the key seated on the square valve, air hissing out, the bead of water with the key snug home.',
  'image.spot-varnish-gloss-rake': ' The photograph is printed nowhere else: flat-on the sheet reads blank, and the picture lives only in the varnish under a raking light.',
};
const add = {
  'text-19': ['text.sestina-endword-migrate'],
  'scroll-15': ['scroll.wine-vintage-crush-to-cask'],
  'image-8': ['image.ela-error-heatmap-bloom', 'image.bit-plane-lsb-decode', 'image.spot-varnish-gloss-rake'],
  'ui-9': ['ui.radiator-bleed-key-hiss'],
  'transition-16': ['transition.vanishing-birdcage-collapse', 'transition.spike-mark-landing-clunk', 'transition.hanamichi-runway-pass-through'],
  'transition-17': ['transition.snake-shed-slough-ghost'],
  'gl-17': ['gl.steam-bend-slat-form'],
  'gl-18': ['gl.cloisonne-wire-enamel-pack', 'gl.wool-felt-matting-agitate'],
};
const WAVE = ['text-18', 'text-19', 'pointer-14', 'pointer-15', 'pointer-16', 'scroll-14', 'scroll-15', 'canvas-8', 'image-8', 'ui-9', 'transition-16', 'transition-17', 'gl-17', 'gl-18'];
const dropped = ['dropped3.txt', 'dropped-ideas3.txt'].flatMap((name) => linesOf(`${DIR}/${name}`));

const lineOf = (id) => {
  const source = id.startsWith('ui.') && picked.some((line) => line.includes('`' + id + '`')) ? picked : stock;
  const hits = source.filter((line) => line.includes('`' + id + '`'));
  if (hits.length !== 1) throw new Error(`${id}: ${hits.length} lines in its source`);
  return hits[0];
};

const wavePath = (file) => `${DIR}/assign/${file}.txt`;
for (const [file, ids] of Object.entries(add)) {
  const before = read(wavePath(file));
  const lines = before.split('\n').filter(Boolean);
  const fresh = ids
    .filter((id) => !lines.some((line) => idOf(line) === id))
    .map((id) => lineOf(id) + (extra[id] || ''));
  if (fresh.length) {
    fs.writeFileSync(wavePath(file), (before === '' || before.endsWith('\n') ? before : before + '\n') + fresh.join('\n') + '\n');
  }
  console.log(`${file}: + ${fresh.length}`);
}

const rows = WAVE.flatMap((file) => linesOf(wavePath(file)).map((line) => ({ file, id: idOf(line), brief: briefOf(line) })));
if (rows.length !== 40) throw new Error(`${rows.length} rows, not 40`);
if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('an id is in two files');
for (const row of rows) {
  const [category, name] = row.id.split('.');
  if (fs.existsSync(`${ROOT}/patterns/${category}/${name}`)) throw new Error(`on disk: ${row.id}`);
  if (dropped.some((line) => line.includes(row.id))) throw new Error(`dropped for good: ${row.id}`);
}

fs.copyFileSync(`${DIR}/w9-ids.txt`, `${DIR}/backup-w9-ids-before-rebuild.txt`);
fs.writeFileSync(`${DIR}/w9-ids.txt`, rows.map((row) => row.id).join('\n') + '\n');
console.log(`w9-ids.txt: ${rows.length} rows`);

const counts = {};
for (const row of rows) {
  const category = row.file.replace(/-\d+$/, '');
  counts[category] = (counts[category] || 0) + 1;
}
console.log('per category:', JSON.stringify(counts));

const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(read(backlogFile));
let added = 0;
let updated = 0;
let waved = 0;
for (const row of rows) {
  const category = row.id.split('.')[0];
  const list = backlog[category] ?? (backlog[category] = []);
  const hit = list.find((entry) => entry.id === row.id);
  if (!hit) {
    list.push({ id: row.id, brief: row.brief, wave: 60 });
    added += 1;
  } else {
    // a reserve row added by hand carries no wave; it is unwritten (checked above), so it is a wave 60 row
    if (hit.wave === undefined) {
      hit.wave = 60;
      waved += 1;
    } else if (hit.wave !== 60) {
      throw new Error(`${row.id} is a wave ${hit.wave} row`);
    }
    if (hit.brief !== row.brief) {
      console.log(`brief of the assign line replaces the backlog row's: ${row.id} (${hit.brief.length} -> ${row.brief.length} letters)`);
      hit.brief = row.brief;
      updated += 1;
    }
  }
}
fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
console.log(`backlog rows added ${added}, given their wave ${waved}, briefs updated ${updated}`);

const claimsFile = `${ROOT}/reports/claims.json`;
const claims = JSON.parse(read(claimsFile));
const now = Date.now();
for (const row of rows) claims[row.id] = now;
fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
console.log(`claims set for ${rows.length} rows at ${new Date(now).toISOString()}`);
