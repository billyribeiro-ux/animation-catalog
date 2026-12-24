// Tries variants of the cross-document stylesheet under the gate's request interception and
// reports which ones let the navigation transition run.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const CSS = '/Users/billyribeiro/clones/animation-catalog/patterns/transition/cross-document/style.css';
const base = fs.readFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/cross-document-style.v1.css', 'utf8');
const cut = (text, piece) => {
  if (!text.includes(piece)) throw new Error(`piece not found: ${piece.slice(0, 60)}`);
  return text.replace(piece, '');
};
const variants = {
  'as written': base,
  'no display:none on old(title)': cut(base, `::view-transition-old(title) {\n  display: none;\n}\n`),
  'no animation:none on new(title)': cut(base, `::view-transition-new(title) {\n  animation: none;\n  opacity: 1;\n}\n`),
  'no group duration': cut(base, `::view-transition-group(hero),
::view-transition-group(title) {
  animation-duration: 0.9s;
}
`),
  'old(title) visibility:hidden': base.replace(`::view-transition-old(title) {\n  display: none;\n}`, `::view-transition-old(title) {\n  animation: none;\n  visibility: hidden;\n}`),
  'old(title) opacity 0': base.replace(`::view-transition-old(title) {\n  display: none;\n}`, `::view-transition-old(title) {\n  animation: none;\n  opacity: 0;\n}`),
};
for (const [name, css] of Object.entries(variants)) {
  if (process.argv[2] && !name.includes(process.argv[2])) continue;
  fs.writeFileSync(CSS, css);
  const runs = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    let out = '';
    try {
      out = execFileSync('node', ['/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/seq.mjs', 'transition.cross-document', '1', '0', 'click', '--pre=route'], { encoding: 'utf8' });
    } catch (error) {
      out = `${error.stdout ?? ''}${error.stderr ?? ''}`;
    }
    runs.push(/pageerror/.test(out) ? 'aborts' : 'runs');
  }
  console.log(`${name.padEnd(36)} ${runs.join(' ')}`);
}
fs.writeFileSync(CSS, base);
