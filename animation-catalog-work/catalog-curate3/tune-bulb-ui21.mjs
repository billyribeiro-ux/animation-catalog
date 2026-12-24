// Wave 15 tune: the bulb's push-in and quarter-turn are moved earlier, so the still taken about
// a second after the click lands in the middle of the twist (pins half along their channels,
// the seam and the rating mark swung); the filament is drawn as three broad coils between its posts.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/bulb-bayonet-twist-glow/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap('const RISE = [0.95, 1.45]; //', 'const RISE = [0.85, 1.25]; //');
swap('const TWIST = [1.5, 2.35]; //', 'const TWIST = [1.25, 1.9]; //');
swap('const IGNITE = 2.35; //', 'const IGNITE = 1.9; //');
swap('const WARM = [2.35, 3.05]; //', 'const WARM = [1.9, 2.6]; //');
swap('  const coils = 11;\n', '  const coils = 24;\n');
swap(
  'const xx = cx + Math.sin((i / coils) * Math.PI * 11) * 13 * u;',
  'const xx = cx + Math.cos((i / coils) * Math.PI * 6) * 12 * u;'
);

fs.writeFileSync(FILE, text);
console.log('bulb tuned: six places');
