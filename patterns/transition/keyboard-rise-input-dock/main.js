/**
 * Keyboard rise, input dock transition.
 *
 * The on-screen keyboard drives the whole pass. On continue, the dark deck slides up while
 * its key rows cascade in a stagger with a back-out click stop each; the input chip rides
 * the deck's top edge into dock while the form field behind ghosts out. Code glyphs then
 * pop into the docked chip one by one, each flashing its key on the deck. On accept the
 * deck retracts and the next form step fades up to fill the page. 'Start over' resets the
 * form so the pass can be replayed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE_AT = 0.1; // seconds after the click when the deck starts to rise
const RISE_SECONDS = 0.55; // seconds the deck takes to dock
const ROW_STAGGER = 0.06; // seconds between rows on the way up
const TYPE_AT = 0.68; // seconds when the first glyph pops into the docked chip
const CHAR_STEP = 0.11; // seconds between glyphs
const RETRACT_AT = 1.38; // seconds when the deck leaves and the next step fills the page
const TYPE_SEQUENCE = ['4', '2', '7', '3', '9', '5'];
// ---------------------------------------------------------------------------------------------

const kb = document.querySelector('[data-kb]');
const rows = [...document.querySelectorAll('[data-row]')];
const chip = document.querySelector('[data-chip]');
const charsWrap = document.querySelector('[data-chars]');
const tick = document.querySelector('[data-tick]');
const field = document.querySelector('[data-field]');
const cta = document.querySelector('.continue-btn');
const done = document.querySelector('[data-done]');
const resetBtn = document.querySelector('.reset-btn');

const keyEls = {};
document.querySelectorAll('[data-key]').forEach((el) => {
  keyEls[el.dataset.key] = el;
});

const charEls = TYPE_SEQUENCE.map((ch) => {
  const s = document.createElement('span');
  s.className = 'glyph';
  s.textContent = ch;
  charsWrap.appendChild(s);
  return s;
});

gsap.set(kb, { yPercent: 112 });
gsap.set(rows, { yPercent: 130 });
gsap.set(charEls, { autoAlpha: 0, scale: 1.7, yPercent: 24 });
gsap.set(tick, { autoAlpha: 0, scale: 0.4 });

const acceptAt = TYPE_AT + TYPE_SEQUENCE.length * CHAR_STEP;
let state = 'a';

function runPass() {
  const tl = gsap.timeline({ onComplete: () => { state = 'b'; } });
  tl.to(kb, { yPercent: 0, duration: RISE_SECONDS, ease: 'power3.out' }, RISE_AT);
  tl.to(
    rows,
    { yPercent: 0, duration: 0.34, ease: 'back.out(2.2)', stagger: ROW_STAGGER },
    RISE_AT + 0.04
  );
  tl.to([field, cta], { autoAlpha: 0.22, duration: 0.3, ease: 'power1.inOut' }, 0.4);
  TYPE_SEQUENCE.forEach((ch, i) => {
    const at = TYPE_AT + i * CHAR_STEP;
    tl.fromTo(
      charEls[i],
      { autoAlpha: 0, scale: 1.7, yPercent: 24 },
      { autoAlpha: 1, scale: 1, yPercent: 0, duration: 0.16, ease: 'back.out(2.6)', immediateRender: false },
      at
    );
    const key = keyEls[ch];
    if (key) {
      tl.fromTo(
        key,
        { backgroundColor: '#4a4336', color: '#f2ead7' },
        { backgroundColor: '#e6a93c', color: '#241d10', duration: 0.09, yoyo: true, repeat: 1, immediateRender: false },
        at
      );
    }
  });
  tl.to(chip, { borderColor: '#43915f', duration: 0.16, ease: 'power1.inOut' }, acceptAt);
  tl.fromTo(
    tick,
    { autoAlpha: 0, scale: 0.4 },
    { autoAlpha: 1, scale: 1, duration: 0.2, ease: 'back.out(2.4)', immediateRender: false },
    acceptAt + 0.02
  );
  tl.to(kb, { yPercent: 112, duration: 0.28, ease: 'power2.in' }, RETRACT_AT);
  tl.fromTo(
    done,
    { autoAlpha: 0, y: 30 },
    { autoAlpha: 1, y: 0, duration: 0.36, ease: 'power3.out', immediateRender: false },
    RETRACT_AT + 0.02
  );
}

function runReset() {
  const tl = gsap.timeline({ onComplete: () => { state = 'a'; } });
  tl.to(done, { autoAlpha: 0, y: 24, duration: 0.28, ease: 'power1.in' }, 0);
  tl.call(
    () => {
      gsap.set(kb, { yPercent: 112 });
      gsap.set(rows, { yPercent: 130 });
      gsap.set(charEls, { autoAlpha: 0, scale: 1.7, yPercent: 24 });
      gsap.set(tick, { autoAlpha: 0, scale: 0.4 });
      gsap.set(chip, { borderColor: '#d8d0bf' });
      gsap.set([field, cta], { autoAlpha: 1 });
    },
    null,
    0.28
  );
}

cta.addEventListener('click', () => {
  if (state === 'a') {
    state = 'pass';
    runPass();
  }
});
resetBtn.addEventListener('click', () => {
  if (state === 'b') {
    state = 'reset';
    runReset();
  }
});
