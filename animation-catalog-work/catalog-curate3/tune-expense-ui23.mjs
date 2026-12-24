// Wave 15 tune: the middle still caught the margin mid-count (AIRFARE 114.80 beside a receipt for
// 118.00, FILED 139.30 for three receipts). Each tally line now counts quickly as its receipt
// lands, and the captures land on three receipts fully tallied.
// Each old text must occur exactly once.
import fs from 'node:fs';

const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/expense-report-receipts-taped/';
const edit = (name, pairs) => {
  let text = fs.readFileSync(`${DIR}${name}`, 'utf8');
  for (const [a, b] of pairs) {
    const hits = text.split(a).length - 1;
    if (hits !== 1) throw new Error(`${name}: ${hits} hits for: ${a.slice(0, 60)}`);
    text = text.replace(a, () => b);
  }
  fs.writeFileSync(`${DIR}${name}`, text);
};

edit('main.js', [
  [
    '    const pl = clamp01((t - land(i) - 0.2) / 0.3);\n',
    '    const pl = clamp01((t - land(i) - 0.04) / 0.14); // counted up before the next receipt lands\n',
  ],
]);
edit('pattern.json', [
  ['"stepMs": 1500,', '"stepMs": 1670,'],
]);
console.log('expense tuned: main.js one place, pattern.json one');
