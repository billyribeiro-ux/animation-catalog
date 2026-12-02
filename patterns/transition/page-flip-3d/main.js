/**
 * 3D page flip. The screen is a book spread: a text page on the left and a plate on the
 * right. The plate is a sheet hinged in the gutter. It turns 180 degrees in perspective,
 * showing its reverse on the way over, and lands on the left page while the next text
 * page, which was waiting underneath, comes up to full size. Turning back lifts the same
 * sheet again.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const TURN = 1.5; // seconds for the page to turn
const TURN_EASE = 'power2.inOut'; // slow while the sheet lies flat, quick while it is in the air
const SHADE = 0.42; // how dark the sheet gets at its steepest angle
const PRESS = 0.985; // scale of the text page while it waits under the sheet
const TEXT_AT = 0.3; // share of the turn after which the revealed page's text starts rising
const TEXT_DURATION = 0.7; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sheet = document.querySelector('[data-sheet]');
const gloss = [sheet.querySelector('.face--front .gloss'), sheet.querySelector('.face--back .gloss')];

const parts = ['.leaf--left', '.leaf--right'].map((selector) => {
  const view = document.querySelector(selector);
  return {
    view,
    inner: view.querySelector('.inner'),
    cast: view.querySelector('.cast'),
    split: null,
    rest: [...view.querySelectorAll('.kicker, .text, .trigger')],
  };
});
const [left, right] = parts;

let turned = false;
let busy = false;

// Light follows the sheet: both faces darken as they tilt, and the shadow in the gutter
// passes from the page being uncovered to the page being covered.
const light = () => {
  const angle = (Math.abs(gsap.getProperty(sheet, 'rotationY')) * Math.PI) / 180;
  const front = Math.max(0, Math.cos(angle));
  const back = Math.max(0, -Math.cos(angle));
  gsap.set(gloss, { opacity: SHADE * Math.sin(angle) });
  gsap.set(right.cast, { scaleX: front, opacity: front });
  gsap.set(left.cast, { scaleX: back });
};

const turn = (to) => {
  if (busy || to === turned || !right.split) return;
  busy = true;
  turned = to;

  // Only the page a reader can reach is exposed to keyboard and screen readers.
  [left, right].forEach((part) => {
    part.view.toggleAttribute('inert', part === left ? to : !to);
    part.view.setAttribute('aria-hidden', String(part === left ? to : !to));
  });

  if (reduced) {
    gsap.set(sheet, { rotationY: to ? -180 : 0 });
    gsap.set(right.inner, { scale: to ? 1 : PRESS });
    gsap.set(right.split.lines, { yPercent: to ? 0 : 115 });
    gsap.set(right.rest, { autoAlpha: to ? 1 : 0 });
    light();
    busy = false;
    return;
  }

  const timeline = gsap.timeline({
    onUpdate: light,
    onComplete() {
      busy = false;
    },
  });

  timeline
    .to(sheet, { rotationY: to ? -180 : 0, duration: TURN, ease: TURN_EASE }, 0)
    // The page underneath is released from the press as the sheet comes off it.
    .to(right.inner, { scale: to ? 1 : PRESS, duration: TURN, ease: TURN_EASE }, 0);

  if (to) {
    timeline
      .fromTo(right.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, TURN * TEXT_AT)
      .fromTo(right.rest, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, TURN * TEXT_AT + 0.1);
  } else {
    timeline
      .to(right.rest, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0)
      .to(right.split.lines, { yPercent: -115, duration: 0.3, ease: 'power2.in', stagger: 0.03 }, 0);
  }
};

document.querySelector('[data-next]').addEventListener('click', () => turn(true));
document.querySelector('[data-back]').addEventListener('click', () => turn(false));

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  gsap.set(sheet, { transformOrigin: '0% 50%' });
  right.view.toggleAttribute('inert', true);
  right.view.setAttribute('aria-hidden', 'true');
  gsap.set(right.inner, { scale: PRESS });
  gsap.set(right.split.lines, { yPercent: 115 });
  gsap.set(right.rest, { autoAlpha: 0 });
  light();

  // The spread opens with the introduction rising into its page.
  gsap
    .timeline()
    .fromTo(left.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, 0.1)
    .fromTo(left.rest, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, 0.2);
});
