/**
 * Exquisite corpse fold reveal: three horizontal rag-paper bands fold like a physical accordion
 * using true trigonometric hinge geometry, directional crease lighting, and handoff tail markers.
 * At 0% the sheet sits folded with only Hand I's tail visible; at 50% it hinges open mid-unfold
 * in 3D space; at 100% it lies flat with both embossed seams and one absurd sentence joined.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65;
const BAND_H = 148; // pixel height of one flat paper band
const MAX_FOLD_DEG = 81; // tightly folded accordion angle at scroll = 0
const SHEET_CENTER_Y = BAND_H * 1.5; // vertical midpoint of the 444px sheet
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sheetRig = document.getElementById('sheetRig');
const deskShadow = document.getElementById('deskShadow');
const foldClasp = document.getElementById('foldClasp');
const foldedNote = document.getElementById('foldedNote');
const progressFill = document.getElementById('progressFill');
const phaseTitle = document.getElementById('phaseTitle');
const foldDegEl = document.getElementById('foldDeg');

const bands = [
  document.getElementById('band0'),
  document.getElementById('band1'),
  document.getElementById('band2'),
];
const shades = [
  document.getElementById('shade0'),
  document.getElementById('shade1'),
  document.getElementById('shade2'),
];
const tailBoxes = [document.getElementById('tailBox0'), document.getElementById('tailBox1')];
const seamTags = [document.getElementById('seamTag0'), document.getElementById('seamTag1')];
const handItems = [
  document.getElementById('handItem0'),
  document.getElementById('handItem1'),
  document.getElementById('handItem2'),
];
const b0Top = document.getElementById('b0Top');
const b1Top = document.getElementById('b1Top');

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function render(t) {
  const open = easeInOutCubic(clamp(t, 0, 1));
  const foldFactor = 1 - open; // 1 = folded closed, 0 = flat open

  // Scale slightly on compact screens so card previews never clip
  const responsiveScale = window.innerWidth <= 1120 ? Math.min(0.86, window.innerWidth / 920) : 1;

  // Individual band angles create an unmistakable physical Z-accordion zigzag:
  // Band 0 tilts slightly backward in folded state so its bottom tail lip faces forward;
  // Band 1 pivots forward as the dark recessed valley pleat;
  // Band 2 pivots opposite to complete the packet.
  const angle0Deg = lerp(-24, 0, open);
  const angle1Deg = lerp(MAX_FOLD_DEG, 0, open);
  const angle2Deg = lerp(-MAX_FOLD_DEG + 10, 0, open);

  const a0 = (angle0Deg * Math.PI) / 180;
  const a1 = (angle1Deg * Math.PI) / 180;
  const a2 = (angle2Deg * Math.PI) / 180;

  // Compute exact connected hinge projection in Y & Z so seams NEVER detach
  const p0H = BAND_H * Math.cos(a0);
  const p1H = BAND_H * Math.cos(a1);
  const p2H = BAND_H * Math.cos(a2);

  // Subtle vertical overlap when tightly folded so the sheet looks stacked cleanly with zero slit
  const stackTighten = foldFactor * 10 + Math.sin(open * Math.PI) * 5;
  const totalH = p0H + p1H + p2H - stackTighten;
  const startY = SHEET_CENTER_Y - totalH * 0.5;

  // Band center coordinates (top edge anchored cleanly along the chain)
  const y0 = startY;
  const y1 = y0 + p0H - stackTighten * 0.5;
  const y2 = y1 + p1H - stackTighten * 0.5;

  const z0 = (BAND_H * 0.34) * Math.sin(Math.abs(a0));
  const z1 = -(BAND_H * 0.34) * Math.sin(Math.abs(a1));
  const z2 = (BAND_H * 0.34) * Math.sin(Math.abs(a2)) * 0.85;

  // Slight dramatic desk tilt when folded/mid-unfold, settling flat at t = 1
  const rigRotY = lerp(-8, 0, open);
  const rigRotX = lerp(9, 0, open);
  const rigTiltZ = lerp(-2.4, 0, open);
  sheetRig.style.transform = `scale(${responsiveScale.toFixed(3)}) rotateX(${rigRotX.toFixed(2)}deg) rotateY(${rigRotY.toFixed(2)}deg) rotateZ(${rigTiltZ.toFixed(2)}deg)`;

  // Place each band so its vertical midpoint matches its connected projected segment
  const ys = [y0 + p0H * 0.5 - BAND_H * 0.5, y1 + p1H * 0.5 - BAND_H * 0.5, y2 + p2H * 0.5 - BAND_H * 0.5];
  const zs = [z0, z1, z2];
  const angles = [angle0Deg, angle1Deg, angle2Deg];

  for (let i = 0; i < 3; i += 1) {
    bands[i].style.transform = `translate3d(0, ${ys[i].toFixed(1)}px, ${zs[i].toFixed(1)}px) rotateX(${angles[i].toFixed(2)}deg)`;
  }

  // Z-ordering: Band I stays crisp in front when folded; equal flat plane when open
  bands[0].style.zIndex = foldFactor > 0.35 ? '5' : '3';
  bands[1].style.zIndex = foldFactor > 0.35 ? '2' : '2';
  bands[2].style.zIndex = foldFactor > 0.35 ? '4' : '1';

  // Directional raking lamp shading across the accordion pleats
  const valleyShade = clamp(foldFactor * 0.72, 0, 0.72);
  shades[0].style.background = `linear-gradient(180deg, rgba(255, 248, 232, ${(foldFactor * 0.14).toFixed(3)}) 0%, transparent 55%, rgba(28, 20, 12, ${(foldFactor * 0.22).toFixed(3)}) 100%)`;
  shades[1].style.background = `linear-gradient(180deg, rgba(16, 12, 8, ${valleyShade.toFixed(3)}) 0%, rgba(16, 12, 8, ${(valleyShade * 0.55).toFixed(3)}) 48%, rgba(255, 244, 224, ${(foldFactor * 0.12).toFixed(3)}) 100%)`;
  shades[2].style.background = `linear-gradient(180deg, rgba(18, 13, 9, ${(foldFactor * 0.32).toFixed(3)}) 0%, transparent 45%, rgba(18, 13, 9, ${(foldFactor * 0.14).toFixed(3)}) 100%)`;

  // When tightly folded, tuck Band I's opening line subtly so only the peeking tail is prominent!
  b0Top.style.opacity = lerp(0.16, 1, clamp((open - 0.14) / 0.45, 0, 1)).toFixed(3);
  b1Top.style.opacity = lerp(0.08, 1, clamp((open - 0.25) / 0.45, 0, 1)).toFixed(3);

  // Brass clasp slides off as the sheet begins opening
  foldClasp.style.opacity = clamp(1 - open * 2.2, 0, 1).toFixed(3);
  foldClasp.style.transform = `translate3d(0, ${(y0 - open * 56).toFixed(1)}px, ${(z0 + 36).toFixed(1)}px)`;

  foldedNote.style.opacity = clamp(1 - open * 2.6, 0, 1).toFixed(3);
  foldedNote.style.transform = `translate3d(0, ${(y2 + p2H - BAND_H * 3 + 22).toFixed(1)}px, 0)`;

  // Handoff tail boxes & seam tags emerge cleanly on the unfolded sheet
  const tailOpacity = clamp(1 - Math.abs(open - 0.08) * 1.4, 0, 1) * 0.85;
  const seamOpacity = clamp((open - 0.65) / 0.3, 0, 1);
  tailBoxes.forEach((box) => {
    box.style.opacity = Math.max(tailOpacity, seamOpacity * 0.72).toFixed(3);
  });
  seamTags.forEach((tag) => {
    tag.style.opacity = seamOpacity.toFixed(3);
  });

  // Dynamic desk shadow expands vertically with the unfolding paper
  deskShadow.style.transform = `scale(${lerp(0.94, 1.04, open).toFixed(3)}, ${lerp(0.86, 2.05, open).toFixed(3)})`;
  deskShadow.style.opacity = lerp(0.85, 0.58, open).toFixed(3);

  // Update sidebar readouts
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
  const displayDeg = Math.round(Math.abs(angle1Deg));
  foldDegEl.textContent = `${displayDeg}°`;

  if (t < 0.28) {
    phaseTitle.textContent = '01 · Folded Sheet';
    handItems[0].classList.add('is-active');
    handItems[1].classList.remove('is-active');
    handItems[2].classList.remove('is-active');
  } else if (t < 0.76) {
    phaseTitle.textContent = '02 · Mid-Unfold';
    handItems[0].classList.add('is-active');
    handItems[1].classList.add('is-active');
    handItems[2].classList.remove('is-active');
  } else {
    phaseTitle.textContent = '03 · Full Corpse';
    handItems.forEach((li) => li.classList.add('is-active'));
  }
}

const proxy = { t: 0 };

document.fonts.ready.then(() => {
  render(reduced ? 1 : 0);

  if (reduced) return;

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => render(proxy.t));
});
