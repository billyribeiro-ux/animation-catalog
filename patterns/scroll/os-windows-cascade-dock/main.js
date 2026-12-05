/**
 * Retro OS windows: cascade open, genie-minimize.
 *
 * One scrubbed timeline drives the whole desktop. Each chapter launches its window from its
 * dock icon into a cascade position one step down-right of the last; as the next chapter
 * launches, the previous window squeezes back into its dock icon. Window positions and dock
 * icon centres are measured once in untransformed layout and expressed as functions, so a
 * resize with invalidateOnRefresh rebuilds the tweens from fresh numbers.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the desktop lags behind the scroll
const OPEN_DURATION = 0.13; // slice of the scroll track an open takes
const GENIE_DURATION = 0.08; // slice of the scroll track a minimize takes
const GENIE_SCALE = 0.06; // how small a window gets as it re-enters the dock
const LAUNCH_AT = [0, 0.29, 0.51, 0.74]; // scroll progress where each dock icon lights
// ---------------------------------------------------------------------------------------------

const desktop = document.querySelector('.desktop');
const wins = gsap.utils.toArray('[data-win]');
const chapters = gsap.utils.toArray('[data-chap]');
const dialog = document.querySelector('[data-dialog]');
const apps = gsap.utils.toArray('[data-app]');

// Resting cascade positions come from the stylesheet; measure them before any transform.
const basePoints = wins.map((win) => ({
  x: win.offsetLeft,
  y: win.offsetTop,
}));
const dialogPoint = { x: dialog.offsetLeft, y: dialog.offsetTop };
const appCentres = apps.map((app) => {
  const desk = desktop.getBoundingClientRect();
  const box = app.getBoundingClientRect();
  return { x: box.left - desk.left + box.width / 2, y: box.top - desk.top + box.height / 2 };
});

// The first chapter is live at scroll 0, so its dock icon starts lit.
apps[0].classList.add('lit');

const genieTo = (index) => ({
  x: () => appCentres[index].x - basePoints[index].x,
  y: () => appCentres[index].y - basePoints[index].y,
  scale: GENIE_SCALE,
  autoAlpha: 0,
  transformOrigin: '50% 100%',
  duration: GENIE_DURATION,
  ease: 'power2.in',
});
const openFrom = (index) => ({
  x: () => appCentres[index].x - basePoints[index].x,
  y: () => appCentres[index].y - basePoints[index].y,
  scale: GENIE_SCALE,
  autoAlpha: 0,
  transformOrigin: '50% 100%',
});
const openTo = (duration) => ({
  x: 0,
  y: 0,
  scale: 1,
  autoAlpha: 1,
  duration,
  ease: 'back.out(1.4)',
});

// Starting states, set before the timeline so stop 0 shows the welcome window already open.
gsap.set(wins, { autoAlpha: 0 });
gsap.set(dialog, { autoAlpha: 0 });
gsap.set(wins[0], { autoAlpha: 1 });
gsap.set(chapters, { autoAlpha: 0 });
gsap.set(chapters[0], { autoAlpha: 1 });

const swapHeadline = (tl, from, to, at) => {
  tl.to(chapters[from], { autoAlpha: 0, yPercent: -12, duration: 0.04, ease: 'power2.in' }, at)
    .fromTo(
      chapters[to],
      { autoAlpha: 0, yPercent: 12 },
      { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' },
      at + 0.035
    );
};

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      apps.forEach((app, index) => app.classList.toggle('lit', self.progress >= LAUNCH_AT[index]));
    },
  },
});

swapHeadline(timeline, 0, 1, 0.24);
swapHeadline(timeline, 1, 2, 0.44);
swapHeadline(timeline, 2, 3, 0.68);

timeline.to(wins[0], genieTo(0), 0.27);
timeline.fromTo(wins[1], openFrom(1), openTo(OPEN_DURATION), 0.28);

timeline.to(wins[1], genieTo(1), 0.42);
timeline.fromTo(wins[2], openFrom(2), openTo(0.14), 0.44);

timeline.to(wins[2], genieTo(2), 0.66);
timeline.fromTo(wins[3], openFrom(3), openTo(0.15), 0.68);

timeline.fromTo(
  dialog,
  { x: () => appCentres[3].x - dialogPoint.x, y: () => appCentres[3].y - dialogPoint.y, scale: 0.5, autoAlpha: 0, transformOrigin: '50% 100%' },
  { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: 0.09, ease: 'back.out(1.8)' },
  0.9
);

window.addEventListener('resize', () => {
  wins.forEach((win, index) => {
    basePoints[index].x = win.offsetLeft;
    basePoints[index].y = win.offsetTop;
  });
  dialogPoint.x = dialog.offsetLeft;
  dialogPoint.y = dialog.offsetTop;
  const desk = desktop.getBoundingClientRect();
  apps.forEach((app, index) => {
    const box = app.getBoundingClientRect();
    appCentres[index].x = box.left - desk.left + box.width / 2;
    appCentres[index].y = box.top - desk.top + box.height / 2;
  });
});
