// Wave 14: the kicker orphaned ONE on its second line and the centre word spilled past its diamond.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/text/cootiecatcher-fold-flip-word/';
for (const [name, a, b] of [
  ['index.html', '<p class="kick">Paper fortunes · fold four, choose one</p>', '<p class="kick">Paper fortunes · fold four, <span style="white-space: nowrap">choose one</span></p>'],
  ['main.js', 'ctx.font = `700 ${Math.round(Math.max(20, R * 0.27))}px Inter, san', 'ctx.font = `700 ${Math.round(Math.max(20, R * 0.225))}px Inter, san'],
]) {
  let text = fs.readFileSync(DIR + name, 'utf8');
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits in ${name}`);
  fs.writeFileSync(DIR + name, text.replace(a, () => b));
}
console.log('cootie copy tuned: two files');
