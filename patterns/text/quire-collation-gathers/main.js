/**
 * Quire Collation Gathers.
 * Six folded octavo gathers begin fanned across a bindery bench. Scroll drops each gather
 * onto a brass squaring jig in signature order (A through F), updating the collation formula
 * card and catchword check, before a knock-down beat squares the finished booklet.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the collation motion lags behind scroll
const DROP_HEIGHT = 56; // pixels a gather lifts above the stack before seating
const STACK_STEP = 5; // vertical pixel thickness per seated gather in the stack
const KNOCK_START = 0.8; // scroll progress where the knock-down squaring beat begins
// ---------------------------------------------------------------------------------------------

const GATHERS = [
  {
    sig: 'A',
    folio: 'A1 · PP. 1–16',
    chapter: 'I. OF THE FOLD',
    text: 'Every octavo sheet is folded thrice against the grain so the head bolts hold square on the bench.',
    catchword: 'PRESSWORK',
    fanX: -435,
    fanY: 22,
    fanRot: -11,
    looseX: -5,
    looseY: 3,
    looseRot: -1.8,
  },
  {
    sig: 'B',
    folio: 'B1 · PP. 17–32',
    chapter: 'II. PRESSWORK',
    text: 'Presswork begins only when the inner and outer formes register within a hair of the tympan points.',
    catchword: 'SIGNATURE',
    fanX: -265,
    fanY: -6,
    fanRot: -6.5,
    looseX: 4,
    looseY: -2,
    looseRot: 1.4,
  },
  {
    sig: 'C',
    folio: 'C1 · PP. 33–48',
    chapter: 'III. SIGNATURES',
    text: 'Signature letters in vermilion anchor the foot of each first recto so the gatherer never loses rank.',
    catchword: 'CATCHWORD',
    fanX: -90,
    fanY: -18,
    fanRot: -2.2,
    looseX: -4,
    looseY: 2,
    looseRot: -1.2,
  },
  {
    sig: 'D',
    folio: 'D1 · PP. 49–64',
    chapter: 'IV. CATCHWORDS',
    text: 'Catchwords repeat the opening syllable of the following gather, verifying sequence at a single glance.',
    catchword: 'SEWING',
    fanX: 90,
    fanY: -18,
    fanRot: 2.2,
    looseX: 5,
    looseY: -3,
    looseRot: 1.7,
  },
  {
    sig: 'E',
    folio: 'E1 · PP. 65–80',
    chapter: 'V. THE SEWING',
    text: 'Sewing cords cross the kettle-stitch stations only after every gather has been knocked square to the jig.',
    catchword: 'COLOPHON',
    fanX: 265,
    fanY: -6,
    fanRot: 6.5,
    looseX: -3,
    looseY: 2,
    looseRot: -1.1,
  },
  {
    sig: 'F',
    folio: 'F1 · PP. 81–96',
    chapter: 'VI. COLOPHON',
    text: 'Colophon and collation formula close the quire: six gathers of eight leaves, forty-eight leaves true.',
    catchword: 'FINIS',
    fanX: 435,
    fanY: 22,
    fanRot: 11,
    looseX: 3,
    looseY: -2,
    looseRot: 1.3,
  },
];

// Schedule each gather's drop window so that at p = 0.50:
// A, B, C, D are seated (4 gathers), E is mid-drop (~35% down), and F waits on the bench.
const WINDOWS = [
  [0.02, 0.13],
  [0.13, 0.24],
  [0.24, 0.35],
  [0.35, 0.46],
  [0.46, 0.6],
  [0.62, 0.76],
];

const container = document.querySelector('[data-gathers]');
const shadowEl = document.querySelector('[data-shadow]');
const bandEl = document.querySelector('[data-band]');
const formulaEl = document.querySelector('[data-formula]');
const statusEl = document.querySelector('[data-status]');
const catchLabelEl = document.querySelector('[data-catch-label]');
const catchWordEl = document.querySelector('[data-catch-word]');
const stageLabelEl = document.querySelector('[data-stage-label]');
const fillEl = document.querySelector('[data-fill]');
const pipEls = [...document.querySelectorAll('[data-pip]')];

const gatherEls = GATHERS.map((g, index) => {
  const el = document.createElement('article');
  el.className = 'gather';
  el.innerHTML = `
    <div class="gather-head">
      <span class="gather-running">TRACTATUS · OCTAVO</span>
      <span class="gather-folio">${g.folio}</span>
    </div>
    <div class="gather-body">
      <h2 class="gather-chapter">${g.chapter}</h2>
      <p class="gather-text">${g.text}</p>
      <div class="gather-rule-lines" aria-hidden="true">
        <span style="width: 96%"></span>
        <span style="width: 88%"></span>
        <span style="width: 92%"></span>
        <span style="width: 70%"></span>
      </div>
    </div>
    <div class="gather-foot">
      <span class="gather-leaves">8 LEAVES</span>
      <span class="gather-sig">${g.sig}</span>
      <span class="gather-catch">${g.catchword}</span>
    </div>
  `;
  el.style.zIndex = String(5 + index);
  container.appendChild(el);
  return el;
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function render(rawP) {
  const p = clamp01(rawP);
  const knockT = clamp01((p - KNOCK_START) / (1 - KNOCK_START));
  const knockEase = smooth(knockT);
  // Subtle physical tap-down bounce during the knock-down beat
  const knockBounce = Math.sin(knockT * Math.PI) * (1 - knockT) * 14;

  let seatedCount = 0;
  let droppingIndex = -1;
  let shadowOpacity = 0;
  let shadowScale = 1;

  GATHERS.forEach((g, i) => {
    const [start, end] = WINDOWS[i];
    const local = clamp01((p - start) / (end - start));

    const stackY = -i * STACK_STEP;
    const stackX = i * 1.4;

    if (local <= 0) {
      // Resting fanned on the bench
      gsap.set(gatherEls[i], {
        x: g.fanX,
        y: g.fanY,
        rotation: g.fanRot,
        scale: 0.94,
        zIndex: 5 + i,
      });
    } else if (local < 1) {
      // Mid-drop: arcs up and drops onto the stack
      droppingIndex = i;
      const moveT = smooth(local);
      const lift = Math.sin(local * Math.PI);
      const x = lerp(g.fanX, stackX + g.looseX, moveT);
      const y = lerp(g.fanY, stackY + g.looseY, moveT) - lift * DROP_HEIGHT;
      const rot = lerp(g.fanRot, g.looseRot, moveT) + lift * 4.5;
      const scale = lerp(0.94, 1.0, moveT) + lift * 0.055;

      gsap.set(gatherEls[i], {
        x,
        y,
        rotation: rot,
        scale,
        zIndex: 30,
      });

      shadowOpacity = lift * 0.85;
      shadowScale = 1 - lift * 0.14;
    } else {
      // Seated in the stack; knock-down beat squares loose offsets to exact 0
      seatedCount += 1;
      const x = stackX + g.looseX * (1 - knockEase);
      const y = stackY + g.looseY * (1 - knockEase) - knockBounce * (0.35 + i * 0.1);
      const rot = g.looseRot * (1 - knockEase);

      gsap.set(gatherEls[i], {
        x,
        y,
        rotation: rot,
        scale: 1,
        zIndex: 10 + i,
      });
    }
  });

  gsap.set(shadowEl, {
    opacity: shadowOpacity,
    scale: shadowScale,
    y: -seatedCount * STACK_STEP + 10,
  });

  // Booklet band appears once the knock-down squares the stack
  const bandT = clamp01((knockT - 0.55) / 0.45);
  gsap.set(bandEl, {
    opacity: bandT,
    scaleX: lerp(0.92, 1, bandT),
    y: -((GATHERS.length - 1) * STACK_STEP),
  });

  // Update signature pips
  pipEls.forEach((pip, i) => {
    pip.classList.toggle('is-seated', i < seatedCount);
    pip.classList.toggle('is-dropping', i === droppingIndex);
  });

  // Update formula card text so it always agrees with the visual stack
  const isTrue = knockT >= 0.85;
  statusEl.classList.toggle('is-true', isTrue);

  if (seatedCount === 0 && droppingIndex === -1) {
    statusEl.textContent = 'FANNED';
    formulaEl.innerHTML = 'A–F⁸ · <em>0 / 6</em> SEATED';
    catchLabelEl.textContent = 'BENCH READY · 48 LEAVES';
    catchWordEl.textContent = 'A1 · PROEM';
    stageLabelEl.textContent = '01 · GATHERS FANNED';
  } else if (isTrue) {
    statusEl.textContent = 'TRUE';
    formulaEl.innerHTML = 'A–F⁸ · <em>48 LL.</em> · TRUE';
    catchLabelEl.textContent = 'ALL CATCHWORDS AGREED';
    catchWordEl.textContent = 'F8 · FINIS';
    stageLabelEl.textContent = '03 · BOOKLET SQUARED';
  } else if (droppingIndex >= 0) {
    const active = GATHERS[droppingIndex];
    const seatedRange = seatedCount > 0 ? `A–${GATHERS[seatedCount - 1].sig}⁸` : 'STACK';
    statusEl.textContent = `${active.sig} DROPPING`;
    formulaEl.innerHTML = `${seatedRange} · <em>${active.sig}</em> IN FLIGHT`;
    const prevCatch = seatedCount > 0 ? GATHERS[seatedCount - 1].catchword : 'PROEM';
    catchLabelEl.textContent = `${seatedCount} OF 6 SEATED · CATCHWORD`;
    catchWordEl.textContent = `${prevCatch} → ${active.sig}1`;
    stageLabelEl.textContent = `02 · COLLATING GATHER ${active.sig}`;
  } else {
    statusEl.textContent = 'SQUARING';
    formulaEl.innerHTML = 'A–F⁸ · <em>KNOCK-DOWN</em>';
    catchLabelEl.textContent = '6 OF 6 SEATED · JOGGING SPINE';
    catchWordEl.textContent = 'F8 · FINIS';
    stageLabelEl.textContent = '03 · KNOCK-DOWN BEAT';
  }

  gsap.set(fillEl, { scaleX: p });
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { p: 0 };

// Initial paint before scroll
render(0);

gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate: () => render(state.p),
});
