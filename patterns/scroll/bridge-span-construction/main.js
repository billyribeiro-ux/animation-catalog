/**
 * Bridge-span construction.
 *
 * A sticky dusk scene builds a suspension bridge in engineering milestones: towers rise
 * from the cliff plateaus, the main cables are spun with DrawSVG, hangers drop from the
 * cable curve, the deck halves grow from both cliffs, and the span opens with lights and
 * a first crossing. One scrubbed timeline spans the whole scroll; the milestone rail and
 * completion readout are driven from progress thresholds in onUpdate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the build lags behind the scroll
const HANGER_COUNT = 21; // vertical hangers spun between the towers
const CABLE_SAG = 116; // px the main cable dips below the tower tops at midspan
const CAR_FROM = 1260; // x where the first crossing starts
const CAR_TO = 150; // x where it ends
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');
const hangersGroup = document.querySelector('[data-hangers]');
const lightsGroup = document.querySelector('[data-lights]');
const starsGroup = document.querySelector('[data-stars]');
const milestones = [...document.querySelectorAll('[data-milestone]')];
const pct = document.querySelector('[data-pct]');
const note = document.querySelector('[data-note]');
const fill = document.querySelector('[data-fill]');

const svgNS = 'http://www.w3.org/2000/svg';
const TOWER_X = [190, 1090];
const TOWER_TOP = 152;
const DECK_Y = 392;
const cableY = (x) => TOWER_TOP + CABLE_SAG * (1 - ((x - 640) / 450) ** 2);

// Hangers hang from the cable curve down to deck level, between the two towers.
const hangers = [];
for (let index = 0; index < HANGER_COUNT; index++) {
  const x = 250 + (index * 800) / (HANGER_COUNT - 1);
  const line = document.createElementNS(svgNS, 'line');
  line.setAttribute('x1', x);
  line.setAttribute('x2', x);
  line.setAttribute('y1', cableY(x));
  line.setAttribute('y2', DECK_Y);
  hangersGroup.appendChild(line);
  hangers.push(line);
}

// Strings of lights follow the cable once the span is dressed.
const lights = [];
for (let index = 0; index < 14; index++) {
  const x = 262 + (index * 756) / 13;
  const dot = document.createElementNS(svgNS, 'circle');
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', cableY(x) + 8);
  dot.setAttribute('r', 3.2);
  lightsGroup.appendChild(dot);
  lights.push(dot);
}

// A quiet field of stars.
for (let index = 0; index < 26; index++) {
  const star = document.createElementNS(svgNS, 'circle');
  star.setAttribute('cx', 40 + ((index * 197) % 1200));
  star.setAttribute('cy', 30 + ((index * 137) % 240));
  star.setAttribute('r', index % 5 === 0 ? 1.6 : 1);
  star.setAttribute('opacity', 0.25 + ((index * 37) % 50) / 100);
  starsGroup.appendChild(star);
}

// Starting states live outside the scrubbed timeline.
gsap.set('[data-tower]', { scaleY: 0, transformOrigin: '50% 100%' });
gsap.set(hangers, { scaleY: 0, transformOrigin: '50% 0%' });
gsap.set('[data-deck-half]', {
  scaleX: 0,
  transformOrigin: (index) => (index === 0 ? '0% 50%' : '100% 50%'),
});
gsap.set('[data-car]', { x: CAR_FROM });
gsap.set('[data-car]', { y: 366 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateHud(self.progress);
    },
  },
});

// Milestone 1 — towers rise from the plateaus.
timeline.fromTo(
  '[data-tower]',
  { scaleY: 0 },
  { scaleY: 1, duration: 0.14, stagger: 0.04, transformOrigin: '50% 100%' },
  0.02
);

// Milestone 2 — the main cables are spun anchor to anchor.
timeline.fromTo(
  '[data-cable]',
  { drawSVG: '0%' },
  { drawSVG: '100%', duration: 0.24, ease: 'power1.inOut', stagger: 0.02 },
  0.18
);

// Milestone 3 — hangers drop, then the deck halves grow to meet at midspan.
timeline
  .fromTo(hangers, { scaleY: 0 }, { scaleY: 1, duration: 0.14, ease: 'power2.out', stagger: 0.006 }, 0.42)
  .fromTo('[data-deck-half]', { scaleX: 0 }, { scaleX: 1, duration: 0.16, stagger: 0.03 }, 0.56);

// Milestone 4 — lights, beacons, and the first crossing.
timeline
  .fromTo(lights, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, stagger: 0.008 }, 0.76)
  .fromTo('[data-beacon]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.04 }, 0.74)
  .fromTo('[data-car]', { x: CAR_FROM }, { x: CAR_TO, duration: 0.18, ease: 'none' }, 0.8);

const STAGE_NOTES = [
  { at: 0.0, text: 'Survey complete — works begin' },
  { at: 0.02, text: 'Raising the towers' },
  { at: 0.18, text: 'Spinning the main cables' },
  { at: 0.42, text: 'Hanging the deck sections' },
  { at: 0.56, text: 'Joining the deck at midspan' },
  { at: 0.8, text: 'Load test — span open' },
];
const STAGE_DONE = [0.2, 0.44, 0.74, 0.9];

function updateHud(progress) {
  milestones.forEach((item, index) => {
    const done = progress >= STAGE_DONE[index];
    const active = !done && progress >= (STAGE_DONE[index - 1] || 0);
    item.classList.toggle('is-active', active);
    item.classList.toggle('is-done', done);
  });

  let current = STAGE_NOTES[0].text;
  for (const stage of STAGE_NOTES) if (progress >= stage.at) current = stage.text;
  note.textContent = current;

  pct.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: progress });
}
