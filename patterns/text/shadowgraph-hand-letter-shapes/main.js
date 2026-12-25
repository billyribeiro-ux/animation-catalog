import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const WORD = 'FORM';
const SCRUB = 0.65;
const LAMP_X = 540;
const LAMP_Y = 196;

const screenSvg = document.getElementById('screen');
const handShadowsLayer = document.getElementById('handShadows');
const glyphLayer = document.getElementById('glyphLayer');
const hotspotEl = document.getElementById('hotspotEl');
const apertureRing = document.getElementById('apertureRing');
const focusValEl = document.getElementById('focusVal');
const glyphValEl = document.getElementById('glyphVal');
const focusFillEl = document.getElementById('focusFill');
const stateNoteEl = document.getElementById('stateNote');
const glyphPipsEl = document.getElementById('glyphPips');

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Build bottom glyph progress pips
const pipNodes = [...WORD].map((ch) => {
  const p = document.createElement('span');
  p.className = 'pip';
  p.textContent = ch;
  glyphPipsEl.appendChild(p);
  return p;
});

// Anatomical hand geometry in local coords (origin at wrist center, fingers pointing UP)
// Mirror horizontally via scale(-1, 1) for right hand so both thumbs face inward.
const FINGER_SPECS = [
  { name: 'thumb', bx: 28, by: -20, len1: 36, len2: 28, w1: 18, w2: 14 },
  { name: 'index', bx: 22, by: -68, len1: 50, len2: 38, w1: 14.5, w2: 11.5 },
  { name: 'middle', bx: 5, by: -74, len1: 56, len2: 44, w1: 15, w2: 12 },
  { name: 'ring', bx: -12, by: -68, len1: 50, len2: 38, w1: 14, w2: 11 },
  { name: 'pinky', bx: -27, by: -58, len1: 38, len2: 29, w1: 12, w2: 9.5 },
];

// 3 expressive hand poses (left hand space; mirrored for right hand)
// Pose 0: poised low at the outer wings leaving warm paper screen open
// Pose 1: swept high mid-formation curving inward toward the emerging letters
// Pose 2: razor-sharp symmetric framing gesture pointing into the locked headline
const POSES = [
  {
    wx: 120, wy: 432, rot: 18, scale: 1.0,
    angles: [[48, 22], [12, 16], [2, 10], [-9, 8], [-22, 12]],
  },
  {
    wx: 158, wy: 368, rot: 26, scale: 1.04,
    angles: [[56, 30], [18, 34], [2, 22], [-14, 14], [-30, 10]],
  },
  {
    wx: 162, wy: 348, rot: 30, scale: 1.02,
    angles: [[52, 18], [14, 4], [-3, -4], [-18, -8], [-34, -10]],
  },
];

// 4 concentric penumbra passes scaled from rear lamp (zero slow Gaussian filters!)
const SHADOW_PASSES = [
  { spreadScale: 0.14, color: '#6b3b18', baseAlpha: 0.11 },
  { spreadScale: 0.08, color: '#4c280e', baseAlpha: 0.18 },
  { spreadScale: 0.035, color: '#2e1608', baseAlpha: 0.28 },
  { spreadScale: 0.0, color: '#170c05', baseAlpha: 0.94 },
];

