/**
 * Shape window curtain morph: a plum cover opens through a cream-framed CSS shape() window
 * that morphs smoothly from a small keyhole into a wide arch with rounding shoulders, then
 * an oval that expands to reveal the ochre-and-ink next page whole.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // total seconds for keyhole -> arch -> oval -> full frame
const COVER_FADE = 0.34; // seconds to fade cover typography before the window widens past it
const RIM_WIDTH_START = 10; // px cream rim width at keyhole state
const RIM_WIDTH_MID = 16; // px cream rim width during arch/oval expansion
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const nextPage = document.querySelector('[data-next-page]');
const coverUi = [...document.querySelectorAll('[data-cover-ui]')];
const triggerBtn = document.querySelector('[data-trigger]');
const returnBtn = document.querySelector('[data-return]');
const rimSvg = document.querySelector('[data-rim-svg]');
const rimOuter = document.querySelector('[data-rim-outer]');
const rimInner = document.querySelector('[data-rim-inner]');

const SUPPORTS_SHAPE =
  typeof CSS !== 'undefined' &&
  CSS.supports('clip-path', 'shape(from 0px 0px, curve to 10px 10px with 5px 0px / 10px 5px, close)');

/**
 * 8-point closed cubic Bezier contour in normalized coordinates centered at (0, 0),
 * scaled against the viewport half-size so every stage shares identical topology:
 *  0: top crown
 *  1: upper-right shoulder
 *  2: right waist / cheek
 *  3: lower-right flank
 *  4: bottom sill center
 *  5: lower-left flank
 *  6: left waist / cheek
 *  7: upper-left shoulder
 * Each segment i -> (i+1)%8 is defined by anchor P[i] and handles out[i], in[(i+1)%8].
 */
function makeSymmetricContour(anchorsRight, handlesOutRight, handlesInRight) {
  // Anchors on right side: [0]=top(0,y0), [1]=shoulder(x1,y1), [2]=waist(x2,y2), [3]=lower(x3,y3), [4]=bottom(0,y4)
  const [p0, p1, p2, p3, p4] = anchorsRight;
  const pts = [
    p0,
    p1,
    p2,
    p3,
    p4,
    [-p3[0], p3[1]],
    [-p2[0], p2[1]],
    [-p1[0], p1[1]],
  ];
  // Build 8 cubic segments [cp1, cp2, end]
  const segs = [
    [handlesOutRight[0], handlesInRight[0], pts[1]],
    [handlesOutRight[1], handlesInRight[1], pts[2]],
    [handlesOutRight[2], handlesInRight[2], pts[3]],
    [handlesOutRight[3], handlesInRight[3], pts[4]],
    // Mirror segments 3..0 back up the left side
    [[-handlesInRight[3][0], handlesInRight[3][1]], [-handlesOutRight[3][0], handlesOutRight[3][1]], pts[5]],
    [[-handlesInRight[2][0], handlesInRight[2][1]], [-handlesOutRight[2][0], handlesOutRight[2][1]], pts[6]],
    [[-handlesInRight[1][0], handlesInRight[1][1]], [-handlesOutRight[1][0], handlesOutRight[1][1]], pts[7]],
    [[-handlesInRight[0][0], handlesInRight[0][1]], [-handlesOutRight[0][0], handlesOutRight[0][1]], pts[0]],
  ];
  return { start: pts[0], segs };
}

// Stage 0: Classic small keyhole (circular head + pinched waist + flared base)
const KEYHOLE = makeSymmetricContour(
  [
    [0, -0.34],
    [0.105, -0.22],
    [0.048, -0.06],
    [0.095, 0.31],
    [0, 0.31],
  ],
  [
    [0.062, -0.34],
    [0.105, -0.14],
    [0.06, 0.06],
    [0.095, 0.31],
  ],
  [
    [0.105, -0.29],
    [0.088, -0.1],
    [0.082, 0.2],
    [0.05, 0.31],
  ]
);

// Stage 1: Wide arch with shoulders visibly rounding toward an oval
const ARCH = makeSymmetricContour(
  [
    [0, -0.78],
    [0.44, -0.56],
    [0.54, 0.04],
    [0.51, 0.68],
    [0, 0.76],
  ],
  [
    [0.25, -0.78],
    [0.52, -0.34],
    [0.54, 0.28],
    [0.42, 0.75],
  ],
  [
    [0.39, -0.69],
    [0.54, -0.14],
    [0.53, 0.52],
    [0.22, 0.76],
  ]
);

// Stage 2: Smooth wide oval
const OVAL = makeSymmetricContour(
  [
    [0, -0.96],
    [0.64, -0.68],
    [0.88, 0.0],
    [0.64, 0.68],
    [0, 0.96],
  ],
  [
    [0.36, -0.96],
    [0.81, -0.44],
    [0.88, 0.34],
    [0.36, 0.96],
  ],
  [
    [0.54, -0.82],
    [0.88, -0.34],
    [0.81, 0.44],
    [0.36, 0.96],
  ]
);

