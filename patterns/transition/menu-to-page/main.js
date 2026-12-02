/**
 * Menu to page. The menu is a sheet with a curved lip lying over the whole page. Choosing
 * a link lifts the sheet away while the page underneath, which was waiting a little
 * smaller, grows to take its place. The Menu button drops the sheet back down.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 1.15; // seconds for the sheet to lift off the page
const LIFT_AT = 0.1; // seconds before the sheet starts moving
const LIFT_EASE = 'sine.inOut'; // a steady lift that does not linger on the last few pixels
const LIP_FLATTEN = 0.73; // share of the lift after which the curved lip starts to flatten
const PAGE_SCALE = 0.92; // scale of the page while it waits under the menu
const PAGE_DROP = 44; // pixels the waiting page sits lower
const PAGE_RADIUS = 28; // corner radius of the waiting page, which squares off as it grows
const PARALLAX = 22; // percent the menu content trails behind its sheet
const LINK_EXIT = 0.6; // seconds for a menu link to leave
const LINK_STAGGER = 0.06; // seconds between links
const TEXT_AT = 0.5; // share of the lift after which the page text starts arriving
const TEXT_DURATION = 0.8; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sheet = document.querySelector('[data-sheet]');
const lip = sheet.querySelector('.lip');
const parallax = sheet.querySelector('[data-parallax]');
const page = document.querySelector('.page');
const menuButton = page.querySelector('[data-open]');
const labels = [...sheet.querySelectorAll('.link .label')];
const side = [...sheet.querySelectorAll('.feature, .foot')];

const part = { split: null, rest: [...page.querySelectorAll('.bar, .kicker, .text, .facts')] };
const corners = {
  borderTopLeftRadius: PAGE_RADIUS,
  borderTopRightRadius: PAGE_RADIUS,
  borderBottomLeftRadius: PAGE_RADIUS,
  borderBottomRightRadius: PAGE_RADIUS,
};

// One timeline, built once: playing it collapses the menu into the page, reversing it
// opens the menu again.
let fold = null;
let intro = null;
let open = true;

const setAccessible = (isOpen) => {
  open = isOpen;
  sheet.toggleAttribute('inert', !isOpen);
  page.toggleAttribute('inert', isOpen);
  page.setAttribute('aria-hidden', String(isOpen));
  menuButton.setAttribute('aria-expanded', String(isOpen));
};

sheet.addEventListener('click', (event) => {
  if (!event.target.closest('.link') || !fold || !open) return;
  event.preventDefault();
  intro?.kill();
  if (reduced) fold.progress(1, false);
  else fold.play();
});

menuButton.addEventListener('click', () => {
  if (!fold || open) return;
  if (reduced) fold.progress(0, false);
  else fold.reverse();
});

document.fonts.ready.then(() => {
  // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
  part.split = SplitText.create(page.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  gsap.set(page, { scale: PAGE_SCALE, y: PAGE_DROP, ...corners });

  fold = gsap.timeline({
    paused: true,
    onComplete: () => setAccessible(false),
    onReverseComplete: () => setAccessible(true),
  });

  fold
    .to(labels, { yPercent: -115, duration: LINK_EXIT, ease: 'power3.in', stagger: LINK_STAGGER }, 0.08)
    .to(side, { autoAlpha: 0, y: -24, duration: 0.45, ease: 'power2.in' }, 0.12)
    .to(sheet, { yPercent: -100, duration: LIFT, ease: LIFT_EASE }, LIFT_AT)
    // The content is left behind a little, so the sheet seems to peel off it, and the lip
    // flattens as the sheet clears the top edge.
    .to(parallax, { yPercent: PARALLAX, duration: LIFT, ease: LIFT_EASE }, LIFT_AT)
    .to(lip, { scaleY: 0, duration: LIFT * 0.25, ease: 'power2.in' }, LIFT_AT + LIFT * LIP_FLATTEN)
    .to(page, { scale: 1, y: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, duration: LIFT, ease: LIFT_EASE }, LIFT_AT)
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, LIFT_AT + LIFT * TEXT_AT)
    .fromTo(part.rest, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, LIFT_AT + LIFT * TEXT_AT + 0.1);

  setAccessible(true);

  // The page opens with the menu already up: its links rise into their masks.
  intro = gsap
    .timeline()
    .fromTo(labels, { yPercent: 115 }, { yPercent: 0, duration: 0.9, ease: 'power3.out', stagger: LINK_STAGGER }, 0.1)
    .fromTo(side, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.3);
});
