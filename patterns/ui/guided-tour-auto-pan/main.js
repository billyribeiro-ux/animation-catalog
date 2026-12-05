/**
 * Guided tour with auto-pan. Pressing Next tweens the window scroll so the page carries the
 * reader to the next feature, while a fixed SVG overlay dims everything except a rounded
 * hole around the target and draws a ring around it. The overlay, ring and tooltip track the
 * target every frame in viewport coordinates, so they ride along while the page pans.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_TIME = 1.9; // seconds the auto-pan takes
const RING_DRAW = 1.15; // seconds the spotlight ring takes to draw
const RING_DELAY = 0.35; // seconds after the pan starts before the ring draws
const PAD = 16; // px of breathing room around the spotlighted target
const HOLE_R = 14; // px corner radius of the spotlight hole
// ---------------------------------------------------------------------------------------------

const overlay = document.querySelector('[data-overlay]');
const hole = document.querySelector('[data-hole]');
const ring = document.querySelector('[data-ring]');
const tip = document.querySelector('[data-tip]');
const tipNum = document.querySelector('[data-tip-num]');
const tipTitle = document.querySelector('[data-tip-title]');
const dockStep = document.querySelector('[data-dock-step]');
const dockTitle = document.querySelector('[data-dock-title]');
const dockBlurb = document.querySelector('[data-dock-blurb]');
const nextBtn = document.querySelector('[data-next]');
const dots = [...document.querySelectorAll('[data-dots] i')];

const steps = [...document.querySelectorAll('[data-tour]')].map((el) => ({
  el,
  title: el.dataset.title,
  blurb: el.dataset.blurb,
}));

let index = -1;
let rafId = null;
const draw = { p: 0 };
const scrollProxy = { y: 0 };

gsap.set(overlay, { autoAlpha: 0 });
gsap.set(tip, { autoAlpha: 0 });

const roundedRect = (x, y, w, h, r) => {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${x + rr} ${y}H${x + w - rr}A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}V${y + h - rr}` +
    `A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}H${x + rr}A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}` +
    `V${y + rr}A${rr} ${rr} 0 0 1 ${x + rr} ${y}Z`
  );
};

const frame = () => {
  if (index < 0) {
    rafId = null;
    return;
  }
  const rect = steps[index].el.getBoundingClientRect();
  const x = rect.left - PAD;
  const y = rect.top - PAD;
  const w = rect.width + PAD * 2;
  const h = rect.height + PAD * 2;
  const W = window.innerWidth;
  const H = window.innerHeight;
  hole.setAttribute('d', `M0 0H${W}V${H}H0Z ${roundedRect(x, y, w, h, HOLE_R)}`);
  ring.setAttribute('x', x);
  ring.setAttribute('y', y);
  ring.setAttribute('width', w);
  ring.setAttribute('height', h);
  const perim = 2 * (w + h);
  ring.setAttribute('stroke-dasharray', `${perim}`);
  ring.setAttribute('stroke-dashoffset', `${perim * (1 - draw.p)}`);
  const above = rect.top > tip.offsetHeight + 60;
  const tx = Math.min(Math.max(x, 12), W - tip.offsetWidth - 12);
  const ty = above ? y - tip.offsetHeight - 14 : y + h + 14;
  gsap.set(tip, { x: tx, y: ty });
  rafId = requestAnimationFrame(frame);
};

const panTo = (el) => {
  const rect = el.getBoundingClientRect();
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const target = Math.max(0, Math.min(window.scrollY + rect.top - (window.innerHeight - rect.height) / 2, max));
  scrollProxy.y = window.scrollY;
  gsap.killTweensOf(scrollProxy);
  gsap.to(scrollProxy, {
    y: target,
    duration: SCROLL_TIME,
    ease: 'power2.inOut',
    overwrite: true,
    onUpdate: () => window.scrollTo(0, scrollProxy.y),
  });
};

const setStep = (i) => {
  index = i;
  const step = steps[i];
  dockStep.textContent = `Step ${i + 1} of ${steps.length}`;
  dockTitle.textContent = step.title;
  dockBlurb.textContent = step.blurb;
  nextBtn.textContent = i === steps.length - 1 ? 'Finish tour' : 'Next stop';
  tipNum.textContent = `${i + 1}`;
  tipTitle.textContent = step.title;
  dots.forEach((dot, k) => dot.classList.toggle('on', k === i));
  gsap.fromTo([dockTitle, dockBlurb], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.06, overwrite: 'auto' });
  gsap.set(overlay, { autoAlpha: 1 });
  gsap.to(tip, { autoAlpha: 1, duration: 0.4, delay: RING_DELAY + 0.15, overwrite: 'auto' });
  gsap.killTweensOf(draw);
  draw.p = 0;
  gsap.to(draw, { p: 1, duration: RING_DRAW, ease: 'power2.out', delay: RING_DELAY });
  panTo(step.el);
  if (rafId === null) rafId = requestAnimationFrame(frame);
};

const resetTour = () => {
  index = -1;
  gsap.to(overlay, { autoAlpha: 0, duration: 0.5, overwrite: 'auto' });
  gsap.to(tip, { autoAlpha: 0, duration: 0.3, overwrite: 'auto' });
  scrollProxy.y = window.scrollY;
  gsap.killTweensOf(scrollProxy);
  gsap.to(scrollProxy, { y: 0, duration: 1.2, ease: 'power2.inOut', overwrite: true, onUpdate: () => window.scrollTo(0, scrollProxy.y) });
  dockStep.textContent = 'Guided tour';
  dockTitle.textContent = 'Four stops around Pulseboard';
  dockBlurb.textContent = 'Press start — the page pans itself to each stop and draws a ring around it.';
  nextBtn.textContent = 'Start tour';
  dots.forEach((dot) => dot.classList.remove('on'));
};

nextBtn.addEventListener('click', () => {
  const next = index + 1;
  if (next >= steps.length) {
    resetTour();
    return;
  }
  setStep(next);
});
