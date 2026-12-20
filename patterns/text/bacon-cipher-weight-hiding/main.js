/**
 * Bacon's biliteral cipher, told in type weights. An innocent paragraph opens the
 * folio; a legend chip steps face to face through its first twenty letters, tagging
 * the heavier forms with a gold dot, and every fifth group settles a letter into the
 * decode rail. When the rail reads the hidden word, the cover headline fades out and
 * the word ignites gold in its place. Everything is keyed to the tunables below.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PARAGRAPH =
  'The old lighthouse keeps its vigil over the sound, though no keeper has climbed its stairs for years. The armory ledger lists what the tide returned, and the margin still reads, in a hand no one recognizes: weighed, and not found wanting.';
const CODED = 20; // faces the legend reads
const GROUPS = [
  { letter: 'G', bits: 'aabba' },
  { letter: 'O', bits: 'abbab' },
  { letter: 'L', bits: 'ababb' },
  { letter: 'D', bits: 'aaabb' },
];
const SWEEP_AT = 1.25; // s the legend enters the first face
const STEP = 0.06; // s between faces the legend visits
const TAG_LAG = 0.02; // s after the legend passes, a heavy face is tagged
const DECODE_LAG = 0.18; // s after a group's last face, its letter settles
const COVER_OUT_AT = 2.78; // s the cover headline starts to leave
const GOLD_IN_AT = 3.0; // s the hidden headline enters
const IGNITE_AT = 3.05; // s the ignition glow starts to bloom
const HOLD_END = 4.8; // s the gold state holds before the loop turns over
const FADE_LOOP = 0.45; // s of crossfade between runs
const HEAVY_INK = '#372e1f';
const GOLD_SHADOW = '0 0 22px rgba(240, 197, 92, 0.6), 0 0 52px rgba(240, 197, 92, 0.3)';
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const bodyEl = document.querySelector('[data-body]');
const cover = document.querySelector('[data-cover]');
const gold = document.querySelector('[data-gold]');
const bloom = document.querySelector('[data-bloom]');
const chip = document.querySelector('[data-chip]');
const formEl = document.querySelector('[data-form]');
const tiles = [...document.querySelectorAll('[data-tile]')];
const fadeWrap = document.querySelector('.fade');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let faces = [];
let timeline = null;
let generation = 0;

/* The paragraph is innocent text; only its first twenty letters are wrapped, and the
   biliteral pattern decides which of them are set a step heavier. */
function buildParagraph() {
  let letterIndex = 0;
  const frag = document.createDocumentFragment();
  for (const ch of PARAGRAPH) {
    if (/[a-zA-Z]/.test(ch)) {
      letterIndex += 1;
      if (letterIndex <= CODED) {
        const gi = Math.floor((letterIndex - 1) / 5);
        const oi = (letterIndex - 1) % 5;
        const span = document.createElement('span');
        span.className = 'ltr';
        span.textContent = ch;
        if (GROUPS[gi].bits[oi] === 'b') {
          const dot = document.createElement('span');
          dot.className = 'dot';
          span.appendChild(dot);
        }
        frag.appendChild(span);
        continue;
      }
    }
    frag.appendChild(document.createTextNode(ch));
  }
  bodyEl.appendChild(frag);
  faces = [...bodyEl.querySelectorAll('.ltr')];
}

function resetVisual() {
  faces.forEach((face) => {
    gsap.set(face, { clearProps: 'fontWeight,color' });
    const dot = face.querySelector('.dot');
    if (dot) gsap.set(dot, { autoAlpha: 0, scale: 0.3 });
  });
  tiles.forEach((tile) => {
    tile.textContent = '·';
    tile.classList.remove('lit', 'blaze');
    gsap.set(tile, { scale: 1 });
  });
  gsap.set(cover, { autoAlpha: 1, y: 0 });
  gsap.set(gold, { autoAlpha: 0, y: 16, textShadow: '0 0 0 rgba(240, 197, 92, 0)' });
  gsap.set(bloom, { autoAlpha: 0 });
  gsap.set(chip, { autoAlpha: 0 });
  formEl.textContent = 'a';
}

function start() {
  if (timeline) timeline.kill();
  const gen = generation;
  resetVisual();

  // The chip travels above the opening line, its stem pointing down at the current face.
  const sheetBox = sheet.getBoundingClientRect();
  const points = faces.map((face) => {
    const box = face.getBoundingClientRect();
    return { x: box.left - sheetBox.left + box.width / 2, y: box.top - sheetBox.top - 16 };
  });
  gsap.set(chip, { x: points[0].x, y: points[0].y });

  const tl = gsap.timeline({ onComplete: () => { if (gen === generation) start(); } });

  tl.fromTo(chip, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08, ease: 'power1.out' }, SWEEP_AT - 0.04);

  faces.forEach((face, g) => {
    const at = SWEEP_AT + STEP * g;
    if (g > 0) tl.to(chip, { x: points[g].x, y: points[g].y, duration: 0.055, ease: 'power1.out' }, at - 0.055);
    const gi = Math.floor(g / 5);
    const oi = g % 5;
    const form = GROUPS[gi].bits[oi];
    tl.call(() => { formEl.textContent = form; }, null, at);
    if (form === 'b') {
      tl.to(face, { fontWeight: 700, color: HEAVY_INK, duration: 0.18, ease: 'power1.out' }, at + TAG_LAG);
      tl.fromTo(
        face.querySelector('.dot'),
        { autoAlpha: 0, scale: 0.3 },
        { autoAlpha: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' },
        at + TAG_LAG
      );
    }
    if (oi === 4) {
      const tile = tiles[gi];
      const dAt = at + DECODE_LAG;
      tl.call(() => {
        tile.textContent = GROUPS[gi].letter;
        tile.classList.add('lit');
      }, null, dAt);
      tl.fromTo(tile, { scale: 1 }, { scale: 1.16, duration: 0.1, ease: 'power2.out' }, dAt);
      tl.to(tile, { scale: 1, duration: 0.18, ease: 'power2.inOut' }, dAt + 0.1);
    }
  });

  tl.to(chip, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, SWEEP_AT + STEP * (CODED - 1) + 0.14);

  tl.to(cover, { autoAlpha: 0, y: -14, duration: 0.2, ease: 'power2.in' }, COVER_OUT_AT);
  tl.fromTo(gold, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, GOLD_IN_AT);
  tl.fromTo(bloom, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, IGNITE_AT);
  tl.fromTo(
    gold,
    { textShadow: '0 0 0 rgba(240, 197, 92, 0)' },
    { textShadow: GOLD_SHADOW, duration: 0.55, ease: 'power2.out' },
    IGNITE_AT
  );
  tl.call(() => tiles.forEach((tile) => tile.classList.add('blaze')), null, IGNITE_AT + 0.3);

  const fadeAt = IGNITE_AT + 0.6 + HOLD_END;
  tl.to(fadeWrap, { autoAlpha: 0, duration: FADE_LOOP, ease: 'power1.inOut' }, fadeAt);
  tl.add(() => { if (gen !== generation) return; resetVisual(); }, fadeAt + FADE_LOOP);
  tl.to(fadeWrap, { autoAlpha: 1, duration: FADE_LOOP, ease: 'power1.out' }, fadeAt + FADE_LOOP + 0.05);

  timeline = tl;
}

buildParagraph();

if (!reduced) {
  document.fonts.ready.then(() => start());
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (reduced) return;
    generation += 1;
    start();
  }, 180);
});
