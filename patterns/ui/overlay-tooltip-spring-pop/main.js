/**
 * Tooltip spring pop. Hovering a toolbar button pops a crisp dark tooltip in above it: the
 * scale arrives on an elastic curve (the subtle spring) while the y lift lands on a quick
 * power curve, and the tooltip keeps a gentle bob while it is open. The tooltip also leans
 * toward the pointer — a quickTo'd x offset follows the pointer across the button — so the
 * label reads as attached to the cursor rather than pinned to the middle of the control.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_TIME = 0.42; // seconds for the y lift
const SPRING_TIME = 0.95; // seconds for the elastic scale settle
const SPRING = 'elastic.out(1.05, 0.52)'; // the pop's overshoot
const BOB_TIME = 1.15; // seconds per bob while the tooltip is open
const BOB_DISTANCE = 3.2; // px the tooltip drifts down and back
const LEAN = 26; // px the tooltip leans toward the pointer across the button
const LEAN_TIME = 0.38; // seconds the lean takes to follow the pointer
// ---------------------------------------------------------------------------------------------

const tip = document.querySelector('[data-tip]');
const tipLabel = document.querySelector('[data-tip-label]');
const tipKey = document.querySelector('[data-tip-key]');
const tools = [...document.querySelectorAll('.tool')];

const leanTo = gsap.quickTo(tip, 'x', { duration: LEAN_TIME, ease: 'power3.out' });

let active = null;
let hideCall = null;

function leanAmount(tool, event) {
  const rect = tool.getBoundingClientRect();
  const rel = (event.clientX - rect.left) / rect.width;
  return (rel - 0.5) * LEAN;
}

function open(tool, lean) {
  if (hideCall) hideCall.kill();
  const first = active !== tool;
  active = tool;
  tipLabel.textContent = tool.dataset.label;
  tipKey.textContent = tool.dataset.key;
  tip.style.left = `${tool.offsetLeft + tool.offsetWidth / 2}px`;

  gsap.killTweensOf(tip);
  if (first) {
    gsap
      .timeline()
      .set(tip, { visibility: 'visible', x: lean, y: 0 })
      .fromTo(tip, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: POP_TIME, ease: 'power3.out' }, 0)
      .fromTo(tip, { scale: 0.68 }, { scale: 1, duration: SPRING_TIME, ease: SPRING }, 0)
      .to(tip, { y: BOB_DISTANCE, duration: BOB_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 }, POP_TIME + 0.02);
  } else {
    gsap.to(tip, { autoAlpha: 1, duration: 0.18, overwrite: 'auto' });
  }
  leanTo(lean);
}

function close() {
  hideCall = gsap.delayedCall(0.09, () => {
    active = null;
    gsap.killTweensOf(tip);
    gsap.to(tip, {
      autoAlpha: 0,
      y: 8,
      scale: 0.85,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => gsap.set(tip, { visibility: 'hidden' }),
    });
  });
}

tools.forEach((tool) => {
  tool.addEventListener('pointerenter', (event) => open(tool, leanAmount(tool, event)));
  tool.addEventListener('pointermove', (event) => leanTo(leanAmount(tool, event)));
  tool.addEventListener('pointerleave', close);
});
