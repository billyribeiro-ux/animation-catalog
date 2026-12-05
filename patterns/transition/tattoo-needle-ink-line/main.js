/**
 * Tattoo needle ink line. On click a skin-toned ground presses over the old page; the new
 * page's headline is inked onto it line by line — a buzzing needle riding each pass, a wet
 * sheen drying behind it, a wipe-smudge between lines — then the skin relaxes into the full
 * paper page around the finished linework. Second click wipes the ink and lifts the skin.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SKIN_IN = 0.28;    // seconds for the skin ground to press over the old page
const LINE1_AT = 0.36;   // seconds, the needle starts on line one
const LINE_DUR = 0.27;   // seconds to ink one line
const WIPE_AT = 0.62;    // seconds, the smudge wipe between lines
const WIPE_DUR = 0.16;   // seconds for the wipe to sweep
const LINE2_AT = 0.72;   // seconds, the needle starts on line two
const RELAX_AT = 0.94;   // seconds, the skin relaxes into paper
const RELAX_DUR = 0.3;   // seconds for the relax
const SKIN_PARK = -103;  // yPercent where the skin rests off-screen above
// ---------------------------------------------------------------------------------------------

const skin = document.querySelector('[data-skin]');
const tattoo = document.querySelector('.tattoo');
const noise = document.querySelector('[data-noise]');
const paper = document.querySelector('[data-paper]');
const viewA = document.querySelector('[data-view-a]');
const kicker = document.querySelector('[data-kicker]');
const under = document.querySelector('[data-under]');
const wipe = document.querySelector('[data-wipe]');
const needle = document.querySelector('[data-needle]');
const lines = [...document.querySelectorAll('[data-line]')];
const fills = lines.map((line) => line.querySelector('.fill'));
const glosses = lines.map((line) => line.querySelector('.gloss'));
const button = document.querySelector('[data-action]');

const KICKER_INK = 'Now inking';
const KICKER_DONE = 'Blackline · walk-ins daily';

gsap.set(skin, { yPercent: SKIN_PARK });

let busy = false;
let forward = true;

function measure(line) {
  const rect = line.getBoundingClientRect();
  return { w: rect.width || 1, x0: rect.left, top: rect.top + rect.height * 0.55 - 44 };
}

function inkTween(tl, index, at, geo) {
  const proxy = { e: 0 };
  tl.to(
    proxy,
    {
      e: 1,
      duration: LINE_DUR,
      ease: 'power1.inOut',
      onUpdate() {
        const x = proxy.e * geo.w;
        fills[index].style.width = (proxy.e * 100).toFixed(2) + '%';
        glosses[index].style.transform = `translate(${(x - 23).toFixed(1)}px, 0)`;
        needle.style.transform = `translate(${(geo.x0 + x - 1).toFixed(1)}px, 0)`;
      },
    },
    at,
  );
}

function forwardPass() {
  const geos = lines.map((line) => measure(line));
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = 'Wipe it and go back';
    },
  });
  tl.set(skin, { autoAlpha: 1 }, 0);
  tl.fromTo(skin, { yPercent: SKIN_PARK }, { yPercent: 0, duration: SKIN_IN, ease: 'power3.out' }, 0);
  tl.set(viewA, { autoAlpha: 0 }, 0.3);
  tl.set(tattoo, { autoAlpha: 1 }, 0.32);
  tl.set(kicker, { autoAlpha: 1 }, 0.34);
  tl.set(needle, { autoAlpha: 1, top: geos[0].top, y: 0 }, LINE1_AT - 0.02);
  inkTween(tl, 0, LINE1_AT, geos[0]);
  tl.to(glosses[0], { opacity: 0, duration: 0.16 }, WIPE_AT);
  tl.fromTo(wipe, { autoAlpha: 0.9, yPercent: -45 }, { yPercent: 130, duration: WIPE_DUR, ease: 'power1.in' }, WIPE_AT);
  tl.set(wipe, { autoAlpha: 0 }, WIPE_AT + WIPE_DUR + 0.01);
  tl.set(needle, { top: geos[1].top }, LINE2_AT - 0.02);
  inkTween(tl, 1, LINE2_AT, geos[1]);
  tl.to(glosses[1], { opacity: 0, duration: 0.16 }, LINE2_AT + LINE_DUR);
  tl.to(needle, { autoAlpha: 0, y: -18, duration: 0.14, ease: 'power2.in' }, LINE2_AT + LINE_DUR);
  tl.to(paper, { opacity: 1, duration: RELAX_DUR, ease: 'power2.inOut' }, RELAX_AT);
  tl.to(noise, { opacity: 0.08, duration: RELAX_DUR }, RELAX_AT);
  tl.set(under, { autoAlpha: 1 }, 0.98);
  tl.fromTo(under, { y: 16 }, { y: 0, duration: 0.26, ease: 'power2.out' }, 0.98);
  tl.call(() => {
    kicker.textContent = KICKER_DONE;
  }, null, 1.0);
}

function backPass() {
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = 'Ink the next page';
      gsap.set(needle, { clearProps: 'transform' });
    },
  });
  tl.set(paper, { opacity: 0 }, 0);
  tl.to(under, { autoAlpha: 0, y: 10, duration: 0.16, ease: 'power2.in' }, 0);
  tl.to(noise, { opacity: 0.22, duration: 0.2 }, 0);
  tl.to(fills, { width: 0, duration: 0.2, ease: 'power2.in' }, 0.08);
  tl.to(glosses, { opacity: 0, duration: 0.15 }, 0);
  tl.call(() => {
    kicker.textContent = KICKER_INK;
  }, null, 0.1);
  tl.to(kicker, { autoAlpha: 0, duration: 0.15 }, 0.16);
  tl.to(needle, { autoAlpha: 0, duration: 0.12 }, 0.08);
  tl.to(skin, { yPercent: SKIN_PARK, duration: 0.32, ease: 'power3.in' }, 0.32);
  tl.set(skin, { autoAlpha: 0 }, 0.68);
  tl.set(viewA, { autoAlpha: 1 }, 0.68);
  tl.set(tattoo, { autoAlpha: 0 }, 0.7);
}

button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  if (forward) forwardPass();
  else backPass();
});
