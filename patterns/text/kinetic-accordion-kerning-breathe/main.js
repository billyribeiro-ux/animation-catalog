/**
 * Accordion kerning breathe. Two display lines trade tight and open tracking on a sine ease,
 * one expanding while the other closes, so the block swells and contracts like a bellows. A
 * thin rule and a phase label breathe on the same clock so the rhythm reads at a glance.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TIGHT = '0.02em'; // closed tracking, the exhale end state
const OPEN = '0.34em'; // open tracking, the inhale end state
const BREATH = 4; // seconds per inhale, and per exhale
const RULE_MIN = 0.3; // rule width at the closed end
const RULE_MAX = 1; // rule width at the open end
// ---------------------------------------------------------------------------------------------

const lineIn = document.querySelector('[data-line="in"]');
const lineOut = document.querySelector('[data-line="out"]');
const rule = document.querySelector('[data-rule]');
const phase = document.querySelector('[data-phase]');

gsap.set(lineOut, { letterSpacing: OPEN });

const tl = gsap.timeline({
  repeat: -1,
  yoyo: true,
  onUpdate() {
    // totalTime keeps counting through the yoyo, so even 4 s blocks are an inhale.
    const label = Math.floor(tl.totalTime() / BREATH) % 2 === 0 ? 'Inhale' : 'Exhale';
    if (phase.textContent !== label) phase.textContent = label;
  },
});
tl.to(lineIn, { letterSpacing: OPEN, duration: BREATH, ease: 'sine.inOut' }, 0)
  .to(lineOut, { letterSpacing: TIGHT, duration: BREATH, ease: 'sine.inOut' }, 0)
  .to(rule, { scaleX: RULE_MAX, duration: BREATH, ease: 'sine.inOut' }, 0);
gsap.set(rule, { scaleX: RULE_MIN });
