// Wave 15 tune: the middle still caught one arrow landed (01/13) beside two more whose tips were
// already on the face, so the chip and the drawing could be read two apart. The captures now land
// on the bare target, the first six arrows in flight with none landed, and the finished word just
// after the last thud.
// Each old text must occur exactly once.
import fs from 'node:fs';

const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/text/archery-volley-strike-spell/';
const edit = (name, pairs) => {
  let text = fs.readFileSync(`${DIR}${name}`, 'utf8');
  for (const [a, b] of pairs) {
    const hits = text.split(a).length - 1;
    if (hits !== 1) throw new Error(`${name}: ${hits} hits for: ${a.slice(0, 60)}`);
    text = text.replace(a, () => b);
  }
  fs.writeFileSync(`${DIR}${name}`, text);
};

edit('pattern.json', [
  ['"firstMs": 1200,', '"firstMs": 900,'],
  ['"stepMs": 1400,', '"stepMs": 1500,'],
]);
console.log('archery tuned: pattern.json two');
