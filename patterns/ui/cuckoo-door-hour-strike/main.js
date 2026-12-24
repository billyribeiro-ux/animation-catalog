import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DROP_PX = 148;

const el = {
  wallGlow: document.getElementById('wallGlow'),
  shutterDoor: document.getElementById('shutterDoor'),
  cavityLight: document.getElementById('cavityLight'),
  birdSlide: document.getElementById('birdSlide'),
  cuckooBird: document.getElementById('cuckooBird'),
  birdWing: document.getElementById('birdWing'),
  beakTop: document.getElementById('beakTop'),
  beakBot: document.getElementById('beakBot'),
  callArcs: document.getElementById('callArcs'),
  bellowsPlateL: document.getElementById('bellowsPlateL'),
  bellowsPlateR: document.getElementById('bellowsPlateR'),
  bellowsFill: document.getElementById('bellowsFill'),
  minuteHand: document.getElementById('minuteHand'),
  pendulum: document.getElementById('pendulumGroup'),
  chainL: document.getElementById('chainL'),
  chainM: document.getElementById('chainM'),
  chainR: document.getElementById('chainR'),
  coneL: document.getElementById('coneL'),
  coneM: document.getElementById('coneM'),
  coneR: document.getElementById('coneR'),
  notchPointer: document.getElementById('notchPointer'),
  notchLabels: [
    document.querySelector('#notch0 text'),
    document.querySelector('#notch1 text'),
    document.querySelector('#notch2 text'),
    document.querySelector('#notch3 text'),
  ],
  readTime: document.getElementById('readTime'),
  readDoor: document.getElementById('readDoor'),
  readNotch: document.getElementById('readNotch'),
  progressFill: document.getElementById('progressFill'),
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function render(p) {
  const t = clamp01(p);

  // Door springs open smoothly between 0.08 -> 0.34, holds wide over 0.34 -> 0.66, shuts 0.68 -> 0.90
  const doorOpen = smooth(0.08, 0.32, t) * (1 - smooth(0.7, 0.9, t));
  const doorScaleX = 1 - doorOpen * 0.92;
  const doorSkewY = doorOpen * -18;
  el.shutterDoor.setAttribute(
    'transform',
    `translate(262, 0) scale(${doorScaleX.toFixed(3)}, 1) skewY(${doorSkewY.toFixed(2)}) translate(-262, 0)`
  );

  // Bird springs forward and rocks over its bellows mid-strike
  const birdOut = smooth(0.18, 0.4, t) * (1 - smooth(0.64, 0.84, t));
  const birdRock = Math.sin(t * Math.PI * 6) * 7 * birdOut;
  const birdScale = 0.34 + birdOut * 0.78;
  const birdX = 300 + birdOut * 8;
  const birdY = 152 - birdOut * 16;
  el.cuckooBird.setAttribute(
    'transform',
    `translate(${birdX.toFixed(1)}, ${birdY.toFixed(1)}) rotate(${(birdRock - birdOut * 4).toFixed(2)}) scale(${birdScale.toFixed(3)})`
  );
  el.cuckooBird.setAttribute('opacity', Math.min(1, birdOut * 1.45).toFixed(3));
  el.birdSlide.setAttribute('opacity', (birdOut * 0.9).toFixed(3));

  // Beak opens wide + wing lifts mid-pipe
  const pipePulse = Math.max(0, Math.sin(clamp01((t - 0.32) / 0.36) * Math.PI));
  const beakAngle = pipePulse * 14;
  el.beakTop.setAttribute('transform', `rotate(${(-beakAngle).toFixed(2)} 36 -17)`);
  el.beakBot.setAttribute('transform', `rotate(${(beakAngle * 0.9).toFixed(2)} 36 -11)`);
  el.birdWing.setAttribute('transform', `rotate(${(-birdOut * 16 + pipePulse * -8).toFixed(2)} -10 -2)`);

  // Call arcs glow prominently around mid-strike
  const callStrength = smooth(0.3, 0.44, t) * (1 - smooth(0.58, 0.72, t));
  el.callArcs.setAttribute('opacity', callStrength.toFixed(3));
  el.callArcs.setAttribute(
    'transform',
    `translate(${(356 + callStrength * 14).toFixed(1)}, 128) scale(${(0.86 + callStrength * 0.24).toFixed(3)})`
  );

  // Twin side bellows compress / inflate during call
  const bellowsL = 0.58 + 0.42 * (1 - smooth(0.24, 0.48, t)) + 0.28 * smooth(0.62, 0.88, t);
  const bellowsR = 0.58 + 0.42 * smooth(0.32, 0.54, t) * (1 - smooth(0.56, 0.8, t));
  el.bellowsPlateL.setAttribute('transform', `translate(0, 36) scale(1, ${Math.min(1, bellowsL).toFixed(3)}) translate(0, -36)`);
  el.bellowsPlateR.setAttribute('transform', `translate(0, 36) scale(1, ${Math.min(1, bellowsR).toFixed(3)}) translate(0, -36)`);
  el.bellowsFill.style.transform = `scaleX(${(0.08 + Math.max(birdOut * 0.92, pipePulse * 0.85)).toFixed(3)})`;

  // Warm doorway light and subtle parlor wall wash
  const glow = Math.max(doorOpen * 0.82, callStrength);
  el.cavityLight.setAttribute('opacity', glow.toFixed(3));
  el.wallGlow.style.opacity = (glow * 0.9).toFixed(3);

  // Minute hand sweeps from 11:58 (-12deg) to 12:00 (0deg) and holds slightly past (4deg)
  const minuteAngle = -12 + smooth(0, 0.45, t) * 12 + smooth(0.55, 1, t) * 4;
  el.minuteHand.setAttribute('transform', `rotate(${minuteAngle.toFixed(2)})`);

  // Pendulum swing across scroll (rests clear to the right of the center pinecone weight)
  const pendAngle = Math.sin(t * Math.PI * 3.5 + 0.35) * 14;
  el.pendulum.setAttribute('transform', `translate(300, 352) rotate(${pendAngle.toFixed(2)})`);

  // Pinecone weights descend a crisp visible notch per stage (3 full notches by p=1.0)
  const rawDrop = smooth(0.12, 0.96, t);
  const dropL = rawDrop * (MAX_DROP_PX - 12);
  const dropM = rawDrop * MAX_DROP_PX;
  const dropR = rawDrop * (MAX_DROP_PX - 22);

  el.chainL.setAttribute('y2', (394 + dropL).toFixed(1));
  el.coneL.setAttribute('transform', `translate(216, ${(394 + dropL).toFixed(1)})`);

  el.chainM.setAttribute('y2', (412 + dropM).toFixed(1));
  el.coneM.setAttribute('transform', `translate(300, ${(412 + dropM).toFixed(1)})`);

  el.chainR.setAttribute('y2', (394 + dropR).toFixed(1));
  el.coneR.setAttribute('transform', `translate(384, ${(394 + dropR).toFixed(1)})`);

  // Side notch rail marker tracks exact 0 -> III descent (y: 12 -> 222)
  const notchY = rawDrop * 210;
  el.notchPointer.setAttribute('transform', `translate(0, ${notchY.toFixed(1)})`);

  const activeNotch = Math.min(3, Math.floor(rawDrop * 3 + 0.08));
  el.notchLabels.forEach((lbl, idx) => {
    lbl.setAttribute('fill', idx <= activeNotch ? '#ffbe5c' : '#857159');
  });

  // Readout values
  if (t < 0.22) {
    el.readTime.textContent = '02:58';
    el.readDoor.textContent = 'SHUT';
  } else if (t < 0.72) {
    el.readTime.textContent = '03:00';
    el.readDoor.textContent = 'OPEN · PIPE';
  } else {
    el.readTime.textContent = '03:01';
    el.readDoor.textContent = 'LATCHED';
  }
  el.readNotch.textContent = `${activeNotch} / 3`;
  el.progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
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
