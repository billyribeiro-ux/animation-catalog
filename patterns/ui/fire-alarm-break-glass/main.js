import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;

const el = {
  boxGroup: document.getElementById('boxGroup'),
  glassPane: document.getElementById('glassPane'),
  spiderCrack: document.getElementById('spiderCrack'),
  edgeShards: document.getElementById('edgeShards'),
  plungerArmed: document.getElementById('plungerArmed'),
  plungerTripped: document.getElementById('plungerTripped'),
  strikingHand: document.getElementById('strikingHand'),
  impactBurst: document.getElementById('impactBurst'),
  shardsGroup: document.getElementById('shardsGroup'),
  shards: [
    { node: document.getElementById('sh1'), dx: -38, dy: 120, rot: -48 },
    { node: document.getElementById('sh2'), dx: 12, dy: 158, rot: 36 },
    { node: document.getElementById('sh3'), dx: 46, dy: 132, rot: 62 },
    { node: document.getElementById('sh4'), dx: -64, dy: 148, rot: -74 },
    { node: document.getElementById('sh5'), dx: -8, dy: 176, rot: 22 },
    { node: document.getElementById('sh6'), dx: 34, dy: 162, rot: -32 },
    { node: document.getElementById('sh7'), dx: -26, dy: 136, rot: 54 },
  ],
  strobeLitDome: document.getElementById('strobeLitDome'),
  strobeHaloCircle: document.getElementById('strobeHaloCircle'),
  strobeRays: document.getElementById('strobeRays'),
  strobeWash: document.getElementById('strobeWash'),
  strobeBeam: document.getElementById('strobeBeam'),
  statusLed: document.getElementById('statusLed'),
  statusLedGlow: document.getElementById('statusLedGlow'),
  readPane: document.getElementById('readPane'),
  readLever: document.getElementById('readLever'),
  readStrobe: document.getElementById('readStrobe'),
  progressFill: document.getElementById('progressFill'),
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  const t = clamp01(p);

  // Hand strikes decisively from right edge -> hits center bullseye (x=306, y=348) around p=0.50 -> withdraws by p=0.78
  const strikeIn = smooth(0.16, 0.46, t);
  const strikeOut = smooth(0.56, 0.82, t);
  const handX = lerp(650, 304, strikeIn) + strikeOut * 380;
  const handY = lerp(390, 344, strikeIn) + strikeOut * 42;
  const handRot = lerp(12, -2, strikeIn) + strikeOut * 14;
  const handAlpha = smooth(0.14, 0.28, t) * (1 - smooth(0.7, 0.84, t));
  el.strikingHand.setAttribute(
    'transform',
    `translate(${handX.toFixed(1)}, ${handY.toFixed(1)}) rotate(${handRot.toFixed(2)})`
  );
  el.strikingHand.setAttribute('opacity', handAlpha.toFixed(3));

  // Impact jolt on the red box right at p=0.45..0.60
  const impact = Math.max(0, Math.sin(clamp01((t - 0.42) / 0.18) * Math.PI));
  const joltX = -impact * 7;
  const joltRot = -impact * 1.4;
  el.boxGroup.setAttribute(
    'transform',
    `translate(${joltX.toFixed(1)}, 0) rotate(${joltRot.toFixed(2)} 300 340)`
  );

  // Impact burst ring flashes brightly around strike center
  const burstAlpha = smooth(0.4, 0.49, t) * (1 - smooth(0.55, 0.68, t));
  const burstScale = 0.6 + smooth(0.4, 0.64, t) * 0.9;
  el.impactBurst.setAttribute('opacity', burstAlpha.toFixed(3));
  el.impactBurst.setAttribute('transform', `translate(300, 346) scale(${burstScale.toFixed(3)})`);

  // Intact glass fades once shattered; spiderweb cracks sharply at p=0.40..0.70, then clears
  const crackIn = smooth(0.36, 0.47, t);
  const paneCleared = smooth(0.64, 0.78, t);

  el.glassPane.setAttribute('opacity', (1 - paneCleared).toFixed(3));
  el.spiderCrack.setAttribute('opacity', (crackIn * (1 - paneCleared)).toFixed(3));
  el.edgeShards.setAttribute('opacity', paneCleared.toFixed(3));

  // Falling glass shards accelerate downward unmistakably below box right at mid-strike
  const fall = smooth(0.32, 0.78, t);
  const shardFade = smooth(0.32, 0.42, t) * (1 - smooth(0.84, 0.98, t));
  el.shardsGroup.setAttribute('opacity', shardFade.toFixed(3));
  el.shards.forEach((s) => {
    const x = s.dx * fall * 1.15;
    const y = s.dy * (fall * 0.95 + fall * fall * 0.65);
    const r = s.rot * fall;
    s.node.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${r.toFixed(1)} 300 390)`);
  });

  // Spring-loaded plunger drops / trips into exposed yellow-black hazard alarm collar
  el.plungerArmed.setAttribute('opacity', (1 - paneCleared).toFixed(3));
  el.plungerTripped.setAttribute('opacity', paneCleared.toFixed(3));

  // Lower status LED ignites red as circuit trips
  const strobe = smooth(0.66, 0.92, t);
  const warmUp = smooth(0.46, 0.68, t) * 0.25;
  const strobePower = Math.min(1, Math.max(warmUp, strobe));

  el.statusLed.setAttribute('fill', strobePower > 0.3 ? '#ff3b30' : '#3a0a09');
  el.statusLedGlow.setAttribute('opacity', (strobePower * 0.85).toFixed(3));

  // Overhead corridor strobe beacon & blazing wall wash
  el.strobeLitDome.setAttribute('opacity', strobePower.toFixed(3));
  el.strobeHaloCircle.setAttribute('opacity', (strobe * 0.98 + warmUp * 0.35).toFixed(3));
  el.strobeRays.setAttribute('opacity', strobe.toFixed(3));
  el.strobeWash.style.opacity = (strobe * 0.94 + warmUp * 0.2).toFixed(3);
  el.strobeBeam.style.opacity = (strobe * 0.72).toFixed(3);
  el.strobeBeam.style.transform = `translateY(-50%) rotate(${(-14 + strobe * 20).toFixed(1)}deg)`;

  // Status plate copy
  if (t < 0.34) {
    el.readPane.textContent = 'INTACT';
    el.readPane.className = 'plate-val';
    el.readLever.textContent = 'ARMED';
    el.readLever.className = 'plate-val';
    el.readStrobe.textContent = 'OFF';
    el.readStrobe.className = 'plate-val';
  } else if (t < 0.7) {
    el.readPane.textContent = 'FRACTURED';
    el.readPane.className = 'plate-val alert';
    el.readLever.textContent = 'TRIPPING';
    el.readLever.className = 'plate-val alert';
    el.readStrobe.textContent = 'ARMING';
    el.readStrobe.className = 'plate-val alert';
  } else {
    el.readPane.textContent = 'CLEARED';
    el.readPane.className = 'plate-val alert';
    el.readLever.textContent = 'TRIPPED';
    el.readLever.className = 'plate-val alert';
    el.readStrobe.textContent = 'ACTIVE · 1Hz';
    el.readStrobe.className = 'plate-val alert';
  }

  el.progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
