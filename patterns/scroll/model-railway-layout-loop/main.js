import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = (id) => document.getElementById(id);

const loopPath = el('loopPath');
const TOTAL_LEN = loopPath.getTotalLength();

const nodes = {
  blkA: el('blkA'),
  blkAGlow: el('blkAGlow'),
  blkB: el('blkB'),
  blkBGlow: el('blkBGlow'),
  blkC: el('blkC'),
  blkD: el('blkD'),
  traceC: el('traceC'),
  traceD: el('traceD'),
  viaductAura: el('viaductAura'),
  viaductReflection: el('viaductReflection'),
  canopyGlow: el('canopyGlow'),
  headlightCone: el('headlightCone'),
  locoCabWin: el('locoCabWin'),
  locoLamp: el('locoLamp'),
  locoSteam1: el('locoSteam1'),
  locoSteam2: el('locoSteam2'),
  loco: el('loco'),
  car1: el('car1'),
  car2: el('car2'),
  car3: el('car3'),
  spillWU: el('spillWU'),
  spillWL: el('spillWL'),
  spillEU: el('spillEU'),
  spillEL: el('spillEL'),
  cabWU: el('cabWU'),
  cabWL: el('cabWL'),
  cabEU: el('cabEU'),
  cabEL: el('cabEL'),
  sigA: el('sigA'),
  sigB: el('sigB'),
  sigC: el('sigC'),
  sigD: el('sigD'),
  fLed0: el('fLed0'),
  fLed1: el('fLed1'),
  fLed2: el('fLed2'),
  fLed3: el('fLed3'),
  pillA: el('pillA'),
  pillB: el('pillB'),
  pillC: el('pillC'),
  pillD: el('pillD'),
  ctrlStatus: el('ctrlStatus'),
  ctrlVolts: el('ctrlVolts'),
  headline: el('headline'),
  deck: el('deck'),
  pctLabel: el('pctLabel'),
  scrollFill: el('scrollFill'),
};

const coachWins = [...document.querySelectorAll('.coachWin')];
const canopyLamps = [...document.querySelectorAll('#canopyLamps circle')];
const viaductLamps = [...document.querySelectorAll('#viaductLamps circle')];
const cWinA = [...document.querySelectorAll('.cWinA')];
const cWinB = [...document.querySelectorAll('.cWinB')];
const cWinC = [...document.querySelectorAll('.cWinC')];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Place one rolling stock unit cleanly on the SVG loop path with exact tangent heading
function placeUnit(node, distRaw) {
  let d = ((distRaw % TOTAL_LEN) + TOTAL_LEN) % TOTAL_LEN;
  const pt = loopPath.getPointAtLength(d);
  const ahead = loopPath.getPointAtLength((d + 4) % TOTAL_LEN);
  const angle = (Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180) / Math.PI;
  node.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
}

function setLed(circle, pill, on) {
  if (on) {
    circle.setAttribute('fill', '#ffa53d');
    pill.classList.add('on');
  } else {
    circle.setAttribute('fill', '#3a332e');
    pill.classList.remove('on');
  }
}

function setSignal(node, live) {
  node.setAttribute('fill', live ? '#44d07d' : '#c93c32');
}

