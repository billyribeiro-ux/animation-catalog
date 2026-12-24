import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Cache DOM / SVG references
const stageEl = document.getElementById('stage');
const statusDot = document.getElementById('statusDot');
const statusPhase = document.getElementById('statusPhase');
const statusVal = document.getElementById('statusVal');

const coinOuter = document.getElementById('coinOuter');
const coinStreak = document.getElementById('coinStreak');
const coinInner = document.getElementById('coinInner');
const switchLever = document.getElementById('switchLever');
const clunkRing = document.getElementById('clunkRing');
const creditText = document.getElementById('creditText');

const lampCarriage = document.getElementById('lampCarriage');
const lampGlassTube = document.getElementById('lampGlassTube');
const lampGlassGlow = document.getElementById('lampGlassGlow');
const lampFan = document.getElementById('lampFan');
const lampHalo = document.getElementById('lampHalo');
const cavityWarmWash = document.getElementById('cavityWarmWash');
const scannedStrip = document.getElementById('scannedStrip');
const opticRayPoly = document.getElementById('opticRayPoly');
const opticCenterRay = document.getElementById('opticCenterRay');

const drumTicks = document.getElementById('drumTicks');
const drumGlow = document.getElementById('drumGlow');
const fuserGlow = document.getElementById('fuserGlow');
const innerSheetLine = document.getElementById('innerSheetLine');

const ledInsert = document.getElementById('ledInsert');
const ledScan = document.getElementById('ledScan');
const ledReady = document.getElementById('ledReady');
const copyCounter = document.getElementById('copyCounter');

const curlingSheet = document.getElementById('curlingSheet');
const copyTonerArt = document.getElementById('copyTonerArt');
const copyShadow = document.getElementById('copyShadow');
const heatWisps = document.getElementById('heatWisps');

const railFill = document.getElementById('railFill');
const footerMeta = document.getElementById('footerMeta');
const stopLabels = [
  document.getElementById('stop0'),
  document.getElementById('stop1'),
  document.getElementById('stop2'),
];

