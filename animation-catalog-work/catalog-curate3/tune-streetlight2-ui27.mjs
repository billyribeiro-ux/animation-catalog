// Streetlight, second tune: the bright strike bloomed at nearly full size (LAMP 075%), so the
// strike still and the amber flood still were one composition in two colours. A sputtering strike
// is dimmer than the steady arc: the strike's ceiling and floor come down, so the flood grows.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/streetlight-dusk-flicker-on/main.js';
let s = fs.readFileSync(FILE, 'utf8');
const a = '  if (t < S2_END) return { i: burst((t - GAP_END) / (S2_END - GAP_END), 1, 0.8), warm: 0.26 };';
const n = s.split(a).length - 1;
if (n !== 1) throw new Error(`expected once, found ${n}`);
s = s.replace(a, '  if (t < S2_END) return { i: burst((t - GAP_END) / (S2_END - GAP_END), 0.9, 0.7), warm: 0.26 }; // a sputtering strike is dimmer than the steady arc, so the flood still grows');
fs.writeFileSync(FILE, s);
console.log('streetlight strike dimmed');
