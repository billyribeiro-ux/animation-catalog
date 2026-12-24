// Wave 14 tune: (1) the far pines and the tower peeked into the opening before the slide, because
// each layer starts at a fraction of its own width; every layer is now hidden until its slot's turn
// and hides again as it returns on the strike. (2) The bare-stage copy left at 0.3 s and the
// assembled copy arrived at 1.45 s, so the middle still (about 1.04 s) had an empty copy column;
// the first copy now stays through the slide, since its lede describes it.
//   node tune-toy-theatre.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/transition/toy-theatre-cutout-slots/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = text.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('const A_OUT = 0.3; // seconds when the bare-stage copy leaves',
     'const A_OUT = 1.15; // seconds when the bare-stage copy leaves: it stays through the slide, so the middle still keeps its copy');
swap('layers.forEach((l) => gsap.set(l.el, { xPercent: l.from }));',
     'layers.forEach((l) => gsap.set(l.el, { xPercent: l.from, autoAlpha: 0 })); // hidden until its slot turns');
swap([
  'layers.forEach((l, i) => {',
  '  fwd.fromTo(',
  '    l.el,',
  '    { xPercent: l.from },',
  '    { xPercent: 0, duration: SLOT_RUN, ease: \'power2.inOut\' },',
  '    SET_START + i * SET_STEP,',
  '  );',
  '});',
].join('\n'), [
  'layers.forEach((l, i) => {',
  '  fwd.set(l.el, { autoAlpha: 1 }, SET_START + i * SET_STEP);',
  '  fwd.fromTo(',
  '    l.el,',
  '    { xPercent: l.from },',
  '    { xPercent: 0, duration: SLOT_RUN, ease: \'power2.inOut\' },',
  '    SET_START + i * SET_STEP,',
  '  );',
  '});',
].join('\n'));
swap("  rev.to(l.el, { xPercent: l.from, duration: 0.5, ease: 'power2.in' }, 0.15 + i * EXIT_STEP);",
     "  rev.to(l.el, { xPercent: l.from, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0.15 + i * EXIT_STEP);");
fs.writeFileSync(FILE, text);
console.log('toy theatre tuned');
