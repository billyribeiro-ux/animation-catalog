import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Exact 3-4-5 relativistic geometry: beta = 0.80c -> gamma = 5/3 = 1.6667
const Y_TOP = 200;
const Y_BOT = 356;
const L = Y_BOT - Y_TOP; // 156px

const PLAT_X = 198;
const CAR_X0 = 593;
const CAR_RUN = 416; // 2 * (4/3) * 156 = 416px -> mid apex at 801, end at 1009

// Minkowski world-line constants (1.0 proper tick = 96px)
const MW_OX = 190;
const MW_OY = 646;
const MW_UNIT = 96;
const GAMMA = 5 / 3;
const BETA = 0.8;

// Pre-build invariant hyperbola: c^2 t^2 - x^2 = 1 from x = 0 to x = beta * gamma
const hyperbolaEl = document.getElementById('hyperbola');
{
  const pts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const xVal = (i / steps) * (BETA * GAMMA);
    const tVal = Math.sqrt(1 + xVal * xVal);
    const sx = MW_OX + xVal * MW_UNIT;
    const sy = MW_OY - tVal * MW_UNIT;
    pts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`);
  }
  hyperbolaEl.setAttribute('d', pts.join(' '));
}

// Element references
const platPhoton = document.getElementById('plat-photon');
const platTrail = document.getElementById('plat-trail');
const platFlash = document.getElementById('plat-flash');
const platPips = [
  document.getElementById('pp-0'),
  document.getElementById('pp-1'),
  document.getElementById('pp-2'),
];

const railcar = document.getElementById('railcar');
const ghostMid = document.getElementById('ghost-mid');
const carPath = document.getElementById('car-path');
const carPhoton = document.getElementById('car-photon');
const carFlash = document.getElementById('car-flash');
const triShade = document.getElementById('tri-shade');
const triAlt = document.getElementById('tri-alt');
const triCorner = document.getElementById('tri-corner');
const triLabels = document.getElementById('tri-labels');

const wlPlat = document.getElementById('wl-plat');
const wlCar = document.getElementById('wl-car');
const wlPlatDot = document.getElementById('wl-plat-dot');
const wlCarDot = document.getElementById('wl-car-dot');
const wlTicksPlat = document.getElementById('wl-ticks-plat');
const wlEndLabels = document.getElementById('wl-end-labels');
const simLine = document.getElementById('sim-line');

const barPlatFill = document.getElementById('bar-plat-fill');
const barCarFill = document.getElementById('bar-car-fill');
const barPlatVal = document.getElementById('bar-plat-val');
const barCarVal = document.getElementById('bar-car-val');

const roTau = document.getElementById('ro-tau');
const roTprime = document.getElementById('ro-tprime');
const phaseCaption = document.getElementById('phase-caption');
const progressFill = document.getElementById('progress-fill');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Triangle wave: legs 0..1 up, 1..2 down, 2..3 up, ...
function bounceY(halfTrips) {
  const k = Math.floor(halfTrips);
  const f = halfTrips - k;
  return k % 2 === 0 ? Y_BOT - f * L : Y_TOP + f * L;
}

function render(p) {
  const u = clamp01(p);

  // Railcar completes EXACTLY 1.0 full tick (2 diagonal legs: 0 -> 1 up, 1 -> 2 down)
  const carHalfTrips = u * 2;
  const carX = CAR_X0 + u * CAR_RUN;
  const carY = bounceY(carHalfTrips);

  // Platform photon travels at identical speed c -> gamma * 2 = 3.333 half-trips (1.667 full ticks)
  const platHalfTrips = u * 2 * GAMMA;
  const platY = bounceY(platHalfTrips);

  // Update platform clock photon & vertical cumulative trail
  platPhoton.setAttribute('cy', platY.toFixed(1));
  if (platHalfTrips <= 1) {
    platTrail.setAttribute('y1', String(Y_BOT));
    platTrail.setAttribute('y2', platY.toFixed(1));
  } else {
    platTrail.setAttribute('y1', String(Y_BOT));
    platTrail.setAttribute('y2', String(Y_TOP));
  }

  // Platform reflection indicator pips (light up as each mirror reflection occurs)
  const bounces = Math.floor(platHalfTrips + 0.01);
  platPips.forEach((pip, i) => {
    pip.setAttribute('fill', bounces > i ? '#60c9e8' : '#1d242c');
  });

  // Brief crisp bounce flash when near integer half-trip
  const platNear = Math.abs(platHalfTrips - Math.round(platHalfTrips));
  const platFlashOp = platHalfTrips > 0.05 && platNear < 0.09 ? (1 - platNear / 0.09) * 0.85 : 0;
  platFlash.setAttribute('cy', (Math.round(platHalfTrips) % 2 === 0 ? Y_BOT : Y_TOP).toFixed(1));
  platFlash.setAttribute('r', (6 + (1 - platFlashOp) * 14).toFixed(1));
  platFlash.setAttribute('opacity', platFlashOp.toFixed(2));

  // Update moving railcar position & single diagonal photon dot
  railcar.setAttribute('transform', `translate(${carX.toFixed(1)}, 0)`);
  carPhoton.setAttribute('cx', carX.toFixed(1));
  carPhoton.setAttribute('cy', carY.toFixed(1));

  // Diagonal trace polyline
  if (u <= 0.5) {
    carPath.setAttribute('points', `${CAR_X0},${Y_BOT} ${carX.toFixed(1)},${carY.toFixed(1)}`);
  } else {
    const midX = CAR_X0 + CAR_RUN * 0.5;
    carPath.setAttribute(
      'points',
      `${CAR_X0},${Y_BOT} ${midX},${Y_TOP} ${carX.toFixed(1)},${carY.toFixed(1)}`
    );
  }

  // Railcar apex flash right around p = 0.5 and landing flash at p = 1.0
  const apexDist = Math.abs(u - 0.5);
  const endDist = Math.abs(u - 1.0);
  if (apexDist < 0.06) {
    const t = 1 - apexDist / 0.06;
    carFlash.setAttribute('cx', String(CAR_X0 + CAR_RUN * 0.5));
    carFlash.setAttribute('cy', String(Y_TOP));
    carFlash.setAttribute('r', (7 + (1 - t) * 16).toFixed(1));
    carFlash.setAttribute('opacity', (t * 0.9).toFixed(2));
  } else if (u > 0.94 && endDist < 0.06) {
    const t = 1 - endDist / 0.06;
    carFlash.setAttribute('cx', String(CAR_X0 + CAR_RUN));
    carFlash.setAttribute('cy', String(Y_BOT));
    carFlash.setAttribute('r', (7 + (1 - t) * 16).toFixed(1));
    carFlash.setAttribute('opacity', (t * 0.85).toFixed(2));
  } else {
    carFlash.setAttribute('opacity', '0');
  }

  // Mid ghost car & 3-4-5 right triangle proof reveal sharply as apex bounce hits
  const triT = smooth(0.42, 0.54, u);
  ghostMid.setAttribute('opacity', (triT * 0.9).toFixed(2));
  triShade.setAttribute('opacity', triT.toFixed(2));
  triAlt.setAttribute('opacity', triT.toFixed(2));
  triCorner.setAttribute('opacity', triT.toFixed(2));
  triLabels.setAttribute('opacity', triT.toFixed(2));

  // Minkowski twin world-lines grow directly in lockstep with coordinate time u
  const ctEnd = u * GAMMA; // 0 -> 1.667
  const xEnd = ctEnd * BETA; // 0 -> 1.333

  const platTipY = MW_OY - ctEnd * MW_UNIT;
  const carTipX = MW_OX + xEnd * MW_UNIT;
  const carTipY = MW_OY - ctEnd * MW_UNIT;

  wlPlat.setAttribute('y2', platTipY.toFixed(1));
  wlPlatDot.setAttribute('cy', platTipY.toFixed(1));

  wlCar.setAttribute('x2', carTipX.toFixed(1));
  wlCar.setAttribute('y2', carTipY.toFixed(1));
  wlCarDot.setAttribute('cx', carTipX.toFixed(1));
  wlCarDot.setAttribute('cy', carTipY.toFixed(1));

  wlTicksPlat.setAttribute('opacity', smooth(0.32, 0.58, u).toFixed(2));
  hyperbolaEl.setAttribute('opacity', smooth(0.56, 0.86, u).toFixed(2));
  simLine.setAttribute('opacity', smooth(0.76, 0.94, u).toFixed(2));
  wlEndLabels.setAttribute('opacity', smooth(0.80, 0.96, u).toFixed(2));

  // Compare single-tick path length required for 1 full bounce: Platform 2L = 6 vs Railcar diagonal = 10
  const platSingleBar = clamp01(u * 1.15) * 0.6;
  const carSingleBar = clamp01(u * 1.0) * 1.0;
  barPlatFill.setAttribute('width', (platSingleBar * 502).toFixed(1));
  barCarFill.setAttribute('width', (carSingleBar * 502).toFixed(1));
  barPlatVal.textContent = `${(platSingleBar * 10).toFixed(2)} / 6.00`;
  barCarVal.textContent = `${(carSingleBar * 10).toFixed(2)} / 10.00`;

  // Top telemetry readouts
  const tau = u * GAMMA;
  const tPrime = u * 1.0;
  roTau.textContent = tau.toFixed(2);
  roTprime.textContent = tPrime.toFixed(2);

  if (u < 0.2) {
    phaseCaption.innerHTML = 'Stage 01 — Photons poised at launch mirrors, <span class="sym">t</span> = 0';
  } else if (u < 0.6) {
    phaseCaption.textContent = 'Stage 02 — Moving photon traces diagonal 3–4–5 path while platform ticks ahead';
  } else {
    phaseCaption.innerHTML = 'Stage 03 — Twin world-lines split: <span class="sym">t′</span> = 1.00 railcar tick equals <span class="sym">τ</span> = 1.67 on the platform';
  }

  progressFill.style.transform = `scaleX(${u.toFixed(4)})`;
}

// Initial state
render(0);

const proxy = { p: 0 };
const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const tween = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
      invalidateOnRefresh: true,
    },
  });
  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
  };
});

mm.add('(prefers-reduced-motion: reduce)', () => {
  const st = ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress),
  });
  render(0.5);
  return () => st.kill();
});
