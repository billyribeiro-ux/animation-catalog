// Archery: the brief says the shafts spell the headline, so the page's headline is the word they
// spell; the author's "every shaft a letter" moves into the lede as its standfirst.
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog/patterns/text/archery-volley-strike-spell';
function tune(file, swaps) {
  let s = fs.readFileSync(`${D}/${file}`, 'utf8');
  for (const [a, b] of swaps) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: found ${n} times: ${a.slice(0, 60)}`);
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(`${D}/${file}`, s);
}
tune('index.html', [
  ['<h1>Every shaft<br /><em>a letter</em></h1>', '<h1 class="word"><em>TRUE</em></h1>'],
  ['An end of thirteen arrows leaves the string together and comes back spelling its', 'Every shaft a letter: thirteen arrows leave the string together and land'],
  ['verdict — stroke by stroke, across the gold.', 'spelling the headline — stroke by stroke, across the gold.'],
  ['      h1 em {', '      h1.word {\n        font-size: clamp(3.2rem, 8.4vw, 7rem);\n        line-height: 1;\n      }\n      h1 em {'],
]);
tune('pattern.json', [
  ['until the stuck arrows spell the word TRUE across the gold.', "until the stuck arrows spell the page's headline, TRUE, across the gold."],
]);
JSON.parse(fs.readFileSync(`${D}/pattern.json`, 'utf8'));
console.log('archery copy tuned: index.html four places, pattern.json one; json ok');
