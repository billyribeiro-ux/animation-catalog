/**
 * Tooltip Spring Popover.
 * Hovering or cycling action buttons inside a toolbar reveals crisp dark tooltips with
 * directional arrows and spring overshoot tailored to top or bottom placement.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.42; // seconds for a tooltip to spring open
const LEAVE_DURATION = 0.2; // seconds for a tooltip to retract
const OVERSHOOT = 2.2; // back.out overshoot strength for spring settle
const TRAVEL_Y = 10; // vertical travel offset in px toward the trigger
// ---------------------------------------------------------------------------------------------

const dock = document.querySelector('[data-dock]');
const buttons = [...document.querySelectorAll('[data-tool]')];
const cycleBtn = document.querySelector('[data-cycle]');

let activeIndex = -1;

buttons.forEach((btn) => {
  const pop = btn.querySelector('[data-popover]');
  const dir = pop.dataset.placement === 'top' ? 1 : -1;
  gsap.set(pop, { xPercent: -50, y: TRAVEL_Y * dir, scale: 0.9, autoAlpha: 0 });
});

function showTooltip(index) {
  if (index === activeIndex) return;

  if (activeIndex >= 0) {
    const prevBtn = buttons[activeIndex];
    const prevPop = prevBtn.querySelector('[data-popover]');
    const prevDir = prevPop.dataset.placement === 'top' ? 1 : -1;
    prevBtn.classList.remove('is-active');
    gsap.to(prevPop, {
      autoAlpha: 0,
      scale: 0.92,
      y: TRAVEL_Y * prevDir,
      duration: LEAVE_DURATION,
      ease: 'power2.in',
      overwrite: true,
    });
  }

  activeIndex = index;
  if (index < 0) return;

  const btn = buttons[index];
  const pop = btn.querySelector('[data-popover]');
  const dir = pop.dataset.placement === 'top' ? 1 : -1;
  btn.classList.add('is-active');

  gsap.fromTo(
    pop,
    { xPercent: -50, autoAlpha: 0, scale: 0.88, y: TRAVEL_Y * dir },
    {
      xPercent: -50,
      autoAlpha: 1,
      scale: 1,
      y: 0,
      duration: ENTER_DURATION,
      ease: `back.out(${OVERSHOOT})`,
      overwrite: true,
    }
  );
}

buttons.forEach((btn, idx) => {
  btn.addEventListener('pointerenter', () => showTooltip(idx));
  btn.addEventListener('focus', () => showTooltip(idx));
});

dock.addEventListener('pointermove', (event) => {
  const hit = buttons.findIndex((btn) => {
    const r = btn.getBoundingClientRect();
    return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
  });
  if (hit >= 0) showTooltip(hit);
});

dock.addEventListener('pointerleave', () => showTooltip(-1));

cycleBtn.addEventListener('click', () => {
  const next = (activeIndex + 1) % buttons.length;
  showTooltip(next);
});
