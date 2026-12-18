/**
 * An airship leaves its mooring mast, in three movements under one scrubbed timeline:
 * moored at dawn with the ground crew on the lines; bow holding the cup while the hull
 * pitches up past the mast head and the handling ropes fall away; then a slow camera
 * pull-back shrinks the whole scene until the ship is a silver sliver crossing the cloud
 * deck. Everything is a pure function of scroll progress, so every stop settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PITCH_KEYS = [[0, 0], [0.32, 3], [0.55, 10], [0.78, 6], [1, 4]]; // bow-up degrees at the cup
const SCALE_KEYS = [[0, 1], [0.5, 0.94], [0.8, 0.5], [1, 0.16]]; // camera pull-back on the world
const FREE_X_KEYS = [[0.62, 435.9], [1, 800]]; // bow's screen x once she leaves the cup
const FREE_Y_KEYS = [[0.62, 335.7], [1, 292]]; // bow's screen y once she leaves the cup
const PAN_KEYS = [[0.62, 0], [1, 420]]; // the mast and its field drop away below frame
const ROPE_FADE_KEYS = [[0.62, 1], [0.78, 0]]; // mooring lines gone before the far shot
const RELEASE_AT = 0.62; // progress where the bow leaves the cup
const DROP_AT = 0.35; // progress where the handling ropes are let go
const BALLAST_T0 = 0.33; // first ballast thread cuts loose
const BALLAST_GAP = 0.028; // stagger between threads
const BALLAST_LIFE = 0.38; // fall time of one thread
const BALLAST_X = [180, 265, 350, 435, 520, 600, 665, 720]; // hull frames that vent ballast
const SLACK_KEYS = [[0, 0.12], [0.32, 1]]; // rope sag while the crew still holds them
const LEAN_KEYS = [[0, -13], [0.32, -6], [0.45, 0], [1, 0]]; // ground crew leaning on the lines
const NEAR_KEYS = [[0.25, 0], [0.55, 1]]; // mid cloud bank fades in
const HIGH_KEYS = [[0.55, 0], [0.9, 1]]; // cloud deck fades in for the far shot
const ALT_KEYS = [[0, 0], [0.35, 0.04], [0.62, 0.4], [1, 1]];
const ALT_MAX = 1850; // feet at full progress
const CUP = [380, 340]; // the mast head, in world coordinates
// ---------------------------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const key = (p, stops) => {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [t0, v0] = stops[i - 1];
      const [t1, v1] = stops[i];
      const u = (p - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (u * u * (3 - 2 * u));
    }
  }
  return stops[stops.length - 1][1];
};

const world = document.getElementById('world');
const ship = document.getElementById('ship');
const shadow = document.getElementById('shadow');
const cloudsFar = document.getElementById('cloudsFar');
const cloudsNear = document.getElementById('cloudsNear');
const cloudsHigh = document.getElementById('cloudsHigh');
const braces = document.getElementById('braces');
const ropesG = document.getElementById('ropes');
const ballastG = document.getElementById('ballast');
const crewG = document.getElementById('crew');
const vsG = document.getElementById('vseams');
const altEl = document.querySelector('[data-alt]');
const fill = document.querySelector('[data-fill]');

const el = (name, attrs) => {
  const node = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

// Clouds: flat poster banks built from ellipse clusters.
const BLOBS = [[0, 0, 60, 18], [42, -9, 42, 14], [-44, -6, 38, 13], [6, -15, 30, 12]];
function buildClouds(group, clusters, shadowFill) {
  for (const [x, y, s] of clusters) {
    for (const [bx, by, rx, ry] of BLOBS) {
      group.appendChild(el('ellipse', {
        cx: x + bx * s, cy: y + (by + 9) * s, rx: rx * s, ry: ry * s, fill: shadowFill,
      }));
    }
    for (const [bx, by, rx, ry] of BLOBS) {
      group.appendChild(el('ellipse', {
        cx: x + bx * s, cy: y + by * s, rx: rx * s, ry: ry * s,
      }));
    }
  }
}
buildClouds(cloudsFar, [[170, 330, 1], [700, 300, 0.8], [1130, 345, 0.95], [460, 355, 0.6]], '#e0b89c');
buildClouds(cloudsNear, [[110, 480, 1.7], [860, 505, 2.3], [1230, 462, 1.5], [520, 525, 1.2], [1450, 510, 1.6]], '#e6c2a8');
buildClouds(cloudsHigh, [[230, 235, 2.5], [880, 205, 3.1], [1420, 270, 2.3], [630, 325, 1.9], [1110, 370, 2.1]], '#e8c3a6');

// Mast bracing.
let braceD = '';
for (const y of [580, 535, 490, 445]) braceD += `M368 ${y}L392 ${y - 34}M392 ${y}L368 ${y - 34}`;
braces.setAttribute('d', braceD);

// Hull geometry helpers (hull local space: nose at 0,0, tail at +820).
const HULL_HALF = (x) => 14 + 92 * Math.pow(Math.sin(Math.min(1, x / 820) * Math.PI), 0.65);
for (const x of [90, 170, 250, 330, 410, 490, 570]) {
  const h = HULL_HALF(x);
  vsG.appendChild(el('path', { d: `M ${x} ${-h.toFixed(1)} Q ${x - 10} 0 ${x} ${h.toFixed(1)}`, 'vector-effect': 'non-scaling-stroke' }));
}

// Ground crew: small silhouettes that lean on the lines, then stand up.
const CREW = [[180, 600], [300, 596], [420, 600], [560, 596], [700, 600], [820, 596]];
const crewEls = CREW.map(([x, y]) => {
  const g = el('g', {});
  g.appendChild(el('circle', { cx: 0, cy: -16, r: 4, fill: '#241a26', stroke: 'none' }));
  g.appendChild(el('path', { d: 'M0 -11L0 -3M-4 0L0 -3L4 0M-6 -9L0 -6L6 -9' }));
  crewG.appendChild(g);
  return { g, x, y };
});

// Handling ropes: one per hull attach point.
const ROPE_X = [150, 250, 350, 450, 550, 650, 745];
const ropes = ROPE_X.map(() => {
  const path = el('path', {});
  ropesG.appendChild(path);
  return path;
});

// Ballast: bright water threads that vent from the hull and fall away.
const threads = BALLAST_X.map(() => {
  const path = el('path', {});
  ballastG.appendChild(path);
  return path;
});

const state = { p: 0 };
function render(p) {
  // Camera pull-back: scale the whole world about a point above the horizon, then
  // let the field drop away below frame once she is free of the mast.
  const s = key(p, SCALE_KEYS);
  const pan = key(p, PAN_KEYS);
  world.setAttribute('transform', `translate(0 ${pan.toFixed(1)}) translate(640 320) scale(${s.toFixed(4)}) translate(-640 -320)`);

  // Ship: the bow rides the cup until release, then she flies free in screen
  // space while the world pans away beneath her.
  const pitch = key(p, PITCH_KEYS);
  const th = -pitch;
  let sxp, syp;
  if (p <= RELEASE_AT) {
    sxp = 640 + (CUP[0] - 640) * s;
    syp = 320 + (CUP[1] - 320) * s;
  } else {
    sxp = key(p, FREE_X_KEYS);
    syp = key(p, FREE_Y_KEYS);
  }
  const tx = 640 + (sxp - 640) / s;
  const ty = 320 + (syp - 320 - pan) / s;
  ship.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${th.toFixed(2)})`);
  shadow.setAttribute('opacity', key(p, [[0, 0.16], [0.5, 0.09], [0.8, 0]]).toFixed(3));

  const rad = (th * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Handling ropes: taut to the crew, slackening, then dangling and falling away.
  ropes.forEach((path, i) => {
    const lx = ROPE_X[i];
    const ly = HULL_HALF(lx) * 0.88;
    const ax = tx + lx * cos - ly * sin;
    const ay = ty + lx * sin + ly * cos;
    let d;
    if (p < DROP_AT) {
      const hand = CREW[i % CREW.length];
      const bx = hand[0] + (i % 2 ? 10 : -10);
      const by = hand[1] - 10;
      const sag = 26 + 80 * key(p, SLACK_KEYS);
      d = `M ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${((ax + bx) / 2 - 8).toFixed(1)} ${((ay + by) / 2 + sag).toFixed(1)} ${bx} ${by}`;
    } else {
      const q = clamp01((p - DROP_AT) / 0.5);
      const drop = Math.min(60 + 130 * q, 592 - ay);
      const sway = Math.sin(i * 2.1 + p * 7) * (16 - 8 * q);
      d = `M ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${(ax - 22).toFixed(1)} ${(ay + drop * 0.55).toFixed(1)} ${(ax + sway).toFixed(1)} ${(ay + drop).toFixed(1)}`;
    }
    path.setAttribute('d', d);
  });
  ropesG.setAttribute('opacity', key(p, ROPE_FADE_KEYS).toFixed(3));

  // Ballast threads: bright lines venting from the hull, falling and fading.
  threads.forEach((path, i) => {
    const q = clamp01((p - BALLAST_T0 - i * BALLAST_GAP) / BALLAST_LIFE);
    if (q <= 0 || q >= 1) {
      path.setAttribute('opacity', '0');
      return;
    }
    const lx = BALLAST_X[i];
    const ly = HULL_HALF(lx) * 0.88;
    const ax = tx + lx * cos - ly * sin;
    const ay = ty + lx * sin + ly * cos;
    const fall = 24 + 210 * q;
    const len = 62 - 34 * q;
    const sway = Math.sin(i * 2.4 + p * 9) * 6;
    const x0 = ax + sway;
    const y0 = ay + 4 + fall;
    path.setAttribute('d', `M ${ax.toFixed(1)} ${(ay + 4).toFixed(1)} Q ${(ax + sway * 2).toFixed(1)} ${((ay + 4 + y0) / 2).toFixed(1)} ${x0.toFixed(1)} ${y0.toFixed(1)} L ${(x0 + sway * 0.6).toFixed(1)} ${(y0 + len).toFixed(1)}`);
    path.setAttribute('opacity', (0.9 * (1 - q * 0.75)).toFixed(3));
  });

  // Crew lean while the lines pull, upright once the ropes are dropped.
  const lean = key(p, LEAN_KEYS);
  for (const fig of crewEls) {
    fig.g.setAttribute('transform', `translate(${fig.x} ${fig.y}) rotate(${lean.toFixed(1)})`);
  }

  // Cloud drift and the deck that builds for the far shot.
  cloudsFar.setAttribute('transform', `translate(${(-40 * p).toFixed(1)} 0)`);
  cloudsNear.setAttribute('transform', `translate(${(-110 * p).toFixed(1)} 0)`);
  cloudsNear.setAttribute('opacity', key(p, NEAR_KEYS).toFixed(3));
  cloudsHigh.setAttribute('transform', `translate(${(-60 * p).toFixed(1)} 0)`);
  cloudsHigh.setAttribute('opacity', key(p, HIGH_KEYS).toFixed(3));
}

function apply() {
  render(state.p);
  altEl.textContent = `${String(Math.round(ALT_MAX * key(state.p, ALT_KEYS))).padStart(4, '0')} FT`;
  gsap.set(fill, { scaleX: state.p });
}

// No dynamic layout needed: the SVG scales with the viewport. Build the timeline and go.
{
  const caps = [0, 1, 2].map((i) => document.querySelector(`#cap-${i}`));
  gsap.set(caps[0], { autoAlpha: 1 });
  gsap.set([caps[1], caps[2]], { autoAlpha: 0, yPercent: 12 });
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  });
  tl.to(state, { p: 1, duration: 1, onUpdate: apply }, 0);
  tl.to(caps[0], { autoAlpha: 0, yPercent: -10, duration: 0.08 }, 0.3);
  tl.fromTo(caps[1], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.4);
  tl.to(caps[1], { autoAlpha: 0, yPercent: -10, duration: 0.08 }, 0.66);
  tl.fromTo(caps[2], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.78);
  apply();
}
