// Crab, after the fixer's round: landed sand grains were drawn after the crab, so they lay
// across its shell. Grains on the ground now go under the crab; airborne grains still fly in front.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/crab-sidestep-claws/main.js';
let s = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 60)}`);
  s = s.replace(a, b);
};
swap(
  "  for (const g of grains) {\n    if (g.age < 0) continue; // second wave not launched yet\n    // landed grains keep lying where they fell: the kick leaves its residue\n    ctx.fillStyle = 'rgba(84, 50, 28, 0.9)';\n    ctx.beginPath();\n    ctx.arc(g.x, g.y, 5 * SCALE, 0, Math.PI * 2);\n    ctx.fill();\n  }\n}\n",
  "  for (const g of grains) {\n    if (g.age < 0 || g.settled) continue; // second wave not launched yet; landed grains go under the crab\n    ctx.fillStyle = 'rgba(84, 50, 28, 0.9)';\n    ctx.beginPath();\n    ctx.arc(g.x, g.y, 5 * SCALE, 0, Math.PI * 2);\n    ctx.fill();\n  }\n}\n\nfunction drawLandedGrains() {\n  // landed grains keep lying where they fell, on the sand under the crab: the kick leaves its residue\n  ctx.fillStyle = 'rgba(84, 50, 28, 0.9)';\n  for (const g of grains) {\n    if (g.age < 0 || !g.settled) continue;\n    ctx.beginPath();\n    ctx.arc(g.x, g.y, 5 * SCALE, 0, Math.PI * 2);\n    ctx.fill();\n  }\n}\n"
);
swap('  drawStreaks();\n  drawCrab(t);\n  drawParticles();', '  drawStreaks();\n  drawLandedGrains();\n  drawCrab(t);\n  drawParticles();');
fs.writeFileSync(FILE, s);
console.log('crab tuned');
