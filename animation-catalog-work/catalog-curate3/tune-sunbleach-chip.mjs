// Wave 14: the poster's chip counts the summer's sun hours (210, 468, 860); it says so, since
// 860 hours is more than a month holds.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/text/sun-bleach-fade-poster/';
for (const [name, a, b] of [
  ['main.js', '`${month} · ${hours} SUN HOURS`', '`${month} · ${hours} SUN HOURS SO FAR`'],
  ['index.html', 'JUNE · 210 SUN HOURS<', 'JUNE · 210 SUN HOURS SO FAR<'],
]) {
  let text = fs.readFileSync(DIR + name, 'utf8');
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits in ${name}`);
  fs.writeFileSync(DIR + name, text.replace(a, () => b));
}
console.log('sun-bleach chip tuned: two files');
