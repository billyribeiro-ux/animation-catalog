// Rename the five pointer ids the wave 2 files were given with three parts to the catalog's
// two-part form, in backlog.json and reports/claims.json. Idempotent.
import fs from 'node:fs';
const CAT = '/Users/billyribeiro/clones/animation-catalog';
const NAMES = ['tensile-specimen-neck', 'cuttlefish-chromatophore-wave', 'tensegrity-float-lift', 'tide-predictor-crank', 'eddy-pipe-brake'];
const fix = (id) => {
  const m = id.match(/^pointer\.(drag|hover|click)\.([a-z0-9-]+)$/);
  return m && NAMES.includes(m[2]) ? `pointer.${m[2]}` : null;
};
for (const rel of ['backlog.json', 'reports/claims.json']) {
  const file = `${CAT}/${rel}`;
  const text = fs.readFileSync(file, 'utf8');
  const j = JSON.parse(text);
  let n = 0;
  const walk = (o) => {
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (o && typeof o === 'object') {
      if (typeof o.id === 'string') { const f = fix(o.id); if (f) { o.id = f; n += 1; } }
      for (const k of Object.keys(o)) { const f = fix(k); if (f) { o[f] = o[k]; delete o[k]; n += 1; } }
      Object.values(o).forEach(walk);
    }
  };
  walk(j);
  fs.writeFileSync(file, JSON.stringify(j, null, 2) + (text.endsWith('\n') ? '\n' : ''));
  console.log(`${rel}: ${n} ids renamed`);
}
