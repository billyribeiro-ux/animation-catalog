/**
 * Custom select with a frosted dropdown. The trigger unfolds the menu from its top edge with
 * a slight squash, options stagger upward, the active row's check pops in elastically, and a
 * faint light keeps sweeping the glass while the menu stays open.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 0.55; // seconds for the menu panel itself
const STAGGER = 0.09; // seconds between option entrances
const CHECK_AT = 0.75; // timeline second the active check pops
const SWEEP_SECONDS = 2.6; // seconds per pass of the light sweeping the glass
// ---------------------------------------------------------------------------------------------

const root = document.querySelector('.select');
const trigger = root.querySelector('.select-trigger');
const menu = root.querySelector('.select-menu');
const options = [...root.querySelectorAll('.select-option')];
const valueEl = root.querySelector('.value');
const chevron = root.querySelector('.chevron');
const sweep = menu.querySelector('.sweep');

let open = false;
let sweepTween = null;

gsap.set(menu, { display: 'none', autoAlpha: 0, transformOrigin: '50% 0%' });

const stopSweep = () => {
  if (sweepTween) sweepTween.kill();
  sweepTween = null;
};

const setOpen = (next) => {
  if (next === open) return;
  open = next;
  root.classList.toggle('open', open);
  gsap.killTweensOf([menu, ...options, chevron]);
  stopSweep();

  if (open) {
    gsap.set(menu, { display: 'block' });
    const tl = gsap.timeline();
    tl.fromTo(
      menu,
      { autoAlpha: 0, y: -12, scaleY: 0.94 },
      { autoAlpha: 1, y: 0, scaleY: 1, duration: OPEN_DURATION, ease: 'power3.out' },
      0
    )
      .fromTo(
        options,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: STAGGER, immediateRender: false },
        0.22
      )
      .fromTo(
        root.querySelector('.select-option.active .check'),
        { scale: 0, rotation: -40 },
        { scale: 1, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', immediateRender: false },
        CHECK_AT
      );
    gsap.to(chevron, { rotation: 180, duration: 0.45, ease: 'power3.inOut' });
    sweepTween = gsap.fromTo(sweep, { yPercent: -120 }, { yPercent: 260, duration: SWEEP_SECONDS, ease: 'none', repeat: -1, delay: 0.4 });
  } else {
    gsap.to(menu, {
      autoAlpha: 0,
      y: -8,
      duration: 0.28,
      ease: 'power2.in',
      onComplete: () => gsap.set(menu, { display: 'none' }),
    });
    gsap.to(chevron, { rotation: 0, duration: 0.35, ease: 'power3.inOut' });
  }
};

const choose = (option) => {
  options.forEach((row) => row.classList.toggle('active', row === option));
  valueEl.innerHTML = `${option.dataset.value} <span>· ${option.dataset.hint}</span>`;
  const check = option.querySelector('.check');
  gsap.fromTo(check, { scale: 0.4 }, { scale: 1, duration: 0.7, ease: 'back.out(2.5)', overwrite: 'auto' });
};

trigger.addEventListener('click', () => setOpen(!open));
options.forEach((option) => {
  option.addEventListener('click', () => {
    choose(option);
    setOpen(false);
  });
});
document.addEventListener('pointerdown', (event) => {
  if (open && !root.contains(event.target)) setOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});