// Stage 3: Full-frame oversized oval clearing all 4 viewport corners
const FULL = makeSymmetricContour(
  [
    [0, -1.65],
    [1.18, -1.16],
    [1.62, 0.0],
    [1.18, 1.16],
    [0, 1.65],
  ],
  [
    [0.66, -1.65],
    [1.48, -0.76],
    [1.62, 0.58],
    [0.66, 1.65],
  ],
  [
    [0.98, -1.42],
    [1.62, -0.58],
    [1.48, 0.76],
    [0.66, 1.65],
  ]
);

const lerp = (a, b, t) => a + (b - a) * t;
const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function blendContours(a, b, t) {
  return {
    start: lerpPt(a.start, b.start, t),
    segs: a.segs.map((seg, idx) => [
      lerpPt(seg[0], b.segs[idx][0], t),
      lerpPt(seg[1], b.segs[idx][1], t),
      lerpPt(seg[2], b.segs[idx][2], t),
    ]),
  };
}

function sampleContour(progress) {
  if (progress <= 0.5) {
    const t = progress / 0.5;
    return blendContours(KEYHOLE, ARCH, t);
  }
  if (progress <= 0.78) {
    const t = (progress - 0.5) / 0.28;
    return blendContours(ARCH, OVAL, t);
  }
  const t = (progress - 0.78) / 0.22;
  return blendContours(OVAL, FULL, t);
}

const state = {
  progress: 0,
  open: false,
};

function render() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const cx = width * 0.5;
  const cy = height * 0.5;
  // Scale against a balanced square-ish reference so the keyhole stays well-proportioned
  const scaleX = width * 0.5;
  const scaleY = height * 0.5;

  rimSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  if (state.progress >= 0.999) {
    nextPage.style.clipPath = 'none';
    rimSvg.style.opacity = '0';
    return;
  }

  const contour = sampleContour(gsap.utils.clamp(0, 1, state.progress));
  const mapX = (nx) => cx + nx * scaleX;
  const mapY = (ny) => cy + ny * scaleY;

  const sx = mapX(contour.start[0]).toFixed(1);
  const sy = mapY(contour.start[1]).toFixed(1);

  let svgD = `M ${sx} ${sy}`;
  let shapeParts = [`from ${sx}px ${sy}px`];

  for (const [c1, c2, end] of contour.segs) {
    const c1x = mapX(c1[0]).toFixed(1);
    const c1y = mapY(c1[1]).toFixed(1);
    const c2x = mapX(c2[0]).toFixed(1);
    const c2y = mapY(c2[1]).toFixed(1);
    const ex = mapX(end[0]).toFixed(1);
    const ey = mapY(end[1]).toFixed(1);
    svgD += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`;
    shapeParts.push(`curve to ${ex}px ${ey}px with ${c1x}px ${c1y}px / ${c2x}px ${c2y}px`);
  }
  svgD += ' Z';
  shapeParts.push('close');

  nextPage.style.clipPath = SUPPORTS_SHAPE
    ? `shape(${shapeParts.join(', ')})`
    : `path('${svgD}')`;

  rimOuter.setAttribute('d', svgD);
  rimInner.setAttribute('d', svgD);

  const rimFade = state.progress > 0.86 ? 1 - (state.progress - 0.86) / 0.14 : 1;
  const rimW = lerp(RIM_WIDTH_START, RIM_WIDTH_MID, Math.min(1, state.progress * 1.4));
  rimOuter.setAttribute('stroke-width', rimW.toFixed(1));
  rimSvg.style.opacity = String(gsap.utils.clamp(0, 1, rimFade));
}

let activeTl = null;

function openCurtain() {
  if (state.open) return;
  state.open = true;
  if (activeTl) activeTl.kill();

  if (reduced) {
    state.progress = 1;
    gsap.set(coverUi, { autoAlpha: 0 });
    render();
    return;
  }

  activeTl = gsap.timeline();
  activeTl.to(coverUi, {
    autoAlpha: 0,
    duration: COVER_FADE,
    ease: 'power2.out',
  }, 0);

  // Pace the morph so at ~1.05s (mid capture) progress lands right around 0.50 (wide rounding arch)
  // and settles completely at 1.0 by 1.85s (before the ~2.0s end capture).
  activeTl.to(state, {
    progress: 0.5,
    duration: DURATION * 0.56,
    ease: 'power2.inOut',
    onUpdate: render,
  }, 0.04);

  activeTl.to(state, {
    progress: 1,
    duration: DURATION * 0.44 - 0.04,
    ease: 'power2.in',
    onUpdate: render,
  }, DURATION * 0.56 + 0.04);
}

function closeCurtain() {
  if (!state.open) return;
  state.open = false;
  if (activeTl) activeTl.kill();

  if (reduced) {
    state.progress = 0;
    gsap.set(coverUi, { autoAlpha: 1 });
    render();
    return;
  }

  activeTl = gsap.timeline();
  activeTl.to(state, {
    progress: 0,
    duration: 1.15,
    ease: 'power3.inOut',
    onUpdate: render,
  }, 0);
  activeTl.to(coverUi, {
    autoAlpha: 1,
    duration: 0.4,
    ease: 'power2.out',
  }, 0.72);
}

triggerBtn.addEventListener('click', openCurtain);
returnBtn.addEventListener('click', closeCurtain);
window.addEventListener('resize', render);
render();
