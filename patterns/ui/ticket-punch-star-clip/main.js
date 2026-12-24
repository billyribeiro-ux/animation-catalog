import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ticketGroup = document.getElementById('ticketGroup');
const maskStar = document.getElementById('maskStar');
const maskCrimp = document.getElementById('maskCrimp');
const starRim = document.getElementById('starRim');
const starInnerShadow = document.getElementById('starInnerShadow');
const crimpHighlight = document.getElementById('crimpHighlight');
const validatedInkStamp = document.getElementById('validatedInkStamp');

const punchRig = document.getElementById('punchRig');
const upperJaw = document.getElementById('upperJaw');
const lowerJaw = document.getElementById('lowerJaw');
const returnSpring = document.getElementById('returnSpring');

const impactFx = document.getElementById('impactFx');
const shockRing = document.getElementById('shockRing');
const sparkRays = document.getElementById('sparkRays');

const starChadGroup = document.getElementById('starChadGroup');
const chadShadow = document.getElementById('chadShadow');
const flecksLayer = document.getElementById('flecksLayer');

const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('statusDot');
const serialProgress = document.getElementById('serialProgress');
const progressFill = document.getElementById('progressFill');
const stateWord = document.getElementById('stateWord');

// Deterministic flecks generated once
const SVG_NS = 'http://www.w3.org/2000/svg';
const flecks = [
  { dx: -95, dy: -98, rot: -140, s: 1.0, fill: '#f4ebd9', shape: 'tri' },
  { dx: -68, dy: -135, rot: 210, s: 0.78, fill: '#e8d7b6', shape: 'rect' },
  { dx: -24, dy: -120, rot: 85, s: 0.9, fill: '#f8f1e2', shape: 'tri' },
  { dx: 36, dy: -142, rot: -180, s: 0.72, fill: '#d5ab63', shape: 'rect' },
  { dx: 74, dy: -88, rot: 120, s: 0.85, fill: '#f4ebd9', shape: 'tri' },
  { dx: -118, dy: -16, rot: -95, s: 0.8, fill: '#e2d5bc', shape: 'rect' },
  { dx: -82, dy: 96, rot: 165, s: 0.88, fill: '#f4ebd9', shape: 'tri' },
  { dx: -28, dy: 118, rot: -220, s: 0.75, fill: '#a82c2c', shape: 'rect' },
  { dx: 52, dy: 106, rot: 132, s: 0.92, fill: '#f8f1e2', shape: 'tri' },
  { dx: 96, dy: 58, rot: -115, s: 0.74, fill: '#d5ab63', shape: 'rect' },
  { dx: 18, dy: -86, rot: 60, s: 0.65, fill: '#a82c2c', shape: 'tri' },
  { dx: -52, dy: 64, rot: 195, s: 0.7, fill: '#244b3c', shape: 'rect' },
];

