import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const road = document.getElementById('stage-road');
const drivenTrail = document.getElementById('driven-trail');
const roadLength = road.getTotalLength();

const scrub = 0.55;
const hairpinPeak = 0.41;
const maxSlipDeg = -34;

// Configure driven yellow ribbon dash
drivenTrail.style.strokeDasharray = `${roadLength}`;
drivenTrail.style.strokeDashoffset = `${roadLength}`;

function placeGantry(el, t) {
  const p = road.getPointAtLength(t * roadLength);
  const p2 = road.getPointAtLength(Math.min(1, t + 0.01) * roadLength);
  const p0 = road.getPointAtLength(Math.max(0, t - 0.01) * roadLength);
  const angle = (Math.atan2(p2.y - p0.y, p2.x - p0.x) * 180) / Math.PI;
  el.setAttribute('transform', `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
}

placeGantry(document.getElementById('start-gantry'), 0.0);
placeGantry(document.getElementById('finish-gantry'), 1.0);

// Deterministic pine tree clusters positioned outside the road corridor
const forestLayer = document.getElementById('forest-layer');
const treeCoords = [
  [54, 412, 16], [96, 362, 14], [142, 424, 18], [86, 466, 13], [46, 510, 15],
  [215, 368, 13], [164, 290, 16], [108, 224, 14], [74, 286, 12], [58, 184, 15],
  [306, 578, 16], [362, 558, 14], [420, 588, 18], [488, 556, 15], [560, 574, 14],
  [642, 540, 16], [718, 510, 18], [742, 586, 15], [682, 608, 13], [596, 628, 14],
  [446, 404, 13], [500, 398, 12], [412, 386, 11],
  [526, 242, 15], [592, 232, 17], [658, 246, 15], [718, 228, 14], [742, 282, 13],
  [456, 110, 14], [520, 96, 16], [734, 108, 15], [748, 162, 12],
];

for (const [cx, cy, r] of treeCoords) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', `translate(${cx}, ${cy})`);
  const outer = document.createElementNS(SVG_NS, 'circle');
  outer.setAttribute('r', String(r));
  outer.setAttribute('fill', '#1c2b21');
  outer.setAttribute('stroke', '#101713');
  outer.setAttribute('stroke-width', '1.2');
  const inner = document.createElementNS(SVG_NS, 'circle');
  inner.setAttribute('r', String((r * 0.56).toFixed(1)));
  inner.setAttribute('cx', String((-r * 0.14).toFixed(1)));
  inner.setAttribute('cy', String((-r * 0.14).toFixed(1)));
  inner.setAttribute('fill', '#273a2c');
  g.append(outer, inner);
  forestLayer.appendChild(g);
}

// Create billowing gravel dust plume nodes that fan out behind the car
const dustGroup = document.getElementById('dust-plumes');
const dustCount = 16;
const dustPuffs = [];
for (let i = 0; i < dustCount; i++) {
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('fill', 'url(#dustGrad)');
  c.setAttribute('r', '10');
  c.setAttribute('opacity', '0');
  dustGroup.appendChild(c);
  dustPuffs.push(c);
}

const noteRows = [...document.querySelectorAll('.note-row')];
const calloutCode = document.getElementById('callout-code');
const calloutTitle = document.getElementById('callout-title');
const calloutSub = document.getElementById('callout-sub');
const calloutBox = document.getElementById('corner-callout');
const telKm = document.getElementById('tel-km');
const telSpd = document.getElementById('tel-spd');
const telHb = document.getElementById('tel-hb');
const hbChip = document.getElementById('hb-chip');
const telTime = document.getElementById('tel-time');
const tcElapsed = document.getElementById('tc-elapsed');
const tcSplit = document.getElementById('tc-split');
const tcStatus = document.getElementById('tc-status');
const brakeGlow = document.getElementById('brake-glow');
const fwLeft = document.getElementById('fw-left');
const fwRight = document.getElementById('fw-right');
const startLights = document.querySelectorAll('#start-lights circle');

const calls = [
  { code: 'ST', title: 'Start Line · Go', sub: 'Launch into 200 · 6 Right', color: '#f4c424' },
  { code: '4R', title: '4 Right Long · Cut', sub: 'Keep tight past pines', color: '#f4c424' },
  { code: 'BR', title: 'Brake 80 · Entry', sub: 'Downshift two for hairpin', color: '#f4a224' },
  { code: 'HP5', title: 'Hairpin 5 Left', sub: 'Handbrake ON · Counter-steer', color: '#e03c28' },
  { code: '3R', title: '3 Right · Crest', sub: 'Unwind throttle on exit', color: '#f4c424' },
  { code: 'FIN', title: 'Flying Finish', sub: 'Time card stamped · Verified', color: '#f6f2e8' },
];

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateCarAndTelemetry(progress) {
  // Position car along road path with tangent angle + handbrake slip angle at Hairpin 5
  const clamped = Math.max(0, Math.min(1, progress));
  const pt = road.getPointAtLength(clamped * roadLength);
  const ahead = road.getPointAtLength(Math.min(1, clamped + 0.012) * roadLength);
  const behind = road.getPointAtLength(Math.max(0, clamped - 0.012) * roadLength);
  const tangentDeg = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;

  // Bell curve drift intensity centered at hairpinPeak
  const driftDist = (clamped - hairpinPeak) / 0.14;
  const driftFactor = Math.exp(-driftDist * driftDist);
  const slip = driftFactor * maxSlipDeg;
  const counterSteer = driftFactor * 26;

  gsap.set('#rally-car', {
    x: pt.x,
    y: pt.y,
    rotation: tangentDeg + slip,
    transformOrigin: '0px 0px',
  });

  // Steer front tires outward against the rear slide
  fwLeft.setAttribute('transform', `rotate(${counterSteer.toFixed(1)} 14.5 -12.5)`);
  fwRight.setAttribute('transform', `rotate(${counterSteer.toFixed(1)} 14.5 12.5)`);

  // Handbrake glow + active chip
  const hbOn = driftFactor > 0.35;
  brakeGlow.setAttribute('opacity', (0.18 + driftFactor * 0.82).toFixed(2));
  telHb.textContent = hbOn ? 'LOCKED' : 'OFF';
  hbChip.classList.toggle('hot', hbOn);

  // Trail & dust plumes trailing behind car
  drivenTrail.style.strokeDashoffset = `${(roadLength * (1 - clamped)).toFixed(1)}`;

  for (let i = 0; i < dustCount; i++) {
    const lag = (i + 1) * 0.016;
    const sampleT = clamped - lag;
    const puff = dustPuffs[i];
    if (sampleT < 0) {
      puff.setAttribute('opacity', '0');
      continue;
    }
    const dp = road.getPointAtLength(sampleT * roadLength);
    // Fan dust wider outward along hairpin berm
    const dDrift = Math.exp(-Math.pow((sampleT - hairpinPeak) / 0.15, 2));
    const spreadX = dDrift * (12 + i * 4.8) + ((i % 2 === 0 ? 1 : -1) * i * 1.4);
    const spreadY = dDrift * (i * 2.2 - 6) + ((i % 3 === 0 ? -1 : 1) * i * 0.9);
    const radius = 10 + i * 2.1 + dDrift * 26;
    const alpha = Math.max(0, (0.28 + dDrift * 0.62) * (1 - i / (dustCount + 1)));

    puff.setAttribute('cx', (dp.x + spreadX).toFixed(1));
    puff.setAttribute('cy', (dp.y + spreadY).toFixed(1));
    puff.setAttribute('r', radius.toFixed(1));
    puff.setAttribute('opacity', alpha.toFixed(2));
  }

  // Pace note row selection
  let activeIdx = 0;
  if (clamped < 0.14) activeIdx = 0;
  else if (clamped < 0.28) activeIdx = 1;
  else if (clamped < 0.39) activeIdx = 2;
  else if (clamped < 0.64) activeIdx = 3;
  else if (clamped < 0.88) activeIdx = 4;
  else activeIdx = 5;

  noteRows.forEach((row, idx) => {
    row.classList.toggle('is-active', idx === activeIdx);
    row.classList.toggle('is-done', idx < activeIdx);
  });

  const c = calls[activeIdx];
  calloutCode.textContent = c.code;
  calloutCode.style.background = c.color;
  calloutTitle.textContent = c.title;
  calloutSub.textContent = c.sub;
  calloutBox.style.borderColor = c.color;

  // Start gantry lights shift off once moving
  startLights.forEach((lamp, i) => {
    lamp.setAttribute('fill', clamped < 0.08 ? '#2bd965' : i === 0 ? '#3a4a3f' : '#263029');
  });

  // Telemetry readouts
  const km = clamped * 14.8;
  const elapsed = clamped * 582.8; // 09:42.8
  const speed = clamped < 0.02
    ? 0
    : Math.round(142 - driftFactor * 82 + (clamped > 0.72 ? (clamped - 0.72) * 140 : 0));

  telKm.textContent = `${km.toFixed(1).padStart(4, '0')} KM`;
  telSpd.textContent = `${String(speed).padStart(3, '0')} KM/H`;
  const clockStr = formatClock(elapsed);
  telTime.textContent = clockStr;
  tcElapsed.textContent = clockStr;
  tcSplit.textContent = clamped < 0.06 ? '—' : clamped < 0.6 ? '-01.4' : clamped < 0.92 ? '-02.9' : '-04.2';
  tcStatus.textContent = clamped >= 0.92 ? 'COMPLETE' : clamped > 0.02 ? 'LIVE' : 'OPEN';
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: reduce)', () => {
  updateCarAndTelemetry(1);
  gsap.set('#skid-marks', { opacity: 0.72 });
  gsap.set('#finish-stamp', { opacity: 1, scale: 1, rotation: -9 });
});

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const state = { progress: 0 };
  updateCarAndTelemetry(0);

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      onUpdate: (self) => updateCarAndTelemetry(self.progress),
    },
  });

  tl.to(state, { progress: 1, duration: 1 }, 0)
    // Reveal handbrake gravel skid marks as car enters Hairpin 5
    .to('#skid-marks', { opacity: 0.76, duration: 0.22 }, 0.36)
    // Stamp the official time card cleanly on arrival at the flying finish
    .to('#finish-stamp', { opacity: 1, scale: 1, rotation: -9, duration: 0.14, ease: 'back.out(1.7)' }, 0.85);
});
