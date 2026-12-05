/**
 * Tilted cover: two oversized sheets, rotated a few degrees, sweep in from the right until they
 * cover the screen and then sweep out to the left. Their edges cross the viewport as slanted
 * lines. The dark sheet leads the way in and trails on the way out, so it frames the red one
 * with a slanted band at both edges.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.45; // seconds for a sheet to sweep in
const LEAVE = 0.45; // seconds for a sheet to sweep out
const SHEET_EASE = 'power2.inOut'; // travel curve of the sheets
const HOLD = 0.05; // seconds the full cover is held before it leaves
const LEAD = 0.08; // seconds by which the dark sheet leads in and trails out
const TILT = -12; // degrees the sheets are rotated
const TRAVEL = 1760; // px a sheet starts away from the centre; enough to clear any viewport up to about 1500px wide
const EXIT_TEXT = 0.22; // seconds in which the covered view's text leaves
const ENTER_TEXT = 0.15; // seconds after the cover starts leaving that the incoming text rises
const TEXT_DURATION = 0.4; // seconds for one incoming title line to arrive
const STAGGER = 0.05; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sheets = { lead: document.querySelector('.sheet--lead'), main: document.querySelector('.sheet--main') };
const mark = { el: document.querySelector('.mark'), part: document.querySelector('[data-part]'), name: document.querySelector('[data-name]') };

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  media: view.querySelector('.media'),
  split: null,
  rest: [...view.querySelectorAll('.kicker, .text, .trigger')],
}));

let current = 0;
let busy = false;

const setCurrent = (index) => {
  current = index;
  parts.forEach((part, i) => {
    part.view.toggleAttribute('inert', i !== index);
    part.view.setAttribute('aria-hidden', String(i !== index));
  });
};

const hideText = (part) => {
  gsap.set(part.split.lines, { yPercent: 115 });
  gsap.set(part.rest, { autoAlpha: 0, y: 22 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1)
    .fromTo(part.media, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'power3.out' }, at - 0.1);
};

const sweep = (timeline, sheet, enterAt, leaveAt) => {
  timeline
    .fromTo(sheet, { x: TRAVEL }, { x: 0, duration: ENTER, ease: SHEET_EASE, immediateRender: false }, enterAt)
    .to(sheet, { x: -TRAVEL, duration: LEAVE, ease: SHEET_EASE }, leaveAt);
};

const cover = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    gsap.set(inn.media, { clipPath: 'inset(0% 0% 0% 0%)' });
    busy = false;
    return;
  }

  // The main sheet starts last and settles last, so it decides when the screen is fully covered.
  const covered = LEAD + ENTER;
  const leave = covered + HOLD;

  gsap.set(Object.values(sheets), { autoAlpha: 1, rotation: TILT, x: TRAVEL });
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.view, { autoAlpha: 0, zIndex: 2 });
  gsap.set(mark.el, { autoAlpha: 0, y: 14 });
  mark.part.textContent = inn.view.dataset.part;
  mark.name.textContent = inn.view.dataset.name;
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(Object.values(sheets), { autoAlpha: 0 });
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      busy = false;
    },
  });

  sweep(timeline, sheets.lead, 0, leave + LEAD);
  sweep(timeline, sheets.main, LEAD, leave);

  timeline
    // Swapped while both sheets lie flat across the screen.
    .set(out.view, { autoAlpha: 0 }, covered)
    .set(inn.view, { autoAlpha: 1 }, covered)
    // The next chapter's name shows only while the cover is fully down.
    .to(mark.el, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, covered - 0.28)
    .to(mark.el, { autoAlpha: 0, y: -12, duration: 0.14, ease: 'power2.in' }, leave - 0.05);

  timeline
    .to(out.rest, { autoAlpha: 0, y: -16, duration: EXIT_TEXT, ease: 'power2.in' }, 0)
    .to(out.split.lines, { yPercent: -115, duration: EXIT_TEXT, ease: 'power2.in', stagger: 0.03 }, 0);
  enterText(inn, timeline, leave + ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => cover(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => cover(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);
  hideText(first);
  enterText(first, gsap.timeline(), 0.12);
});
