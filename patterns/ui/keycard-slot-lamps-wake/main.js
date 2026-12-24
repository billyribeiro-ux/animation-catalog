import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CARD_HOVER_Y = -20; // clearly floating above the brass slot mouth
const CARD_SEAT_Y = 76; // seated firmly into slot while displaying foil band and room numeral
const BLIND_MAX_LIFT = -340; // lifts blinds cleanly into the pelmet housing
const SCRUB = 0.65;

const keycardGroup = document.getElementById('keycardGroup');
const cardShadow = document.getElementById('cardShadow');
const ledCore = document.getElementById('ledCore');
const ledHaloStandby = document.getElementById('ledHaloStandby');
const ledHaloGreen = document.getElementById('ledHaloGreen');
const circuitTrace = document.getElementById('circuitTrace');

const warmWallWash = document.getElementById('warmWallWash');
const coveStrip = document.getElementById('coveStrip');
const coveLight = document.getElementById('coveLight');
const floorWarmPool = document.getElementById('floorWarmPool');
const skyWarmLayer = document.getElementById('skyWarmLayer');
const corridorOverlay = document.getElementById('corridorOverlay');

const poolLamp1 = document.getElementById('poolLamp1');
const poolLamp2 = document.getElementById('poolLamp2');
const poolLamp3 = document.getElementById('poolLamp3');
const lamp1ShadeGlow = document.getElementById('lamp1ShadeGlow');
const lamp1RimGlow = document.getElementById('lamp1RimGlow');
const lamp2ShadeGlow = document.getElementById('lamp2ShadeGlow');
const lamp2Beam = document.getElementById('lamp2Beam');
const lamp3ShadeGlow = document.getElementById('lamp3ShadeGlow');
const lamp3RimGlow = document.getElementById('lamp3RimGlow');

const linenWarmOverlay = document.getElementById('linenWarmOverlay');
const pillowsWarmOverlay1 = document.getElementById('pillowsWarmOverlay1');
const pillowsWarmOverlay2 = document.getElementById('pillowsWarmOverlay2');
const throwWarm = document.getElementById('throwWarm');

const blindLeft = document.getElementById('blindLeft');
const blindRight = document.getElementById('blindRight');
const sheerBlind = document.getElementById('sheerBlind');
const motorLedLeft = document.getElementById('motorLedLeft');
const motorLedRight = document.getElementById('motorLedRight');

const statusPip = document.getElementById('statusPip');
const phaseLabel = document.getElementById('phaseLabel');
const phaseDeck = document.getElementById('phaseDeck');
const relayChip = document.getElementById('relayChip');
const lampsChip = document.getElementById('lampsChip');
const blindsChip = document.getElementById('blindsChip');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

