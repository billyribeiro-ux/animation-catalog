// Id files for the independent eye review of a wave: the `- `id` — brief` lines of assignment
// files, minus ids named after --skip, split into files of at most 15 ids.
//   node reviewids5.mjs <tag> <assignment file>[,<assignment file>...] [--skip <id>[,<id>...]]
// Assignment files are relative to the stage 3 work folder. Writes review-ids-<tag>-<n>.txt next to
// it and prints them with their line counts; warns when --skip names an id that is in none of the
// files, so a typo cannot pass a row silently.
import fs from 'node:fs';
import path from 'node:path';

const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const positional = [];
let skip = [];
for (let at = 0; at < args.length; at++) {
  if (args[at] === '--skip') {
    skip = (args[at + 1] ?? '').split(',').filter(Boolean);
    at++;
  } else if (!args[at].startsWith('--')) positional.push(args[at]);
}
const [tag, fileArg] = positional;
if (!tag || !fileArg) throw new Error('usage: node reviewids5.mjs <tag> <assignment file>[,<assignment file>...] [--skip <id>[,<id>...]]');
const idOf = (line) => line.match(/^- `([a-z0-9.-]+)`/)?.[1];
const all = fileArg.split(',').flatMap((file) => fs.readFileSync(path.resolve(DIR, file), 'utf8').split('\n').filter((line) => idOf(line)));
for (const id of skip) if (!all.some((line) => idOf(line) === id)) console.log(`warning: --skip names ${id}, which is in none of the files`);
const lines = all.filter((line) => !skip.includes(idOf(line)));
const per = 15;
for (let at = 0; at < lines.length; at += per) {
  const name = `review-ids-${tag}-${Math.floor(at / per) + 1}.txt`;
  fs.writeFileSync(path.join(DIR, name), `${lines.slice(at, at + per).join('\n')}\n`);
  console.log(`${name}  ${Math.min(per, lines.length - at)} ids`);
}
