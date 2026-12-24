import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/maple-sap-tap-evaporate/';
const swap = (file, a, b) => {
  const t = fs.readFileSync(DIR + file, 'utf8');
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a}`);
  fs.writeFileSync(DIR + file, t.replace(a, () => b));
};
swap('main.js', `ctx.font = '700 21px "Mona Sans Var", sans-serif';`, `ctx.font = '700 18px "Mona Sans Var", sans-serif';`);
swap('main.js', 'ctx.arc(-79, 0, 3, 0, Math.PI * 2);', 'ctx.arc(-81, 0, 3, 0, Math.PI * 2);');
swap('main.js', 'ctx.arc(79, 0, 3, 0, Math.PI * 2);', 'ctx.arc(81, 0, 3, 0, Math.PI * 2);');
console.log('maple tuned again: wordmark 18 px, screws at 81');