function render(progress) {
  const p = clamp(progress);

  // --- Phase 1: Quarter coin drop & clunk (p: 0.0 -> 0.28) ---
  const outerDrop = smooth(0.0, 0.16, p);
  const innerDrop = smooth(0.14, 0.34, p);
  const coinSettled = smooth(0.32, 0.42, p);

  // Outer coin drops directly into slot y = 114 -> 198 then disappears inside slot
  const outerY = lerp(114, 200, outerDrop);
  coinOuter.setAttribute('transform', `translate(857, ${outerY.toFixed(1)})`);
  coinOuter.setAttribute('opacity', p < 0.17 ? (1 - smooth(0.13, 0.17, p)).toFixed(2) : '0');
  coinStreak.setAttribute('opacity', (0.72 * (1 - outerDrop)).toFixed(2));

  // Inner coin travels down chute & tips micro-switch lever before landing in bottom box
  const innerY = lerp(224, 366, innerDrop);
  const innerOpacity = p >= 0.14 ? 1 : 0;
  coinInner.setAttribute('transform', `translate(857, ${innerY.toFixed(1)})`);
  coinInner.setAttribute('opacity', String(innerOpacity));

  // Micro-switch trip pulse around p = 0.22..0.32
  const leverTrip = Math.sin(clamp((p - 0.18) / 0.16) * Math.PI);
  switchLever.setAttribute('y2', (306 + leverTrip * 14).toFixed(1));
  const ringPulse = Math.sin(clamp((p - 0.22) / 0.16) * Math.PI);
  clunkRing.setAttribute('r', (12 + ringPulse * 24).toFixed(1));
  clunkRing.setAttribute('opacity', (ringPulse * 0.85).toFixed(2));

  creditText.textContent =
    p < 0.2 ? 'DROP QUARTER' : p < 0.72 ? 'CREDIT · 01' : 'BOXED · 25¢';
  creditText.setAttribute('fill', p >= 0.2 && p < 0.72 ? '#63f59f' : '#ffd273');

  // --- Phase 2: Lamp bar sweep across platen (p: 0.22 -> 0.78) ---
  const sweep = smooth(0.22, 0.78, p);
  const lampX = lerp(356, 720, sweep);
  lampCarriage.setAttribute('transform', `translate(${lampX.toFixed(1)}, 0)`);

  // Lamp intensity peaks prominently around mid-sweep (p = 0.50!)
  const lampLit =
    smooth(0.18, 0.34, p) * (1 - 0.58 * smooth(0.76, 0.96, p));
  const hotCore = lampLit > 0.25;

  lampGlassTube.setAttribute('fill', hotCore ? '#fff8d9' : '#b39c6d');
  lampGlassGlow.setAttribute('opacity', (0.14 + lampLit * 0.86).toFixed(2));
  lampHalo.setAttribute('cx', lampX.toFixed(1));
  lampHalo.setAttribute('opacity', (0.06 + lampLit * 0.68).toFixed(2));

  // Volumetric upward light fan sweeping the platen glass
  const fanL = (lampX - 24).toFixed(1);
  const fanR = (lampX + 24).toFixed(1);
  const fanTopL = (lampX - 74).toFixed(1);
  const fanTopR = (lampX + 74).toFixed(1);
  lampFan.setAttribute('points', `${fanL},202 ${fanR},202 ${fanTopR},160 ${fanTopL},160`);
  lampFan.setAttribute('opacity', (0.08 + lampLit * 0.9).toFixed(2));

  // Revealed document strip behind moving lamp
  const scannedW = Math.max(0, lampX - 348);
  scannedStrip.setAttribute('width', scannedW.toFixed(1));
  scannedStrip.setAttribute('opacity', (0.16 + lampLit * 0.34).toFixed(2));

  // Optical light beam connecting moving lamp carriage -> spinning green selenium drum
  opticRayPoly.setAttribute(
    'points',
    `${(lampX - 14).toFixed(1)},216 ${(lampX + 14).toFixed(1)},216 446,298 398,298`
  );
  opticRayPoly.setAttribute('opacity', (lampLit * 0.28).toFixed(2));
  opticCenterRay.setAttribute('x1', lampX.toFixed(1));
  opticCenterRay.setAttribute('opacity', (lampLit * 0.82).toFixed(2));

  cavityWarmWash.setAttribute('opacity', (0.1 + lampLit * 0.65).toFixed(2));

  // --- Selenium Drum rotation & internal sheet feed ---
  const drumAngle = p * 540;
  drumTicks.setAttribute('transform', `rotate(${drumAngle.toFixed(1)})`);
  drumGlow.setAttribute('opacity', (0.08 + lampLit * 0.56 + smooth(0.65, 1, p) * 0.14).toFixed(2));

  const feedProg = smooth(0.38, 0.78, p);
  innerSheetLine.setAttribute('x1', lerp(504, 344, feedProg).toFixed(1));
  innerSheetLine.setAttribute('x2', lerp(496, 300, feedProg).toFixed(1));
  innerSheetLine.setAttribute('opacity', (feedProg > 0.02 && feedProg < 0.98 ? 0.9 : 0).toFixed(2));

  // Warm fuser rollers glow while copy exits
  const fuserHeat = smooth(0.56, 0.94, p);
  fuserGlow.setAttribute('opacity', (0.06 + fuserHeat * 0.55).toFixed(2));

  // --- Phase 3: Warm copy curls out with green toner cast (p: 0.60 -> 1.00) ---
  const eject = smooth(0.58, 0.98, p);
  const sheetTx = lerp(224, 0, eject);
  curlingSheet.setAttribute('transform', `translate(${sheetTx.toFixed(1)}, 0)`);
  curlingSheet.setAttribute('opacity', eject > 0.01 ? '1' : '0');

  // Toner image ghosts in smoothly as the sheet warms and emerges
  const ghostIn = smooth(0.62, 0.98, p);
  copyTonerArt.setAttribute('opacity', (0.08 + ghostIn * 0.92).toFixed(2));
  copyShadow.setAttribute('opacity', (eject * 0.75).toFixed(2));
  heatWisps.setAttribute('opacity', (smooth(0.72, 1.0, p) * 0.85).toFixed(2));

  // Ambient studio background lighting shift
  stageEl.style.setProperty('--warm-pool', (0.03 + lampLit * 0.14).toFixed(3));
  stageEl.style.setProperty('--green-pool', (0.04 + lampLit * 0.12 + ghostIn * 0.08).toFixed(3));

  // Control console LEDs & counter
  ledInsert.setAttribute('fill', p < 0.24 ? '#ffc95c' : '#35403a');
  ledScan.setAttribute('fill', p >= 0.24 && p < 0.78 ? '#ffc95c' : '#35403a');
  ledReady.setAttribute('fill', p >= 0.64 ? '#42eb86' : '#2f4537');
  copyCounter.textContent = p >= 0.82 ? '01' : '00';

  // Header status chip & rail
  const phase = p < 0.24 ? 'Insert Coin' : p < 0.72 ? 'Lamp Sweep' : 'Copy Ready';
  statusPhase.textContent = phase;
  statusVal.textContent = p < 0.24 ? '25¢' : p < 0.72 ? `${Math.round(sweep * 100)}%` : '01 OUT';
  const dotCol = p < 0.24 ? '#ffc95c' : p < 0.72 ? '#ffe082' : '#38d67a';
  statusDot.style.background = dotCol;
  statusDot.style.boxShadow = `0 0 12px ${dotCol}`;

  railFill.style.width = `${(p * 100).toFixed(1)}%`;
  stopLabels[0].classList.toggle('is-active', p < 0.3);
  stopLabels[1].classList.toggle('is-active', p >= 0.3 && p < 0.74);
  stopLabels[2].classList.toggle('is-active', p >= 0.74);

  const creditLbl = p < 0.2 ? '0' : coinSettled > 0.5 && p > 0.78 ? '0' : '1';
  const lampLbl = p > 0.84 ? 'Cooling' : lampLit > 0.35 ? `${Math.round(sweep * 100)}% Lit` : 'Parked';
  footerMeta.textContent = `Credit ${creditLbl} · Lamp ${lampLbl} · Sheet ${Math.round(eject * 100)}%`;
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
  });
} else {
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      render(max > 0 ? window.scrollY / max : 0);
    },
    { passive: true }
  );
}
