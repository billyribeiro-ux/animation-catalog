// Wave 15 tune: the first and the last still were one picture (a full tank both, 0.70% apart).
// The captures now land on flapper lifted with the swirl at full strength, the tank draining with
// the float dropping, and the fill valve running: three water levels, each beat of the brief.
// Each old text must occur exactly once.
import fs from 'node:fs';

const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/cistern-flush-refill-siphon/';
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
    'const FIRST_MS = 1150; // capture 1: button pressed, flapper lifting, swirl starting below\n',
    'const FIRST_MS = 1400; // capture 1: flapper lifted, swirl at full strength, tank still full\n',
  ],
  [
    'const STEP_MS = 2350; // capture 2: siphon draining, float dropped · capture 3: refilled, off\n',
    'const STEP_MS = 1750; // capture 2: siphon draining, float dropping · capture 3: fill valve running\n',
  ],
]);
edit('pattern.json', [
  ['"firstMs": 1150,', '"firstMs": 1400,'],
  ['"stepMs": 2350,', '"stepMs": 1750,'],
  [
    '"description": "Capture 1: button pressed, flapper lifting, swirl starting"',
    '"description": "Capture 1: flapper lifted, swirl at full strength, tank still full"',
  ],
  [
    '"description": "Gap to capture 2 (mid-drain) and capture 3 (refilled, valve off)"',
    '"description": "Gap to capture 2 (mid-drain) and capture 3 (fill valve running)"',
  ],
]);
console.log('cistern tuned: main.js two places, pattern.json four');
