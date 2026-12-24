// Wave 15 tune: the kicker broke GLACIER PASS across two lines; it now stays on one line.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/handbrake-ratchet-click-warn/index.html';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap(
  "        letter-spacing: 0.24em;\n        text-transform: uppercase;\n        color: #9c8f80;\n",
  "        letter-spacing: 0.24em;\n        text-transform: uppercase;\n        white-space: nowrap;\n        color: #9c8f80;\n"
);

fs.writeFileSync(FILE, text);
console.log('handbrake tuned: one place');
