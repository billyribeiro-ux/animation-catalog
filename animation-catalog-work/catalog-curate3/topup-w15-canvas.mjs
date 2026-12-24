// Wave 15's top-up for the dropped log flume: the picked row becomes an assignment of its own, is
// claimed, and takes the flume's line in the id list; the flume is recorded as dropped for good.
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const OLD = 'canvas.log-flume-timber-run';
const NEW = 'canvas.gasometer-frame-rise';
const read = (f) => fs.readFileSync(f, 'utf8');

// 1. the assignment
const line = read(`${D}/vet/w12/w151-final.txt`).split('\n').find((l) => l.includes(NEW));
if (!line) throw new Error('the picked row is not in w151-final.txt');
if (fs.existsSync(`${D}/assign/canvas-15t.txt`)) throw new Error('assign/canvas-15t.txt exists already');
fs.writeFileSync(`${D}/assign/canvas-15t.txt`, `${line}\n`);

// 2. the claim
const claimsFile = `${ROOT}/reports/claims.json`;
const claims = JSON.parse(read(claimsFile));
claims[NEW] = Date.now();
fs.writeFileSync(claimsFile, `${JSON.stringify(claims, null, 2)}\n`);

// 3. the id list
const ids = read(`${D}/w15-ids.txt`).split('\n').filter(Boolean);
if (ids.filter((id) => id === OLD).length !== 1) throw new Error('the flume is not once in w15-ids.txt');
if (ids.includes(NEW)) throw new Error('the new row is already in w15-ids.txt');
fs.writeFileSync(`${D}/w15-ids.txt`, `${ids.map((id) => (id === OLD ? NEW : id)).join('\n')}\n`);

// 4. the flume leaves patterns/ and is recorded
const from = `${ROOT}/patterns/${OLD.split('.')[0]}/${OLD.split('.')[1]}`;
const to = `${D}/dropped/${OLD}`;
if (fs.existsSync(to)) throw new Error('the dropped folder holds the flume already');
fs.renameSync(from, to);
const why = 'dropped in review: three reads failed it (stills that read as one picture at 0.5%, then again at 1.8% after a closer framing); the whole run of a flume across a frame leaves a log too small a part of the picture';
fs.appendFileSync(`${D}/dropped3.txt`, `${new Date().toISOString()} ${OLD} ${why}; source kept in catalog-curate3/dropped/${OLD}\n`);
fs.appendFileSync(`${D}/vet/w12/w15-drops.txt`, `${OLD}|dropped in review after two fix rounds and two tunes: a reader failed the first two stills as one picture; the idea needs a closer framing from the start\n`);

// 5. the author notes of the wave go to the file authors read (once)
const notesFile = `${D}/AUTHOR-NOTES.md`;
let notes = read(notesFile);
const add = read(`${D}/author-notes-w15.md`);
if (notes.includes('47. **The three stills are taken at times you set.**')) throw new Error('the notes of wave 15 are in already');
if (!notes.endsWith('\n')) notes += '\n';
fs.writeFileSync(notesFile, `${notes}${add.endsWith('\n') ? add : `${add}\n`}`);

console.log(`top-up ready: ${NEW} assigned in canvas-15t.txt and claimed; ${OLD} out of patterns/ (canvas folders: ${fs.readdirSync(`${ROOT}/patterns/canvas`).length}); w15-ids.txt ${ids.length} rows; notes 47 to 68 appended to AUTHOR-NOTES.md`);
