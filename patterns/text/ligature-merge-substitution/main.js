/**
 * Ligature merge substitution. A reading line crosses a display headline; each f-pair it
 * reaches slides shut and is substituted for a true OpenType ligature glyph ('liga'), then
 * the line's wake releases the pair back into two letters. The legend under the setting
 * reports every pair's state, counted from the drawing itself.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_AT = 0.85; // s the reading line enters the setting
const SWEEP = 2.2; // s the line takes to cross it
const SLIDE = 0.3; // s a pair takes to slide shut
const RELEASE_AT = 3.1; // s the first pair is released
const RELEASE_STEP = 0.16; // s between successive releases
const UNDO = 0.35; // s a pair takes to part again
const SHUT_SHARE = 0.15; // of the headline font size: how far each half travels shut
const LOOP = 6.2; // s of the whole cycle
// ---------------------------------------------------------------------------------------------

const setting = document.querySelector('[data-setting]');
const headline = document.querySelector('[data-headline]');
const rule = document.querySelector('[data-rule]');
const meter = document.querySelector('[data-meter]');
const tags = {};
document.querySelectorAll('[data-tag]').forEach((el) => {
  tags[el.dataset.tag] = el;
});
const pairs = gsap.utils.toArray('[data-pair]').map((el) => ({
  el,
  lig: el.dataset.pair,
  second: el.dataset.pair[1],
  fused: false,
  passed: false,
}));

const segs = {};
document.querySelectorAll('[data-seg]').forEach((el) => {
  segs[el.dataset.seg] = el;
});
const MODE = { awaiting: 'awaiting', sliding: 'moving', ligature: 'fused', parting: 'moving', restored: 'restored' };

const setTag = (p, state) => {
  const el = tags[p.lig];
  el.dataset.state = state;
  el.querySelector('[data-state]').textContent = state;
  if (segs[p.lig]) segs[p.lig].dataset.mode = MODE[state];
};
const setMeter = () => {
  const fused = pairs.filter((p) => p.fused).length;
  meter.textContent = `ligatures set ${fused} / ${pairs.length}`;
};

const split = (p) => {
  p.el.classList.remove('fused');
  p.el.innerHTML = `<span class="lp">f</span><span class="lp">${p.second}</span>`;
  p.fused = false;
  return [...p.el.children];
};

let shut = 12;

const fuse = (p) => {
  p.fused = true;
  p.passed = true;
  setTag(p, 'sliding');
  gsap.to(p.el.children, {
    x: (i) => (i ? -shut / 2 : shut / 2),
    duration: SLIDE,
    ease: 'power3.inOut',
    onComplete: () => {
      p.el.textContent = p.lig; // one text node: OpenType can now shape the ligature
      p.el.classList.add('fused');
      setTag(p, 'ligature');
      setMeter();
    },
  });
};

const release = (p) => {
  if (!p.fused) return;
  p.fused = false;
  const halves = split(p);
  gsap.set(halves, { x: (i) => (i ? -shut / 2 : shut / 2) });
  setTag(p, 'parting');
  setMeter();
  gsap.to(halves, {
    x: 0,
    duration: UNDO,
    ease: 'power3.out',
    onComplete: () => setTag(p, 'restored'),
  });
};

let tl = null;

const check = () => {
  const s = setting.getBoundingClientRect();
  const x = gsap.getProperty(rule, 'x');
  pairs.forEach((p) => {
    if (p.passed) return;
    if (p.el.getBoundingClientRect().left - s.left <= x) fuse(p);
  });
};

const reset = () => {
  pairs.forEach((p) => {
    gsap.killTweensOf(p.el.children);
    split(p);
    gsap.set(p.el.children, { x: 0 });
    p.passed = false;
    setTag(p, 'awaiting');
  });
  setMeter();
};

const build = () => {
  if (tl) tl.kill();
  reset();
  const fs = parseFloat(getComputedStyle(headline).fontSize);
  shut = Math.max(8, Math.round(fs * SHUT_SHARE));
  const width = headline.getBoundingClientRect().width;
  tl = gsap.timeline({ repeat: -1, onUpdate: check });
  tl.call(reset, null, 0);
  tl.set(rule, { autoAlpha: 0 }, 0);
  tl.fromTo(rule, { x: -40 }, { x: width + 90, duration: SWEEP, ease: 'none' }, SWEEP_AT);
  tl.fromTo(rule, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, SWEEP_AT);
  tl.to(rule, { x: width - 8, duration: 0.55, ease: 'power2.inOut' }, SWEEP_AT + SWEEP + 0.05);
  tl.to(rule, { autoAlpha: 0.32, duration: 0.4 }, SWEEP_AT + SWEEP + 0.55);
  tl.set('.rule em', { autoAlpha: 1 }, 0);
  tl.to('.rule em', { autoAlpha: 0, duration: 0.25 }, SWEEP_AT + SWEEP + 0.1);
  const order = [...pairs].sort(
    (a, b) => a.el.getBoundingClientRect().left - b.el.getBoundingClientRect().left
  );
  order.forEach((p, i) => tl.call(() => release(p), null, RELEASE_AT + i * RELEASE_STEP));
  tl.set(rule, { x: -40 }, LOOP);
};

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
