// Wave 15 tune: the mesostic's stills are taken at 1.0, 2.8 and 4.6 s and its branches snap in
// more slowly, so the middle still shows half the branches (three of six) instead of four.
// Each old text must occur exactly once.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/text/mesostic-spine-columns/';
const edit = (file, pairs) => {
  let text = fs.readFileSync(DIR + file, 'utf8');
  for (const [a, b] of pairs) {
    const hits = text.split(a).length - 1;
    if (hits !== 1) throw new Error(`${file}: ${hits} hits for: ${a.slice(0, 60)}`);
    text = text.replace(a, () => b);
  }
  fs.writeFileSync(DIR + file, text);
};
edit('main.js', [
  ['const BRANCH_START = 1.1; //', 'const BRANCH_START = 1.3; //'],
  ['const BRANCH_STEP = 0.38; //', 'const BRANCH_STEP = 0.56; //'],
]);
edit('pattern.json', [['"stepMs": 1400,', '"stepMs": 1800,']]);
console.log('mesostic tuned: three places');
