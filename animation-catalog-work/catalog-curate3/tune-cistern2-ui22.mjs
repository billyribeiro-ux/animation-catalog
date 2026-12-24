// Wave 15 tune, second round: the reader wanted the last still settled (STANDING, valve off), and
// the first still must then be flush in action rather than the resting picture: the button is
// still held down, the flapper is fully lifted, the swirl is at full strength and the water
// already falls into the bowl. Captures: flush start, tank drained, refilled and off.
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
    '    : t < PRESS_AT + 0.33 ? 1 - easeIO((t - PRESS_AT - 0.13) / 0.2)\n',
    '    : t < PRESS_AT + 0.52 ? 1\n' +
      '    : t < PRESS_AT + 0.72 ? 1 - easeIO((t - PRESS_AT - 0.52) / 0.2)\n',
  ],
  [
    '  const draining = t >= DRAIN_AT && t < SEAL_AT;\n',
    '  const draining = t >= SWIRL_AT && t < SEAL_AT; // water falls into the bowl from the first swirl\n',
  ],
  [
    'const FIRST_MS = 1400; // capture 1: flapper lifted, swirl at full strength, tank still full\n',
    'const FIRST_MS = 1400; // capture 1: button held, flapper lifted, swirl at full strength\n',
  ],
  [
    'const STEP_MS = 1750; // capture 2: siphon draining, float dropping · capture 3: fill valve running\n',
    'const STEP_MS = 2125; // capture 2: siphon draining, float dropped · capture 3: refilled, valve off\n',
  ],
]);
edit('pattern.json', [
  ['"stepMs": 1750,', '"stepMs": 2125,'],
  [
    '"description": "Capture 1: flapper lifted, swirl at full strength, tank still full"',
    '"description": "Capture 1: button held down, flapper lifted, swirl at full strength"',
  ],
  [
    '"description": "Gap to capture 2 (mid-drain) and capture 3 (fill valve running)"',
    '"description": "Gap to capture 2 (the tank drained) and capture 3 (refilled, valve off)"',
  ],
]);
console.log('cistern tuned again: main.js four places, pattern.json three');
