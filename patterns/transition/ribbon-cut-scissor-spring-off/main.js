import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunables
const SCRUB = 0.6;
const RIBBON_Y = 492;
const HALF_RIBBON_H = 24;
const OPEN_ANGLE = 24; // half-angle per blade (48 deg full jaw spread)

const $ = (sel) => document.querySelector(sel);

const curtainLeft = $('#curtain-left');
const curtainRight = $('#curtain-right');
const seamGlow = $('#seam-glow');
const inHero = $('#in-hero');

const ribbonLeft = $('#ribbon-left');
const ribbonLeftSheen = $('#ribbon-left-sheen');
const ribbonRight = $('#ribbon-right');
const ribbonRightSheen = $('#ribbon-right-sheen');
const ribbonKnot = $('#ribbon-knot');

const stanchions = $('#stanchions');
const scissors = $('#scissors');
const bladeUpper = $('#blade-upper');
const bladeLower = $('#blade-lower');
const shearGlint = $('#shear-glint');
const confetti = $('#confetti');
const galaChip = $('#gala-chip');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInCubic = (t) => t * t * t;

function ribbonPath(x0, y0, cx1, cy1, cx2, cy2, x1, y1, h, notchSide) {
  let tipTop;
  let tipMid;
  let tipBot;
  if (notchSide === 'right') {
    tipTop = `L ${x1.toFixed(1)} ${(y1 - h).toFixed(1)}`;
    tipMid = `L ${(x1 - 18).toFixed(1)} ${y1.toFixed(1)}`;
    tipBot = `L ${x1.toFixed(1)} ${(y1 + h).toFixed(1)}`;
    return {
      area: `M ${x0.toFixed(1)} ${(y0 - h).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - h).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - h).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - h).toFixed(1)} ${tipMid} ${tipBot} C ${cx2.toFixed(1)} ${(cy2 + h).toFixed(1)}, ${cx1.toFixed(1)} ${(cy1 + h).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + h).toFixed(1)} Z`,
      sheen: `M ${x0.toFixed(1)} ${(y0 - 4).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - 4).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - 4).toFixed(1)}, ${(x1 - 14).toFixed(1)} ${(y1 - 4).toFixed(1)}`,
    };
  }
  if (notchSide === 'left') {
    return {
      area: `M ${x0.toFixed(1)} ${(y0 - h).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - h).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - h).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - h).toFixed(1)} L ${x1.toFixed(1)} ${(y1 + h).toFixed(1)} C ${cx2.toFixed(1)} ${(cy2 + h).toFixed(1)}, ${cx1.toFixed(1)} ${(cy1 + h).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + h).toFixed(1)} L ${(x0 + 18).toFixed(1)} ${y0.toFixed(1)} Z`,
      sheen: `M ${(x0 + 14).toFixed(1)} ${(y0 - 4).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - 4).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - 4).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - 4).toFixed(1)}`,
    };
  }
  return {
    area: `M ${x0.toFixed(1)} ${(y0 - h).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - h).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - h).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - h).toFixed(1)} L ${x1.toFixed(1)} ${(y1 + h).toFixed(1)} C ${cx2.toFixed(1)} ${(cy2 + h).toFixed(1)}, ${cx1.toFixed(1)} ${(cy1 + h).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + h).toFixed(1)} Z`,
    sheen: `M ${x0.toFixed(1)} ${(y0 - 4).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - 4).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - 4).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - 4).toFixed(1)}`,
  };
}

