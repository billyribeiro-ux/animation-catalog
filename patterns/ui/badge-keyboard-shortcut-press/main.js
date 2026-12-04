/**
 * Shortcut keycap press. Stylised keycaps sit on a real 3D ledge (a solid box-shadow edge);
 * the demo presses ⌘ first, then K, so each cap drops onto its ledge — travel plus shadow
 * collapse — while a glow builds under the chord, and the command palette they summon pops in
 * beneath with staggered rows. Clicking again resets and replays the chord.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 7; // px of key travel — matches the ledge height
const PRESS_TIME = 0.24; // seconds for one key to sink
const CHORD_GAP = 0.54; // seconds between the ⌘ press and the K press
const HOLD_BEFORE_PALETTE = 0.5; // seconds the chord holds before the palette pops
const PALETTE_TIME = 0.5; // palette pop duration
const ROW_STAGGER = 0.08; // seconds between palette rows
// ----------------------------------------------------------------------------------------------

const UP_SHADOW = '0px 7px 0px 0px #3f4257, 0px 14px 22px 0px rgba(4, 6, 14, 0.5), 0px 0px 0px 0px rgba(129, 140, 248, 0)';
const DOWN_SHADOW = '0px 0px 0px 0px #3f4257, 0px 2px 6px 0px rgba(4, 6, 14, 0.45), 0px 0px 0px 0px rgba(129, 140, 248, 0)';
const GLOW_SHADOW = '0px 0px 0px 0px #3f4257, 0px 2px 6px 0px rgba(4, 6, 14, 0.45), 0px 0px 28px 5px rgba(129, 140, 248, 0.55)';

const tryBtn = document.querySelector('[data-try]');
const keys = [...document.querySelectorAll('.key')];
const cmdKey = document.querySelector('[data-key="cmd"]');
const kKey = document.querySelector('[data-key="k"]');
const palette = document.querySelector('[data-palette]');
const rows = [...document.querySelectorAll('[data-row]')];
const caret = document.querySelector('[data-caret]');

gsap.set(keys, { y: 0, boxShadow: UP_SHADOW, transformOrigin: '50% 100%' });
gsap.set(palette, { autoAlpha: 0, scale: 0.92, y: -8, transformOrigin: '50% 0%' });
gsap.set(rows, { autoAlpha: 0, y: 10 });

let seq = null;

// The caret blinks on its own clock; it is invisible with the palette, so it can run always.
gsap.timeline({ repeat: -1, repeatDelay: 0 }).set(caret, { autoAlpha: 1 }, 0).set(caret, { autoAlpha: 0 }, 0.55);

const runChord = () => {
  if (seq) seq.kill();
  gsap.set(keys, { y: 0, boxShadow: UP_SHADOW });
  gsap.set(palette, { autoAlpha: 0, scale: 0.92, y: -8 });
  gsap.set(rows, { autoAlpha: 0, y: 10 });

  seq = gsap
    .timeline()
    // button feedback
    .to(tryBtn, { scale: 0.955, duration: 0.12, ease: 'power2.out' }, 0)
    .to(tryBtn, { scale: 1, duration: 0.32, ease: 'power2.out' }, 0.12)
    // the chord: ⌘ sinks first, K follows
    .to(cmdKey, { y: DEPTH, boxShadow: DOWN_SHADOW, duration: PRESS_TIME, ease: 'power3.out' }, 0.1)
    .to(kKey, { y: DEPTH, boxShadow: DOWN_SHADOW, duration: PRESS_TIME, ease: 'power3.out' }, 0.1 + CHORD_GAP)
    // glow builds under the held chord
    .to([cmdKey, kKey], { boxShadow: GLOW_SHADOW, duration: 0.32, ease: 'power2.out' }, 0.1 + CHORD_GAP + 0.3)
    // the palette answers
    .fromTo(
      palette,
      { autoAlpha: 0, scale: 0.92, y: -8 },
      { autoAlpha: 1, scale: 1, y: 0, duration: PALETTE_TIME, ease: 'back.out(1.6)', immediateRender: false },
      0.1 + CHORD_GAP + HOLD_BEFORE_PALETTE
    )
    .fromTo(
      rows,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out', stagger: ROW_STAGGER, immediateRender: false },
      0.1 + CHORD_GAP + HOLD_BEFORE_PALETTE + 0.14
    );
};

tryBtn.addEventListener('click', runChord);
