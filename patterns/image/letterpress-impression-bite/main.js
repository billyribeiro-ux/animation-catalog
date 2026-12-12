/**
 * Letterpress impression: the platen bites the type into cotton stock.
 *
 * One click runs the press cycle. The platen comes down and holds; under it the deboss
 * deepens — the type sinks into the paper with an inner shadow and a bottom lip of light —
 * while the ink kiss darkens and the letters squeeze a touch tighter at their edges. The
 * platen lifts, and a rake of light sweeps the sheet so every shoulder of the relief casts
 * its shadow. A second click releases the sheet flat again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_TIME = 0.55; // seconds for the platen to come down
const BITE_START = 0.3; // seconds into the cycle when the bite starts
const BITE_TIME = 0.85; // seconds the deboss and ink take to deepen fully
const HOLD_TIME = 0.98; // seconds into the cycle when the platen lifts
const LIFT_TIME = 0.6; // seconds the platen takes to lift clear
const RAKE_START = 1.02; // seconds into the cycle when the raking light sweeps
const RAKE_TIME = 0.95; // seconds the sweep takes
const LETTER_BASE = -0.045; // em letter-spacing of the flat sheet
const LETTER_SQUEEZE = -0.058; // em letter-spacing under full impression
// ---------------------------------------------------------------------------------------------

const bed = document.querySelector('.pressbed');
const platen = document.querySelector('.platen');
const sheet = document.querySelector('.sheet');
const lines = document.querySelectorAll('[data-bite]');
const rake = document.querySelector('[data-rake]');
const crush = document.querySelector('[data-crush]');

// Park the platen above the sheet with transforms set in script, in percent of its own height.
gsap.set(platen, { yPercent: -36 });
gsap.set(lines, { letterSpacing: `${LETTER_BASE}em` });

const FLAT_SHADOW = '0 0 0 rgba(88, 60, 32, 0), 0 0 0 rgba(255, 255, 255, 0), 0 0 0 rgba(88, 60, 32, 0)';
const DEEP_SHADOW =
  '0 -3px 2px rgba(88, 60, 32, 0.42), 0 3px 2px rgba(255, 255, 255, 0.9), 0 8px 18px rgba(88, 60, 32, 0.2)';

let pressed = false;
let cycle = null;

function press() {
  pressed = true;
  if (cycle) cycle.kill();
  cycle = gsap
    .timeline()
    .to(platen, { yPercent: 32, duration: PRESS_TIME, ease: 'power3.in' }, 0)
    .to(sheet, { y: 14, scale: 0.997, transformOrigin: '50% 50%', duration: PRESS_TIME, ease: 'power2.out' }, 0)
    .to(lines, { textShadow: DEEP_SHADOW, color: '#221810', duration: BITE_TIME, ease: 'power2.inOut' }, BITE_START)
    .to(lines, { letterSpacing: `${LETTER_SQUEEZE}em`, duration: BITE_TIME, ease: 'power2.inOut' }, BITE_START)
    .to(crush, { opacity: 0.55, duration: 0.7, ease: 'power1.out' }, BITE_START)
    .to(platen, { yPercent: -36, duration: LIFT_TIME, ease: 'power2.inOut' }, HOLD_TIME)
    .to(sheet, { y: 0, scale: 1, duration: LIFT_TIME, ease: 'power2.inOut' }, HOLD_TIME)
    .fromTo(
      rake,
      { opacity: 0, xPercent: -46 },
      { opacity: 0.6, xPercent: 34, duration: RAKE_TIME, ease: 'power1.in' },
      RAKE_START
    )
    .to(rake, { opacity: 0, duration: 0.3, ease: 'power1.out' }, RAKE_START + RAKE_TIME - 0.28);
}

function release() {
  pressed = false;
  if (cycle) cycle.kill();
  cycle = gsap
    .timeline()
    .to(lines, { textShadow: FLAT_SHADOW, color: '#463628', letterSpacing: `${LETTER_BASE}em`, duration: 0.6, ease: 'power2.inOut' }, 0)
    .to(crush, { opacity: 0, duration: 0.5, ease: 'power1.out' }, 0);
}

bed.addEventListener('click', () => (pressed ? release() : press()));