function createHandRig(passColor, sideSign) {
  const wrap = el('g', { fill: passColor }, handShadowsLayer);
  const root = el('g', {}, wrap);

  // Forearm entering cleanly from lower-outer edge
  el('path', {
    d: 'M -30,190 L -26,12 C -26,-8 26,-8 26,12 L 32,190 Z',
  }, root);

  // Sculpted anatomical palm silhouette
  el('path', {
    d: 'M -30,6 C -38,-22 -36,-56 -26,-68 C -10,-80 18,-80 30,-66 C 40,-52 40,-20 30,4 C 14,18 -14,18 -30,6 Z',
  }, root);

  // Articulated fingers (2 segments each with rounded joints)
  const fingers = FINGER_SPECS.map((spec) => {
    const base = el('g', { transform: `translate(${spec.bx}, ${spec.by})` }, root);
    el('rect', {
      x: -spec.w1 / 2,
      y: -spec.len1,
      width: spec.w1,
      height: spec.len1 + 8,
      rx: spec.w1 / 2,
    }, base);
    const tip = el('g', { transform: `translate(0, ${-spec.len1 + 4})` }, base);
    el('rect', {
      x: -spec.w2 / 2,
      y: -spec.len2,
      width: spec.w2,
      height: spec.len2 + 6,
      rx: spec.w2 / 2,
    }, tip);
    return { base, tip };
  });

  return { wrap, root, fingers, sideSign };
}

const handRigs = SHADOW_PASSES.map((pass) => ({
  pass,
  left: createHandRig(pass.color, 1),
  right: createHandRig(pass.color, -1),
}));

// Build 4 monumental shadow letterforms with concentric penumbra copies
const GLYPH_XS = [386, 490, 592, 696];
const GLYPH_Y = 204;
const GLYPH_WINDOWS = [
  [0.18, 0.44],
  [0.34, 0.62],
  [0.52, 0.78],
  [0.66, 0.92],
];

const glyphRigs = [...WORD].map((char, i) => {
  const gx = GLYPH_XS[i];
  const group = el('g', {}, glyphLayer);
  const copies = SHADOW_PASSES.map((pass) => {
    const t = el('text', {
      x: gx,
      y: GLYPH_Y,
      'text-anchor': 'middle',
      'font-family': 'var(--wide)',
      'font-weight': 900,
      'font-size': 114,
      fill: pass.color,
      opacity: 0,
    }, group);
    t.textContent = char;
    return { node: t, pass };
  });
  return { char, gx, group, copies, window: GLYPH_WINDOWS[i] };
});

function samplePose(p) {
  const seg = p < 0.5 ? 0 : 1;
  const localT = seg === 0 ? smoothstep(0, 0.5, p) : smoothstep(0.5, 1, p);
  const a = POSES[seg];
  const b = POSES[seg + 1];
  return {
    wx: lerp(a.wx, b.wx, localT),
    wy: lerp(a.wy, b.wy, localT),
    rot: lerp(a.rot, b.rot, localT),
    scale: lerp(a.scale, b.scale, localT),
    angles: a.angles.map((pair, idx) => [
      lerp(pair[0], b.angles[idx][0], localT),
      lerp(pair[1], b.angles[idx][1], localT),
    ]),
  };
}

function applyHandPose(rig, pass, pose, spread) {
  const sx = 1 + spread * pass.spreadScale;
  const sy = 1 + spread * pass.spreadScale;
  const driftX = pass.spreadScale * spread * 24 * (rig.sideSign === 1 ? -1 : 1);
  const driftY = pass.spreadScale * spread * 14;
  rig.wrap.setAttribute(
    'transform',
    `translate(${(LAMP_X + driftX).toFixed(1)}, ${(LAMP_Y + driftY).toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translate(${-LAMP_X}, ${-LAMP_Y})`
  );

  const tx = rig.sideSign === 1 ? pose.wx : 1080 - pose.wx;
  const rot = rig.sideSign === 1 ? pose.rot : -pose.rot;
  rig.root.setAttribute(
    'transform',
    `translate(${tx.toFixed(1)}, ${pose.wy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${(rig.sideSign * pose.scale).toFixed(3)}, ${pose.scale.toFixed(3)})`
  );

  rig.fingers.forEach((f, idx) => {
    const [a1, a2] = pose.angles[idx];
    f.base.setAttribute('transform', `translate(${FINGER_SPECS[idx].bx}, ${FINGER_SPECS[idx].by}) rotate(${a1.toFixed(1)})`);
    f.tip.setAttribute('transform', `translate(0, ${(-FINGER_SPECS[idx].len1 + 4).toFixed(1)}) rotate(${a2.toFixed(1)})`);
  });
}

