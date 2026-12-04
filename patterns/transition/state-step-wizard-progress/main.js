/**
 * A three-step wizard: Continue slides the active panel out directionally, draws the progress
 * rail forward and pops a check into the passed dot, then cascades the next panel's fields in;
 * Back mirrors the whole move in reverse. Landing on the workspace step also runs the little
 * URL availability check, so every arrival feels attended.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_OUT = 0.45;     // seconds the outgoing panel takes to leave
const SLIDE_IN = 0.55;      // seconds the incoming panel takes to arrive
const FIELD_STAGGER = 0.12; // seconds between the incoming panel's fields
const RAIL_FILL = 0.7;      // seconds the rail fill takes to reach the new step
const AVAIL_CHECK = 0.9;    // seconds after the move starts when the URL check begins
const CHECK_TIME = 0.7;     // seconds the availability check spins before confirming
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const steps = [...document.querySelectorAll('[data-rstep]')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const back = document.querySelector('[data-back]');
const next = document.querySelector('[data-next]');
const nextLabel = next.querySelector('[data-next-label]');
const success = document.querySelector('[data-success]');
const avail = document.querySelector('[data-avail]');
const availText = avail.querySelector('[data-availtext]');
const availTick = avail.querySelector('[data-tick]');

let current = 0;
let finished = false;
let moving = false;

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });

const swapText = (el, text) => {
  gsap.to(el, { y: -9, autoAlpha: 0, duration: 0.16, ease: 'power2.in', onComplete() {
    el.textContent = text;
    gsap.fromTo(el, { y: 9, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, ease: 'power2.out' });
  } });
};

function setDone(index, done, activeIndex) {
  const step = steps[index];
  const was = step.classList.contains('done');
  step.classList.toggle('done', done);
  step.classList.toggle('active', index === activeIndex);
  if (done && !was) gsap.fromTo(step.querySelector('.tick'), { scale: 0 }, { scale: 1, duration: 0.45, ease: 'back.out(2.2)' });
}

function goTo(target) {
  if (moving || target === current || target < 0 || target >= panels.length) return;
  const dir = target > current ? 1 : -1;
  const out = panels[current];
  const inc = panels[target];
  moving = true;
  current = target;
  finished = false;
  success.classList.remove('show');

  back.disabled = current === 0;
  next.disabled = false;
  nextLabel.textContent = current === panels.length - 1 ? 'Create workspace' : 'Continue';
  swapText(readout, String(current + 1));
  steps.forEach((_, i) => setDone(i, i < current, current));

  const tl = gsap.timeline({ onComplete() { moving = false; } });
  tl.to(out, { xPercent: -26 * dir, autoAlpha: 0, duration: SLIDE_OUT, ease: 'power2.in' }, 0);
  tl.fromTo(inc, { xPercent: 30 * dir, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: SLIDE_IN, ease: 'power3.out' }, SLIDE_OUT - 0.11);
  tl.fromTo(inc.querySelectorAll('[data-item]'), { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out', stagger: FIELD_STAGGER }, SLIDE_OUT + 0.05);
  tl.to(fill, { scaleX: current / (panels.length - 1), duration: RAIL_FILL, ease: 'power3.inOut' }, 0);
  if (current === 1 && dir === 1) {
    tl.add(() => {
      avail.classList.remove('ok');
      availText.textContent = 'checking…';
      gsap.fromTo(availText, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
    }, AVAIL_CHECK);
    tl.add(() => {
      avail.classList.add('ok');
      availText.textContent = 'available';
      gsap.fromTo(availTick, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'back.out(2.2)' });
    }, AVAIL_CHECK + CHECK_TIME);
  }
}

function finish() {
  moving = true;
  finished = true;
  next.disabled = true;
  const panel = panels[current];
  gsap.timeline({ onComplete() { moving = false; } })
    .to(panel, { y: -18, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, 0)
    .to(fill, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 0)
    .add(() => steps.forEach((_, i) => setDone(i, true, -1)), 0.2)
    .set(success, { autoAlpha: 0, y: 24 }, 0.35)
    .to(success, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.4)
    .fromTo(success.querySelector('.big svg'), { scale: 0 }, { scale: 1, duration: 0.5, ease: 'back.out(2)' }, 0.6);
}

function backFromSuccess() {
  finished = false;
  next.disabled = false;
  nextLabel.textContent = 'Continue';
  steps.forEach((_, i) => setDone(i, i < current, current));
  gsap.timeline()
    .to(success, { autoAlpha: 0, y: 16, duration: 0.35, ease: 'power2.in' })
    .set(panels[current], { autoAlpha: 0, y: 0, xPercent: 0 })
    .to(panels[current], { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' })
    .to(fill, { scaleX: current / (panels.length - 1), duration: 0.5, ease: 'power3.inOut' }, 0);
}

next.addEventListener('click', () => {
  if (moving || finished) return;
  if (current === panels.length - 1) finish();
  else goTo(current + 1);
});

back.addEventListener('click', () => {
  if (moving) return;
  if (finished) backFromSuccess();
  else goTo(current - 1);
});

gsap.from('.topbar > *', { y: -14, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
gsap.from('.wizard', { y: 30, autoAlpha: 0, duration: 0.8, ease: 'power3.out', delay: 0.1 });
