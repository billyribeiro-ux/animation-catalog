import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const bgB = document.getElementById('bgB');
const swapSeam = document.getElementById('swapSeam');
const viewA = document.getElementById('viewA');
const viewB = document.getElementById('viewB');
const starGroup = document.getElementById('starGroup');
const starTrails = document.getElementById('starTrails');
const understudyGroup = document.getElementById('understudyGroup');
const legBack = document.getElementById('legBack');
const legFront = document.getElementById('legFront');
const scriptFolio = document.getElementById('scriptFolio');
const spotBeam = document.getElementById('spotBeam');
const spotPool = document.getElementById('spotPool');
const spotRing = document.getElementById('spotRing');
const markPulse = document.getElementById('markPulse');
const motes = document.getElementById('motes');
const cueStatus = document.getElementById('cueStatus');
const cueLamp = document.getElementById('cueLamp');

// Mark edge sits at 910 / 1280 = 71.09% of viewport width
const MARK_FRAC = 910 / 1280;

function apply(rawP) {
  const p = clamp(rawP);

  // --- Background wipe right across to the mark edge at p=0.5, then complete to 100% ---
  let wipeFrac;
  if (p < 0.52) {
    wipeFrac = lerp(0, MARK_FRAC, smooth(seg(p, 0.04, 0.48)));
  } else {
    wipeFrac = lerp(MARK_FRAC, 1.0, smooth(seg(p, 0.56, 0.90)));
  }
  const clipRight = ((1 - wipeFrac) * 100).toFixed(2);
  bgB.style.clipPath = `inset(0 ${clipRight}% 0 0)`;

  // Vertical glowing swap seam visible through the flight, crispest at the mark's edge!
  const seamVis = Math.sin(clamp((p - 0.06) / 0.84) * Math.PI);
  const seamX = wipeFrac * window.innerWidth;
  swapSeam.style.transform = `translateX(${seamX.toFixed(1)}px)`;
  swapSeam.style.opacity = clamp(seamVis * 1.15).toFixed(3);

  // --- Editorial copy handoff (no mid-letter slicing!) ---
  const outA = smooth(seg(p, 0.08, 0.34));
  viewA.style.opacity = (1 - outA).toFixed(3);
  viewA.style.transform = `translateY(${(-outA * 30).toFixed(1)}px)`;

  const inB = smooth(seg(p, 0.30, 0.60));
  viewB.style.opacity = inB.toFixed(3);
  viewB.style.transform = `translateY(${((1 - inB) * 32).toFixed(1)}px)`;

  // --- The Star sweeps out right in a billowing fur-collared swirl (still partly framed at mid-swap!) ---
  const starExit = smooth(seg(p, 0.12, 0.88));
  const starX = lerp(918, 1490, starExit);
  const starY = lerp(594, 578, starExit);
  const starTilt = lerp(2, 16, starExit);
  const starScale = lerp(1.0, 0.88, starExit);
  starGroup.setAttribute('transform', `translate(${starX.toFixed(1)}, ${starY.toFixed(1)}) rotate(${starTilt.toFixed(1)}) scale(${starScale.toFixed(3)})`);
  starGroup.setAttribute('opacity', (1 - smooth(seg(p, 0.64, 0.88))).toFixed(3));
  starTrails.setAttribute('transform', `translate(${lerp(0, 220, starExit).toFixed(1)}, 0)`);
  starTrails.setAttribute('opacity', lerp(0.84, 0, smooth(seg(p, 0.58, 0.86))).toFixed(3));

  // --- The Understudy steps briskly from wing edge onto the exact lit mark (x=910) ---
  const stepIn = smooth(seg(p, 0.06, 0.86));
  const underX = lerp(632, 910, stepIn);
  // Subtle natural walking bob peaking mid-stride around p=0.45..0.55
  const strideArc = Math.sin(clamp((p - 0.14) / 0.7) * Math.PI);
  const underY = 596 - strideArc * 10;
  const underOp = p < 0.08 ? lerp(0.0, 0.38, seg(p, 0.0, 0.08)) : lerp(0.38, 1.0, smooth(seg(p, 0.08, 0.42)));

  understudyGroup.setAttribute('transform', `translate(${underX.toFixed(1)}, ${underY.toFixed(1)})`);
  understudyGroup.setAttribute('opacity', underOp.toFixed(3));

  // Mid-stride leg separation opens wide around p=0.5, closes neatly when planted at p=1.0
  const strideAngle = strideArc * 18;
  legBack.setAttribute('transform', `rotate(${strideAngle.toFixed(1)}, -6, -124)`);
  legFront.setAttribute('transform', `rotate(${(-strideAngle).toFixed(1)}, 4, -124)`);

  // Script folio lowers cleanly once settled on the mark
  const settleFolio = smooth(seg(p, 0.68, 0.96));
  scriptFolio.setAttribute('transform', `translate(26, ${lerp(-162, -142, settleFolio).toFixed(1)}) rotate(${lerp(-18, -4, settleFolio).toFixed(1)})`);

  // --- Follow-spot cone tracks gently & tightens onto the exact lit mark ---
  const settled = smooth(seg(p, 0.48, 0.96));
  const halfWidth = lerp(176, 134, settled);
  const topLeft = lerp(792, 846, settled);
  const topRight = lerp(918, 956, settled);
  spotBeam.setAttribute('points', `${topLeft.toFixed(1)},-10 ${topRight.toFixed(1)},-10 ${(910 + halfWidth).toFixed(1)},606 ${(910 - halfWidth).toFixed(1)},606`);
  spotBeam.setAttribute('fill', p < 0.54 ? 'url(#spotConeGold)' : 'url(#spotConeCool)');
  spotPool.setAttribute('rx', lerp(174, 132, settled).toFixed(1));
  spotPool.setAttribute('fill', p < 0.54 ? 'url(#poolGold)' : 'url(#poolSettled)');
  spotRing.setAttribute('rx', lerp(136, 98, settled).toFixed(1));
  spotRing.setAttribute('stroke', p < 0.54 ? 'rgba(255,226,154,0.46)' : 'rgba(199,229,140,0.68)');

  // Expanding cue pulse ring around MARK 01 when understudy crosses the edge
  const pulse = seg(p, 0.42, 0.86);
  markPulse.setAttribute('rx', lerp(48, 178, pulse).toFixed(1));
  markPulse.setAttribute('ry', lerp(11, 38, pulse).toFixed(1));
  markPulse.setAttribute('opacity', (Math.sin(pulse * Math.PI) * 0.78).toFixed(3));

  // Gentle vertical drift for dust motes
  motes.setAttribute('transform', `translate(0, ${lerp(0, -34, p).toFixed(1)})`);

  // --- Cue readout chip ---
  if (p < 0.28) {
    cueStatus.textContent = 'Cue 14 · Star Exiting';
    cueLamp.style.background = '#e5be73';
    cueLamp.style.boxShadow = '0 0 10px rgba(229, 190, 115, 0.9)';
  } else if (p < 0.74) {
    cueStatus.textContent = 'Swap Edge · Stepping to Mark';
    cueLamp.style.background = '#ffd573';
    cueLamp.style.boxShadow = '0 0 14px rgba(255, 213, 115, 1)';
  } else {
    cueStatus.textContent = 'Cue 15 · New Page Lit';
    cueLamp.style.background = '#c7e58c';
    cueLamp.style.boxShadow = '0 0 12px rgba(199, 229, 140, 0.95)';
  }
}

apply(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.6
  },
  onUpdate: () => apply(proxy.p)
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
  apply(proxy.p);
});
