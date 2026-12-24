import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const ELEV_MIN = 142;
const ELEV_MAX = 398;
const CABLE_LEN = 312;

const railLower = document.getElementById('railLower');
const railUpper = document.getElementById('railUpper');
const car01 = document.getElementById('car01');
const car02 = document.getElementById('car02');
const cableUpper = document.getElementById('cableUpper');
const cableLower = document.getElementById('cableLower');
const bullwheel = document.getElementById('bullwheel');
const sheaves = Array.from(document.querySelectorAll('.sheave-wheel'));
const townCluster = document.getElementById('townCluster');
const townLights = document.getElementById('townLights');
const cafeLights = document.getElementById('cafeLights');
const cafeWins = Array.from(document.querySelectorAll('.cafe-win rect'));
const stationWins = Array.from(document.querySelectorAll('.station-win'));
const carWins = Array.from(document.querySelectorAll('.car-win rect'));
const carLamps = Array.from(document.querySelectorAll('.car-lamp'));
const stars = document.getElementById('stars');
const sunGroup = document.getElementById('sunGroup');
const sunDisc = document.getElementById('sunDisc');
const cloud1 = document.getElementById('cloud1');
const cloud2 = document.getElementById('cloud2');
const cloud3 = document.getElementById('cloud3');
const editorial = document.getElementById('editorial');
const elevVal = document.getElementById('elevVal');
const cableVal = document.getElementById('cableVal');
const phaseLabel = document.getElementById('phaseLabel');
const phaseDot = document.getElementById('phaseDot');
const progressFill = document.getElementById('progressFill');

const skyStop0 = document.getElementById('skyStop0');
const skyStop1 = document.getElementById('skyStop1');
const skyStop2 = document.getElementById('skyStop2');
const cliffStop0 = document.getElementById('cliffStop0');
const cliffStop1 = document.getElementById('cliffStop1');
const cliffStop2 = document.getElementById('cliffStop2');
const mtnFar = document.getElementById('mtnFar');
const mtnMid = document.getElementById('mtnMid');
const seaStop0 = document.getElementById('seaStop0');
const seaStop1 = document.getElementById('seaStop1');

const lenLower = railLower.getTotalLength();
const lenUpper = railUpper.getTotalLength();