function render(rawT) {
  const t = clamp01(rawT);

  // 1) Keycard slides in cleanly with a slight straightening tilt
  const insert = smooth(0.06, 0.52, t);
  const cardY = CARD_HOVER_Y + (CARD_SEAT_Y - CARD_HOVER_Y) * insert;
  const tilt = (1 - insert) * -7;
  keycardGroup.setAttribute('transform', `translate(0, ${cardY.toFixed(1)}) rotate(${tilt.toFixed(2)} 218 330)`);
  cardShadow.setAttribute('opacity', (0.48 * (1 - insert * 0.72)).toFixed(2));

  // 2) Slot LED flips decisively from amber-red standby to crisp emerald green at t ~ 0.38
  const relayOn = smooth(0.32, 0.45, t);
  ledHaloStandby.setAttribute('opacity', ((1 - relayOn) * 0.85).toFixed(2));
  ledHaloGreen.setAttribute('opacity', (relayOn * 0.96).toFixed(2));
  ledCore.setAttribute('fill', relayOn > 0.45 ? '#3de08c' : '#ff5e3a');
  statusPip.style.background = relayOn > 0.45 ? '#3de08c' : '#e06a50';
  statusPip.style.boxShadow =
    relayOn > 0.45 ? '0 0 12px rgba(61, 224, 140, 0.85)' : '0 0 10px rgba(224, 106, 80, 0.65)';

  // Circuit pulse runs briefly across the wall once relay latches
  const pulseIn = smooth(0.38, 0.58, t);
  const pulseFade = 1 - smooth(0.76, 0.94, t);
  circuitTrace.setAttribute('opacity', (pulseIn * pulseFade * 0.82).toFixed(2));
  circuitTrace.setAttribute('stroke-dashoffset', ((1 - pulseIn) * 100).toFixed(1));

  // 3) Staggered lamp warm-up: bedside -> sconce -> floor arc lamp
  const l1 = smooth(0.42, 0.64, t);
  const l2 = smooth(0.54, 0.76, t);
  const l3 = smooth(0.68, 0.92, t);
  const roomGlow = l1 * 0.32 + l2 * 0.28 + l3 * 0.4;

  poolLamp1.setAttribute('opacity', (l1 * 0.88).toFixed(2));
  lamp1ShadeGlow.setAttribute('opacity', (l1 * 0.85).toFixed(2));
  lamp1RimGlow.setAttribute('opacity', (l1 * 0.9).toFixed(2));

  poolLamp2.setAttribute('opacity', (l2 * 0.82).toFixed(2));
  lamp2ShadeGlow.setAttribute('opacity', (l2 * 0.88).toFixed(2));
  lamp2Beam.setAttribute('opacity', (l2 * 0.95).toFixed(2));

  poolLamp3.setAttribute('opacity', (l3 * 0.92).toFixed(2));
  lamp3ShadeGlow.setAttribute('opacity', (l3 * 0.88).toFixed(2));
  lamp3RimGlow.setAttribute('opacity', (l3 * 0.92).toFixed(2));

  // Warm ambient room wash, linen bounce, ceiling cove, floor pool
  warmWallWash.setAttribute('opacity', (roomGlow * 0.92).toFixed(2));
  coveStrip.setAttribute('opacity', (0.06 + roomGlow * 0.88).toFixed(2));
  coveLight.setAttribute('opacity', (roomGlow * 0.76).toFixed(2));
  floorWarmPool.setAttribute('opacity', (roomGlow * 0.92).toFixed(2));
  skyWarmLayer.setAttribute('opacity', smooth(0.56, 0.96, t).toFixed(2));
  corridorOverlay.setAttribute('opacity', (1 - roomGlow * 0.35).toFixed(2));

  linenWarmOverlay.setAttribute('opacity', (0.14 + roomGlow * 0.68).toFixed(2));
  pillowsWarmOverlay1.setAttribute('opacity', (0.16 + l1 * 0.74).toFixed(2));
  pillowsWarmOverlay2.setAttribute('opacity', (0.16 + l2 * 0.74).toFixed(2));
  throwWarm.setAttribute('opacity', (0.12 + roomGlow * 0.72).toFixed(2));

  // 4) Motorized blinds lift upward sequentially after power latches
  const bLeft = smooth(0.46, 0.88, t);
  const bRight = smooth(0.58, 0.98, t);
  const bSheer = smooth(0.62, 0.98, t);

  blindLeft.setAttribute('transform', `translate(0, ${(bLeft * BLIND_MAX_LIFT).toFixed(1)})`);
  blindRight.setAttribute('transform', `translate(0, ${(bRight * BLIND_MAX_LIFT).toFixed(1)})`);
  sheerBlind.setAttribute('transform', `translate(0, ${(bSheer * BLIND_MAX_LIFT * 0.75).toFixed(1)})`);

  motorLedLeft.setAttribute('fill', bLeft > 0.04 ? '#3de08c' : '#464b56');
  motorLedRight.setAttribute('fill', bRight > 0.04 ? '#3de08c' : '#464b56');

  // 5) HUD copy & live chips
  const lampsLit = (l1 > 0.3 ? 1 : 0) + (l2 > 0.3 ? 1 : 0) + (l3 > 0.3 ? 1 : 0);
  const blindPct = Math.round(10 + ((bLeft + bRight) / 2) * 80);

  lampsChip.textContent = `${lampsLit} / 3`;
  blindsChip.textContent = `${blindPct}%`;

  if (t < 0.34) {
    phaseLabel.textContent = '01 · Card hovering';
    phaseDeck.textContent =
      'The corridor lies quiet behind the door. Slide the brass-foil card home to close the relay and bring the room online.';
    relayChip.textContent = 'Standby';
    relayChip.style.color = '#f2b19e';
  } else if (t < 0.74) {
    phaseLabel.textContent = '02 · Relay latched';
    phaseDeck.textContent =
      'The slot LED turns green as power travels the brass conduit. Bedside shade and reading sconce warm first while blind motors engage.';
    relayChip.textContent = 'Green · ON';
    relayChip.style.color = '#6cf0aa';
  } else {
    phaseLabel.textContent = '03 · Suite awake';
    phaseDeck.textContent =
      'All three tungsten lamps pool across linen and oak flooring while both motorized blinds clear the dusk skyline.';
    relayChip.textContent = 'Active · ON';
    relayChip.style.color = '#6cf0aa';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { t: 0 };

render(0);

gsap.to(proxy, {
  t: 1,
  ease: 'none',
  onUpdate: () => render(proxy.t),
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? false : SCRUB,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