function render(rawP) {
  const p = clamp(rawP, 0, 1);

  // Circuit ramp-ups staggered cleanly across the scroll range:
  // A (Station Canopy) lights immediately 0.08 -> 0.28
  // B (Gilt Viaduct) lights 0.26 -> 0.48
  // C (East Tunnel Arc) lights 0.54 -> 0.76
  // D (West Tunnel Arc + Full Loop) lights 0.72 -> 0.94
  const cA = smooth(0.08, 0.28, p);
  const cB = smooth(0.26, 0.48, p);
  const cC = smooth(0.54, 0.76, p);
  const cD = smooth(0.72, 0.94, p);

  // Energized rails & ambient track glow
  nodes.blkA.setAttribute('opacity', (cA * 0.92).toFixed(2));
  nodes.blkAGlow.setAttribute('opacity', (cA * 0.34).toFixed(2));
  nodes.blkB.setAttribute('opacity', (cB * 0.92).toFixed(2));
  nodes.blkBGlow.setAttribute('opacity', (cB * 0.38).toFixed(2));
  nodes.blkC.setAttribute('opacity', (cC * 0.75).toFixed(2));
  nodes.blkD.setAttribute('opacity', (cD * 0.75).toFixed(2));
  nodes.traceC.setAttribute('opacity', (cC * 0.46).toFixed(2));
  nodes.traceD.setAttribute('opacity', (cD * 0.46).toFixed(2));

  // Gilt viaduct warms dramatically with golden river reflection
  nodes.viaductAura.setAttribute('opacity', (cB * 0.28).toFixed(2));
  nodes.viaductReflection.setAttribute('opacity', (cB * 0.85).toFixed(2));
  viaductLamps.forEach((l) => l.setAttribute('fill', cB > 0.3 ? '#ffe6a3' : '#4f483b'));

  // Station canopy lamps & golden platform wash
  nodes.canopyGlow.setAttribute('opacity', (cA * 0.82).toFixed(2));
  canopyLamps.forEach((l) => l.setAttribute('fill', cA > 0.3 ? '#ffe49e' : '#4f483d'));

  // Village cottage & signal box windows switch warm as nearby circuits come live
  cWinA.forEach((w) => w.setAttribute('fill', cA > 0.35 ? '#ffd27a' : '#2a2d33'));
  cWinB.forEach((w) => w.setAttribute('fill', cB > 0.45 ? '#ffd27a' : '#2a2d33'));
  cWinC.forEach((w) => w.setAttribute('fill', cC > 0.45 ? '#ffca66' : '#25282e'));

  // Signals flip crimson -> emerald green per energized section
  setSignal(nodes.sigA, cA > 0.45);
  setSignal(nodes.sigB, cB > 0.45);
  setSignal(nodes.sigC, cC > 0.45);
  setSignal(nodes.sigD, cD > 0.45);

  // Train journey along loop:
  // p=0.00 -> parked cleanly in front of Alder Cross Station (d = 210, heading right-left across front)
  // p=0.50 -> steaming right across the center of the Gilt Viaduct! (approx d = 0.505 * TOTAL_LEN)
  // p=1.00 -> full loop completed & gliding proudly out along the illuminated station front! (approx d = 1.07 * TOTAL_LEN)
  const locoDist = lerp(240, 240 + TOTAL_LEN * 1.07, p);
  const CAR_SPACING = 52;
  placeUnit(nodes.loco, locoDist);
  placeUnit(nodes.car1, locoDist - CAR_SPACING);
  placeUnit(nodes.car2, locoDist - CAR_SPACING * 2);
  placeUnit(nodes.car3, locoDist - CAR_SPACING * 3);

  // Train illumination & steam wakes up once Block A energizes
  const trainPower = smooth(0.06, 0.24, p);
  nodes.headlightCone.setAttribute('opacity', (trainPower * 0.92).toFixed(2));
  nodes.locoCabWin.setAttribute('fill', trainPower > 0.25 ? '#ffe394' : '#2b2621');
  nodes.locoLamp.setAttribute('fill', trainPower > 0.25 ? '#fff8d4' : '#595040');
  coachWins.forEach((cw) => cw.setAttribute('fill', trainPower > 0.25 ? '#ffd67d' : '#2c2420'));
  nodes.locoSteam1.setAttribute('opacity', (trainPower * 0.58).toFixed(2));
  nodes.locoSteam2.setAttribute('opacity', (trainPower * 0.34).toFixed(2));

  // Warm golden cab-window spill radiates inside ALL FOUR stone tunnel mouths!
  // West portals light gently as B/D energize, East portals blaze as C energizes,
  // reaching unmistakable cozy warmth in EVERY tunnel mouth by end still (p=1).
  const warmWU = clamp(cB * 0.45 + cD * 0.55);
  const warmWL = clamp(cA * 0.3 + cD * 0.7);
  const warmEU = clamp(cB * 0.35 + cC * 0.65);
  const warmEL = clamp(cC * 0.85 + cD * 0.15);

  nodes.spillWU.setAttribute('opacity', (warmWU * 0.92).toFixed(2));
  nodes.spillWL.setAttribute('opacity', (warmWL * 0.92).toFixed(2));
  nodes.spillEU.setAttribute('opacity', (warmEU * 0.92).toFixed(2));
  nodes.spillEL.setAttribute('opacity', (warmEL * 0.92).toFixed(2));

  nodes.cabWU.setAttribute('opacity', smooth(0.45, 0.92, warmWU).toFixed(2));
  nodes.cabWL.setAttribute('opacity', smooth(0.45, 0.92, warmWL).toFixed(2));
  nodes.cabEU.setAttribute('opacity', smooth(0.45, 0.92, warmEU).toFixed(2));
  nodes.cabEL.setAttribute('opacity', smooth(0.45, 0.92, warmEL).toFixed(2));

  // Fascia LEDs + HUD Transformer panel readouts
  const liveA = cA > 0.45;
  const liveB = cB > 0.45;
  const liveC = cC > 0.45;
  const liveD = cD > 0.45;
  setLed(nodes.fLed0, nodes.pillA, liveA);
  setLed(nodes.fLed1, nodes.pillB, liveB);
  setLed(nodes.fLed2, nodes.pillC, liveC);
  setLed(nodes.fLed3, nodes.pillD, liveD);

  const count = (liveA ? 1 : 0) + (liveB ? 1 : 0) + (liveC ? 1 : 0) + (liveD ? 1 : 0);
  nodes.ctrlStatus.textContent = `${count} / 4 Circuits Live`;
  nodes.ctrlVolts.textContent = `${(lerp(0, 12.0, smooth(0.05, 0.92, p))).toFixed(1)}V`;
  nodes.scrollFill.style.transform = `scaleX(${p.toFixed(3)})`;
  nodes.pctLabel.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;

  if (p < 0.3) {
    nodes.headline.textContent = 'Power down, dusk.';
    nodes.deck.textContent = 'Scroll to throw each track circuit in sequence—waking the canopy, gilt viaduct, and every stone tunnel mouth.';
  } else if (p < 0.72) {
    nodes.headline.textContent = 'Crossing the viaduct.';
    nodes.deck.textContent = 'Circuits A and B are live, lighting the Alder Cross canopy and throwing brass reflections across the ravine.';
  } else {
    nodes.headline.textContent = 'Full circuit running.';
    nodes.deck.textContent = 'Twelve volts around the whole loop—signals green, gilt arches lit, and warm cab-window glow in every tunnel mouth.';
  }
}

render(0);

const proxy = { p: 0 };

if (!REDUCED) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  render(1);
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
