import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/maypole-braider-carriages/main.js';
const swap = (a, b) => {
  const t = fs.readFileSync(FILE, 'utf8');
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a.slice(0, 50)}`);
  fs.writeFileSync(FILE, t.replace(a, () => b));
};
// the horn gears read as toothed wheels on the dark plate: light teeth, wider and taller, a darker face
swap('const GEAR_TOOTH = 11 * (Math.PI / 180); // tooth half-width at the tip', 'const GEAR_TOOTH = 16 * (Math.PI / 180); // tooth half-width at the tip');
swap('const GEAR_FOOT = 15 * (Math.PI / 180); // tooth half-width at the root', 'const GEAR_FOOT = 19 * (Math.PI / 180); // tooth half-width at the root');
swap('    const ro = GEAR_R + 8;', '    const ro = GEAR_R + 13;');
swap(`    ctx.fillStyle = '#3f464e';
    ctx.fill();
    ctx.strokeStyle = '#262b31';
    ctx.lineWidth = 2;
    ctx.stroke();`, `    ctx.fillStyle = '#8b96a3';
    ctx.fill();
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 2;
    ctx.stroke();`);
swap(`    // dark rim band the teeth stand out from, then the face ring
    ctx.strokeStyle = '#23282e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(G.x, G.y, GEAR_R - 5, (GEAR_R - 5) * GEAR_E, 0, 0, Math.PI * 2);
    ctx.stroke();`, `    // the wheel's face, then the dark rim band the teeth stand out from
    ctx.fillStyle = '#566069';
    ctx.beginPath();
    ctx.ellipse(G.x, G.y, GEAR_R - 5, (GEAR_R - 5) * GEAR_E, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#23282e';
    ctx.lineWidth = 5;
    ctx.stroke();`);
console.log('maypole tuned: light, wider teeth and a darker face on the horn gears');
