// Wave 15 tune: the fan's keys travel quickly and the blades ramp as the pressed key lands; the
// readout names the pressed key from the press, so no still shows a popped-out key's name.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/fan-key-pushbutton-interlock/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap('const KEY_SINK = 1.8; //', 'const KEY_SINK = 0.5; //');
swap('const BAR_SLIDE = 0.9; //', 'const BAR_SLIDE = 0.5; //');
swap('const SPEED_RAMP = 1.6; //', 'const SPEED_RAMP = 1.3; //');
swap("ease: 'power2.inOut' }, 0.15);", "ease: 'power2.inOut' }, 0.4);");
swap(
  `  let best = engaged;
  let bestY = -1;
  for (const k of Object.keys(caps)) {
    const y = Number(gsap.getProperty(caps[k], 'y')) || 0;
    if (y > bestY) {
      bestY = y;
      best = k;
    }
  }
`,
  `  const best = engaged; // the readout names the key pressed, from the press, while the keys travel
`
);

fs.writeFileSync(FILE, text);
console.log('fan tuned: five places');
