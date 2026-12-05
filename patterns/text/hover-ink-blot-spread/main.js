/**
 * Ink blots. Each letter carries a procedurally drawn blob behind it, displaced by an SVG
 * turbulence map so the edge is rough. Hovering a letter spreads the blot with an overshoot
 * while the displacement settles from ragged to firm; leaving dissolves it back into the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'inkling';
const INK = '#1d2440';
const BLOB_RADIUS = 34; // blob radius inside the 160-unit blot viewBox
const SPREAD = 0.6; // seconds the blot takes to spread
const ABSORB = 0.7; // seconds the page takes to drink the ink back
const SETTLED_ROUGH = 26; // displacement scale once the blot has settled
const DISSOLVING_ROUGH = 70; // displacement scale while the blot dissolves
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
word.setAttribute('aria-label', WORD);

// Small deterministic random generator so each letter keeps its own blot shape.
function mulberry(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blobPath(rnd) {
  const n = 14;
  const p1 = rnd() * 6.28;
  const p2 = rnd() * 6.28;
  const p3 = rnd() * 6.28;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const r = BLOB_RADIUS * (1 + 0.3 * Math.sin(2 * th + p1) + 0.16 * Math.sin(3 * th + p2) + 0.09 * Math.sin(5 * th + p3));
    pts.push([Math.cos(th) * r, Math.sin(th) * r]);
  }
  let d = 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = pts[(i + 2) % n];
    const c1 = [a[0] + (b[0] - p0[0]) / 6, a[1] + (b[1] - p0[1]) / 6];
    const c2 = [b[0] - (c[0] - a[0]) / 6, b[1] - (c[1] - a[1]) / 6];
    d += ' C ' + c1[0].toFixed(1) + ' ' + c1[1].toFixed(1) + ' ' + c2[0].toFixed(1) + ' ' + c2[1].toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
  }
  return d + ' Z';
}

function blotSvg(index) {
  const rnd = mulberry(index * 7919 + 13);
  const d = blobPath(rnd);
  const drop = (dist, r) => {
    const a = rnd() * 6.28;
    return '<circle cx="' + (Math.cos(a) * dist).toFixed(1) + '" cy="' + (Math.sin(a) * (dist * 0.8)).toFixed(1) +
      '" r="' + r.toFixed(1) + '" fill="' + INK + '" opacity="0.6"/>';
  };
  return (
    '<svg class="blot" viewBox="-80 -80 160 160" aria-hidden="true">' +
    '<defs><filter id="rough' + index + '" x="-45%" y="-45%" width="190%" height="190%">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="3" seed="' + (index * 17 + 3) + '" result="n"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="n" scale="50"/></filter></defs>' +
    '<g filter="url(#rough' + index + ')">' +
    '<path d="' + d + '" fill="' + INK + '" opacity="0.28" transform="scale(1.28)"/>' +
    '<path d="' + d + '" fill="' + INK + '" opacity="0.92"/>' +
    drop(48, 3.4) +
    drop(56, 2.6) +
    '</g></svg>'
  );
}

const glyphs = [...WORD].map((ch, i) => {
  const glyph = document.createElement('span');
  glyph.className = 'glyph';
  glyph.setAttribute('aria-hidden', 'true');
  const t = document.createElement('span');
  t.textContent = ch;
  glyph.appendChild(t);
  glyph.insertAdjacentHTML('beforeend', blotSvg(i));
  word.appendChild(glyph);
  const blot = glyph.querySelector('.blot');
  const disp = blot.querySelector('feDisplacementMap');
  const state = { s: 0, o: 0, d: 50 };
  const entry = { glyph, blot, disp, state, tl: null };
  apply(entry);
  glyph.addEventListener('pointerenter', () => spread(entry));
  glyph.addEventListener('pointerleave', () => absorb(entry));
  return entry;
});

function apply(entry) {
  const { blot, disp, state } = entry;
  blot.style.opacity = state.o.toFixed(3);
  blot.style.transform = 'translate(-50%, -52%) scale(' + Math.max(0.001, state.s).toFixed(3) + ')';
  disp.setAttribute('scale', state.d.toFixed(1));
}

function spread(entry) {
  if (entry.tl) entry.tl.kill();
  const st = entry.state;
  entry.tl = gsap
    .timeline({ onUpdate: () => apply(entry) })
    .to(st, { o: 1, duration: 0.3, ease: 'power2.out' }, 0)
    .to(st, { s: 1, duration: SPREAD, ease: 'back.out(1.4)' }, 0)
    .to(st, { d: SETTLED_ROUGH, duration: SPREAD + 0.3, ease: 'power2.out' }, 0.05);
}

function absorb(entry) {
  if (entry.tl) entry.tl.kill();
  entry.tl = gsap.timeline({ onUpdate: () => apply(entry) }).to(entry.state, {
    s: 0.1,
    o: 0,
    d: DISSOLVING_ROUGH,
    duration: ABSORB,
    ease: 'power2.in',
  });
}