function render(progress) {
  const p = clamp01(progress);

  // Beat 1 (0 -> 0.56): Scissors close tightly onto the taut ribbon at center
  const closeT = smoothstep(0.0, 0.56, p);
  // Beat 2 (0.56 -> 1.0): Cut snaps, ribbon ends whip outward in S-curves, velvet curtains part
  const cutT = clamp01((p - 0.56) / 0.44);
  const whip = easeOutCubic(cutT);
  const partEase = smoothstep(0.52, 0.98, p);

  // Blade jaw angle: wide open -> pinching tight at p=0.5 (6 deg) -> completely closed at 0.56
  const bladeDeg = OPEN_ANGLE * (1 - closeT);
  bladeUpper.setAttribute('transform', `rotate(${(-bladeDeg).toFixed(2)})`);
  bladeLower.setAttribute('transform', `rotate(${bladeDeg.toFixed(2)})`);

  // Scissors rise slightly into exact bite, then glide smoothly off below as gallery unveils
  const scisY = RIBBON_Y + (1 - closeT) * 18 + easeInCubic(cutT) * 320;
  const scisScale = 1.0 + Math.sin(closeT * Math.PI) * 0.04 - cutT * 0.14;
  const scisOpacity = 1 - smoothstep(0.76, 0.98, p);
  scissors.setAttribute(
    'transform',
    `translate(640, ${scisY.toFixed(1)}) scale(${scisScale.toFixed(3)})`
  );
  scissors.style.opacity = scisOpacity.toFixed(3);

  // Metallic shear glint flares right around the pinch/cut moment (p ~ 0.5)
  const glint = Math.exp(-(((p - 0.52) / 0.095) ** 2));
  shearGlint.setAttribute('opacity', glint.toFixed(3));
  shearGlint.setAttribute(
    'transform',
    `translate(640, ${RIBBON_Y}) scale(${(0.55 + glint * 0.85).toFixed(3)}) rotate(${(p * 45).toFixed(1)})`
  );

  // Curtain split reveals a razor-bright sliver right at p=0.5, then parts completely left & right
  const splitPct = smoothstep(0.42, 0.54, p) * 2.2 + easeOutCubic(Math.max(0, (p - 0.56) / 0.44)) * 52;
  curtainLeft.style.transform = `translate3d(${(-splitPct).toFixed(2)}%, 0, 0)`;
  curtainRight.style.transform = `translate3d(${splitPct.toFixed(2)}%, 0, 0)`;
  seamGlow.setAttribute('opacity', (smoothstep(0.4, 0.52, p) * (1 - smoothstep(0.58, 0.72, p))).toFixed(3));

  // Incoming gallery lifts gently into place
  const inScale = 0.96 + partEase * 0.04;
  const inY = (1 - partEase) * 18;
  inHero.style.transform = `translate3d(0, ${inY.toFixed(1)}px, 0) scale(${inScale.toFixed(4)})`;

  // Ribbon geometry: taut straight span -> slight pinch -> S-curve spring recoil whip ends
  if (cutT <= 0.001) {
    const pinchH = HALF_RIBBON_H * (1 - closeT * 0.36);
    const lEnd = 640 - closeT * 6;
    const rStart = 640 + closeT * 6;
    const sag = closeT * 4;

    const lGeom = ribbonPath(68, RIBBON_Y, 260, RIBBON_Y + sag, 490, RIBBON_Y - sag, lEnd, RIBBON_Y, pinchH, 'none');
    ribbonLeft.setAttribute('d', lGeom.area);
    ribbonLeftSheen.setAttribute('d', lGeom.sheen);

    const rGeom = ribbonPath(rStart, RIBBON_Y, 790, RIBBON_Y - sag, 1020, RIBBON_Y + sag, 1212, RIBBON_Y, pinchH, 'none');
    ribbonRight.setAttribute('d', rGeom.area);
    ribbonRightSheen.setAttribute('d', rGeom.sheen);

    ribbonKnot.setAttribute('opacity', (1 - closeT * 0.3).toFixed(3));
    ribbonKnot.setAttribute('transform', `translate(640, ${RIBBON_Y}) scale(${(1 - closeT * 0.25).toFixed(3)}, 1)`);
  } else {
    // Cut ends fly outward toward left & right stanchions with bold forked S-curve curls
    const lTipX = 634 - whip * 375;
    const lTipY = RIBBON_Y + whip * 128;
    const lGeom = ribbonPath(
      68,
      RIBBON_Y,
      145,
      RIBBON_Y + whip * 140,
      lTipX * 0.85,
      RIBBON_Y - whip * 42,
      lTipX,
      lTipY,
      HALF_RIBBON_H,
      'right'
    );
    ribbonLeft.setAttribute('d', lGeom.area);
    ribbonLeftSheen.setAttribute('d', lGeom.sheen);

    const rTipX = 646 + whip * 375;
    const rTipY = RIBBON_Y + whip * 128;
    const rGeom = ribbonPath(
      rTipX,
      rTipY,
      rTipX + (1212 - rTipX) * 0.22,
      RIBBON_Y - whip * 42,
      1135,
      RIBBON_Y + whip * 140,
      1212,
      RIBBON_Y,
      HALF_RIBBON_H,
      'left'
    );
    ribbonRight.setAttribute('d', rGeom.area);
    ribbonRightSheen.setAttribute('d', rGeom.sheen);

    ribbonKnot.setAttribute('opacity', '0');
  }

  // Confetti flecks bloom outward near lower corners once ribbon snaps
  confetti.setAttribute('opacity', (whip * 0.92).toFixed(3));
  confetti.setAttribute('transform', `translate(0, ${(whip * -24).toFixed(1)})`);
  stanchions.style.opacity = (1 - cutT * 0.16).toFixed(3);

  // Subtle status chip
  if (p < 0.34) {
    galaChip.textContent = 'RIBBON TAUT · READY';
  } else if (p < 0.62) {
    galaChip.textContent = 'BLADES CLOSING · CUT';
  } else {
    galaChip.textContent = 'GALLERY UNVEILED';
  }
}

const proxy = { p: 0 };
const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
});

mm.add('(prefers-reduced-motion: reduce)', () => {
  render(1);
});

render(0);