const fleckEls = flecks.map((f) => {
  const el = document.createElementNS(SVG_NS, f.shape === 'tri' ? 'polygon' : 'rect');
  if (f.shape === 'tri') {
    el.setAttribute('points', '0,-8 7,6 -7,6');
  } else {
    el.setAttribute('x', '-6');
    el.setAttribute('y', '-3');
    el.setAttribute('width', '12');
    el.setAttribute('height', '6');
    el.setAttribute('rx', '1');
  }
  el.setAttribute('fill', f.fill);
  el.setAttribute('stroke', 'rgba(28,32,38,0.25)');
  el.setAttribute('stroke-width', '0.6');
  el.setAttribute('opacity', '0');
  flecksLayer.appendChild(el);
  return el;
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function render(rawP) {
  const p = clamp01(rawP);

  // Phases:
  // 0.00 -> 0.48: Punch drives left onto the card margin, jaws close cleanly at 0.50
  // 0.50 -> 0.56: Bite peak — star chad bursts out, shock ring peaks, crimp marks cut in
  // 0.58 -> 1.00: Punch retracts upward-right, ticket slides forward validated with star hole & fallen chad
  const enter = smooth(0.0, 0.48, p);
  const exit = smooth(0.56, 1.0, p);
  const bitePulse = Math.exp(-Math.pow((p - 0.5) / 0.13, 2));
  const punched = p >= 0.46 ? smooth(0.46, 0.52, p) : 0;

  // Ticket subtle recoil during bite, then emerges forward validated
  const ticketX = lerp(74, 62, enter) + lerp(0, 44, exit) - bitePulse * 6;
  const ticketY = lerp(182, 180, enter) + lerp(0, -18, exit) + bitePulse * 3;
  const ticketRot = lerp(0, -1.8, enter) + lerp(0, -2.6, exit) + bitePulse * 1.4;
  ticketGroup.setAttribute(
    'transform',
    `translate(${ticketX.toFixed(2)}, ${ticketY.toFixed(2)}) rotate(${ticketRot.toFixed(2)}, 249, 128)`
  );

  // Pasteur punch movement: poised cleanly inside frame -> swallows card -> withdraws clear of crimped edge
  const rigX = lerp(692, 608, enter) + lerp(0, 126, exit);
  const rigY = lerp(228, 306, enter) + lerp(0, -108, exit);
  const rigRot = lerp(-12, -2, enter) + lerp(0, -10, exit);
  const rigScale = lerp(0.84, 0.94, enter) + lerp(0, -0.1, exit);
  punchRig.setAttribute(
    'transform',
    `translate(${rigX.toFixed(2)}, ${rigY.toFixed(2)}) rotate(${rigRot.toFixed(2)}) scale(${rigScale.toFixed(3)})`
  );

  // Jaw angle: wide open -> clamped tight at 0.5 -> relaxes partially open
  const upperAngle = lerp(-20, 0, enter) + lerp(0, -18, exit);
  const lowerAngle = lerp(18, 0, enter) + lerp(0, 15, exit);
  upperJaw.setAttribute('transform', `rotate(${upperAngle.toFixed(2)})`);
  lowerJaw.setAttribute('transform', `rotate(${lowerAngle.toFixed(2)})`);
  returnSpring.setAttribute('transform', `scale(${(1 + bitePulse * 0.14).toFixed(3)}, ${(1 - bitePulse * 0.16).toFixed(3)})`);

  // Perforation star hole & crimped right border
  maskStar.setAttribute('opacity', punched.toFixed(3));
  maskCrimp.setAttribute('opacity', punched.toFixed(3));
  starRim.setAttribute('opacity', (punched * 0.9).toFixed(3));
  starInnerShadow.setAttribute('opacity', (punched * 0.95).toFixed(3));
  crimpHighlight.setAttribute('opacity', (punched * 0.85).toFixed(3));

  // Inked VALIDÉ stamp emerges inside open lower stub area
  const stampAlpha = smooth(0.62, 0.88, p);
  const stampScale = lerp(1.18, 1.0, stampAlpha);
  validatedInkStamp.setAttribute('opacity', stampAlpha.toFixed(3));
  validatedInkStamp.setAttribute('transform', `translate(405, 194) rotate(-5) scale(${stampScale.toFixed(3)})`);

  // Impact glow + concentric ring at mid-clip
  impactFx.setAttribute('opacity', (bitePulse * 0.95).toFixed(3));
  const ringR = 26 + smooth(0.38, 0.68, p) * 76;
  shockRing.setAttribute('r', ringR.toFixed(1));
  shockRing.setAttribute('stroke-opacity', (bitePulse * 0.92).toFixed(3));
  sparkRays.setAttribute('transform', `scale(${(0.75 + bitePulse * 0.48).toFixed(3)})`);

  // Ejected star chad: hidden before clip, springs cleanly ABOVE jaws at 0.5, lands peacefully below ticket at 1.0
  if (p < 0.34) {
    starChadGroup.setAttribute('transform', 'translate(477, 310) scale(0)');
    starChadGroup.setAttribute('opacity', '0');
  } else {
    const burst = smooth(0.34, 0.48, p);
    const fall = smooth(0.5, 0.98, p);
    const cx = p <= 0.5 ? lerp(474, 434, burst) : lerp(434, 594, fall);
    const cy = p <= 0.5 ? lerp(310, 212, burst) : lerp(212, 464, fall) - Math.sin(fall * Math.PI) * 38;
    const rot = lerp(-35, 196, smooth(0.34, 1.0, p));
    const scale = lerp(0.55, 1.32, bitePulse) * (1 - fall * 0.24) + (p > 0.6 ? 0.14 : 0);
    starChadGroup.setAttribute('opacity', smooth(0.34, 0.42, p).toFixed(3));
    starChadGroup.setAttribute(
      'transform',
      `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`
    );
    chadShadow.setAttribute('opacity', (smooth(0.75, 0.98, p) * 0.72).toFixed(3));
    chadShadow.setAttribute('transform', `rotate(${(-rot).toFixed(1)}) translate(0, 24)`);
  }

  // Secondary flying paper flecks
  const fleckLife = smooth(0.36, 0.5, p) * (1 - smooth(0.68, 0.92, p));
  const fleckTravel = smooth(0.36, 0.86, p);
  flecks.forEach((f, i) => {
    const el = fleckEls[i];
    if (fleckLife <= 0.01) {
      el.setAttribute('opacity', '0');
      return;
    }
    const x = 476 + f.dx * fleckTravel * 1.15;
    const y = 304 + f.dy * fleckTravel * 1.1 + fleckTravel * fleckTravel * 52;
    const rot = f.rot * fleckTravel;
    const sc = f.s * (0.7 + 0.55 * Math.sin(fleckTravel * Math.PI));
    el.setAttribute('opacity', (fleckLife * 0.95).toFixed(3));
    el.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sc.toFixed(3)})`);
  });

  // Readout state sync
  const pct = Math.round(p * 100);
  serialProgress.textContent = `${String(pct).padStart(2, '0')}%`;
  progressFill.style.width = `${pct}%`;

  if (p < 0.28) {
    statusText.textContent = 'Awaiting clip';
    statusDot.style.background = '#d5ab63';
    stateWord.textContent = 'Blank';
  } else if (p < 0.72) {
    statusText.textContent = 'Die biting card';
    statusDot.style.background = '#ff7b3b';
    stateWord.textContent = 'Clipping';
  } else {
    statusText.textContent = 'Star validated';
    statusDot.style.background = '#53b784';
    stateWord.textContent = 'Punched';
  }
}

// Initial paint
render(0);

const proxy = { p: 0 };

if (REDUCED) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