const mixColor = (hexA, hexB, t) => {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

const sampleTri = (c0, c1, c2, t) =>
  t < 0.5 ? mixColor(c0, c1, t * 2) : mixColor(c1, c2, (t - 0.5) * 2);

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const applyState = (p) => {
  const t = clamp01(p);

  // Cars travel smoothly along opposite passing-loop tracks
  const pt1 = railLower.getPointAtLength(lenLower * (0.045 + t * 0.86));
  const pt2 = railUpper.getPointAtLength(lenUpper * (0.91 - t * 0.84));
  car01.setAttribute('transform', `translate(${pt1.x.toFixed(1)} ${pt1.y.toFixed(1)})`);
  car02.setAttribute('transform', `translate(${pt2.x.toFixed(1)} ${pt2.y.toFixed(1)})`);

  // Haul cable dashes march cleanly along the incline
  const cableShift = t * 520;
  cableLower.setAttribute('stroke-dashoffset', (-cableShift).toFixed(1));
  cableUpper.setAttribute('stroke-dashoffset', cableShift.toFixed(1));

  // Winding bullwheel & guide sheaves spin in lockstep
  bullwheel.setAttribute('transform', `translate(32 -54) rotate(${(t * 720).toFixed(1)})`);
  const sheaveAngle = (t * 1080).toFixed(1);
  sheaves.forEach((w) => w.setAttribute('transform', `rotate(${sheaveAngle})`));

  // Town squares up below as elevation rises
  const skew = -10 * (1 - t);
  const scale = 1 - t * 0.24;
  const shiftY = t * 34;
  const shiftX = -t * 16;
  townCluster.setAttribute(
    'transform',
    `translate(${shiftX.toFixed(1)} ${shiftY.toFixed(1)}) skewY(${skew.toFixed(2)}) scale(${scale.toFixed(3)})`
  );

  // Sky & terrain shift from afternoon -> apricot dusk -> blue hour
  skyStop0.setAttribute('stop-color', sampleTri('#a4c1d8', '#3c4e72', '#0d1527', t));
  skyStop1.setAttribute('stop-color', sampleTri('#dce4e8', '#8a6b84', '#1a2741', t));
  skyStop2.setAttribute('stop-color', sampleTri('#f2d6b4', '#e38f5e', '#323855', t));

  cliffStop0.setAttribute('stop-color', sampleTri('#d8ccb7', '#ae8f7a', '#59555e', t));
  cliffStop1.setAttribute('stop-color', sampleTri('#b49e83', '#7f675a', '#3d3c47', t));
  cliffStop2.setAttribute('stop-color', sampleTri('#76675a', '#493c38', '#222430', t));

  mtnFar.setAttribute('fill', sampleTri('#90a2b2', '#5f5c73', '#232d45', t));
  mtnMid.setAttribute('fill', sampleTri('#6f8496', '#4a4759', '#1b2336', t));
  seaStop0.setAttribute('stop-color', sampleTri('#799db2', '#5c667d', '#1d2b44', t));
  seaStop1.setAttribute('stop-color', sampleTri('#496a80', '#313b52', '#10192b', t));

  // Sun drops down behind the ridge
  const sunY = 265 + t * 155;
  sunGroup.setAttribute('transform', `translate(648 ${sunY.toFixed(1)})`);
  sunGroup.setAttribute('opacity', (1 - clamp01((t - 0.62) / 0.34)).toFixed(3));
  sunDisc.setAttribute('fill', sampleTri('#fff6d6', '#ffaa61', '#de5c3c', t));

  // Drifting clouds
  cloud1.setAttribute('transform', `translate(${(-t * 58).toFixed(1)} 0)`);
  cloud2.setAttribute('transform', `translate(${(-t * 36).toFixed(1)} 0)`);
  cloud3.setAttribute('transform', `translate(${(t * 42).toFixed(1)} 0)`);

  // Stars emerge in blue hour
  stars.setAttribute('opacity', clamp01((t - 0.58) / 0.34).toFixed(3));

  // Evening lighting: town windows, cabins, then cliff-top café festoon bulbs
  const lampLevel = clamp01((t - 0.42) / 0.38);
  townLights.setAttribute('opacity', lampLevel.toFixed(3));
  carLamps.forEach((el) => el.setAttribute('opacity', (lampLevel * 0.95).toFixed(3)));

  const winColor = sampleTri('#cbe0ec', '#f6c87a', '#ffdc96', clamp01((t - 0.35) / 0.4));
  carWins.forEach((el) => el.setAttribute('fill', winColor));

  const stationWinColor = sampleTri('#3e5163', '#b8834b', '#ffd07d', clamp01((t - 0.48) / 0.35));
  stationWins.forEach((el) => el.setAttribute('fill', stationWinColor));

  // Café lights switch on brightly in the final act
  const cafeGlow = clamp01((t - 0.68) / 0.22);
  cafeLights.setAttribute('opacity', cafeGlow.toFixed(3));
  const cafeWinColor = sampleTri('#516170', '#c48642', '#ffdc8a', cafeGlow);
  cafeWins.forEach((el) => el.setAttribute('fill', cafeWinColor));

  // Flip editorial ink seamlessly from slate to warm ivory as the sky deepens
  const fgColor = mixColor('#1d2633', '#f5eee1', clamp01((t - 0.22) / 0.32));
  const mutedColor = mixColor('#3c4654', '#d8cfbe', clamp01((t - 0.22) / 0.32));
  const ruleColor = mixColor('#95a3b0', '#5a6378', clamp01((t - 0.22) / 0.32));
  editorial.style.setProperty('--fg', fgColor);
  editorial.style.setProperty('--fg-muted', mutedColor);
  editorial.style.setProperty('--rule', ruleColor);

  // Telemetry & phase caption
  const elev = Math.round(ELEV_MIN + (ELEV_MAX - ELEV_MIN) * t);
  const hauled = Math.round(CABLE_LEN * t);
  elevVal.textContent = `${elev} m`;
  cableVal.textContent = `${hauled} / ${CABLE_LEN} m`;
  progressFill.style.transform = `scaleY(${t.toFixed(3)})`;

  if (t < 0.32) {
    phaseLabel.textContent = 'Lower Quay Station';
    phaseDot.style.background = '#e07a52';
  } else if (t < 0.72) {
    phaseLabel.textContent = 'Mid-Slope Turnout · Cars Crossing';
    phaseDot.style.background = '#f0a652';
  } else {
    phaseLabel.textContent = 'Upper Terminus · Café Lights On';
    phaseDot.style.background = '#ffe082';
  }
};

// Initial frame state
applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
} else {
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    applyState(max > 0 ? window.scrollY / max : 0);
  }, { passive: true });
}
