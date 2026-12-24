// Wave 14: the viewing cone on the desk travels with the viewer's corridor (it was pinned to the screen's centre).
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/privacy-filter-viewing-cone/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('  // viewing cone projected on the desk\n', '  // viewing cone projected on the desk: it travels with the viewer\n');
swap(`  ctx.moveTo(screenCX - wb, sBot);
  ctx.lineTo(screenCX + wb, sBot);
  ctx.lineTo(screenCX + spread, eyeY);
  ctx.lineTo(screenCX - spread, eyeY);`, `  ctx.moveTo(corridorX - wb, sBot);
  ctx.lineTo(corridorX + wb, sBot);
  ctx.lineTo(corridorX + spread, eyeY);
  ctx.lineTo(corridorX - spread, eyeY);`);
swap(`  ctx.moveTo(screenCX - wb, sBot);
  ctx.lineTo(screenCX - spread, eyeY);
  ctx.moveTo(screenCX + wb, sBot);
  ctx.lineTo(screenCX + spread, eyeY);`, `  ctx.moveTo(corridorX - wb, sBot);
  ctx.lineTo(corridorX - spread, eyeY);
  ctx.moveTo(corridorX + wb, sBot);
  ctx.lineTo(corridorX + spread, eyeY);`);
swap('  ctx.arc(screenCX, eyeY - 4, 3, 0, Math.PI * 2);', '  ctx.arc(corridorX, eyeY - 4, 3, 0, Math.PI * 2);');
fs.writeFileSync(FILE, text);
console.log('privacy cone tuned: four swaps');