function render(p) {
  const progress = clamp01(p);
  const pose = samplePose(progress);
  const spread = lerp(1.0, 0.035, smoothstep(0.06, 0.92, progress));

  // Animate hands with tightening optical penumbra
  handRigs.forEach(({ pass, left, right }) => {
    const isCore = pass.spreadScale === 0;
    const alpha = isCore
      ? lerp(0.56, 0.96, smoothstep(0.08, 0.92, progress))
      : pass.baseAlpha * lerp(1.1, 0.25, smoothstep(0.35, 0.96, progress));
    left.wrap.setAttribute('opacity', alpha.toFixed(3));
    right.wrap.setAttribute('opacity', alpha.toFixed(3));
    applyHandPose(left, pass, pose, spread);
    applyHandPose(right, pass, pose, spread);
  });

  // Tighten lantern hotspot & optical ring
  hotspotEl.setAttribute('opacity', lerp(0.55, 1.0, progress).toFixed(2));
  apertureRing.setAttribute('r', lerp(255, 178, smoothstep(0, 1, progress)).toFixed(1));
  apertureRing.setAttribute('stroke-opacity', lerp(0.18, 0.42, progress).toFixed(2));

  // Animate each letter shadow sharpening left-to-right from diffuse blur to crisp ink
  let sharpCount = 0;
  glyphRigs.forEach((g, idx) => {
    const [w0, w1] = g.window;
    const t = smoothstep(w0, w1, progress);
    const localSpread = lerp(1.0, 0.0, t);
    if (t >= 0.88) sharpCount += 1;

    g.copies.forEach(({ node, pass }, passIdx) => {
      const isCore = passIdx === g.copies.length - 1;
      const enter = smoothstep(w0 - 0.06, w0 + 0.08, progress);
      const liftY = lerp(28, 0, t);
      const offsetX = (g.gx - LAMP_X) * localSpread * pass.spreadScale * 0.55;
      const offsetY = (GLYPH_Y - LAMP_Y) * localSpread * pass.spreadScale * 0.55 + pass.spreadScale * localSpread * 24;
      const s = 1 + localSpread * pass.spreadScale * 0.72;
      node.setAttribute(
        'transform',
        `translate(${(g.gx + offsetX).toFixed(1)}, ${(GLYPH_Y + liftY + offsetY).toFixed(1)}) scale(${s.toFixed(3)}) translate(${-g.gx}, ${-GLYPH_Y})`
      );
      const opacity = isCore
        ? enter * lerp(0.24, 0.96, t)
        : enter * pass.baseAlpha * lerp(1.4, 0.08, t);
      node.setAttribute('opacity', opacity.toFixed(3));
    });

    const pip = pipNodes[idx];
    pip.classList.toggle('sharp', t >= 0.88);
    pip.classList.toggle('mid', t > 0.12 && t < 0.88);
  });

  // DOM readouts
  const focusPct = Math.round(lerp(12, 100, smoothstep(0, 0.95, progress)));
  const focusTag = focusPct < 36 ? 'Soft' : focusPct < 84 ? 'Forming' : 'Sharp';
  focusValEl.textContent = `${focusPct}% · ${focusTag}`;
  glyphValEl.textContent = `${sharpCount} / ${WORD.length}`;
  focusFillEl.style.width = `${(progress * 100).toFixed(1)}%`;

  if (progress < 0.14) {
    stateNoteEl.textContent = 'Warm rag paper illuminated · Hands poised at lower wings';
  } else if (progress < 0.84) {
    stateNoteEl.textContent = 'Hands curving inward as letter penumbra tightens glyph by glyph';
  } else {
    stateNoteEl.textContent = 'Lantern locked at sharp focus · FORM cast in silhouette';
  }
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reducedMotion) {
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
