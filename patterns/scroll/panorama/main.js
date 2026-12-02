/**
 * Panorama. One wide illustrated landscape (a harbour, a viaduct, a wind farm and a
 * lighthouse along twelve kilometres of coast) pans across a pinned viewport as the page
 * scrolls. Sky, far ranges, middle ground and foreground each travel at their own depth,
 * while the sun crosses, sets and the night comes up on the same scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the landscape lags behind the scroll
const TRAVEL = 2560; // px the middle ground travels: two screens of the 1280x720 stage
const DEPTH = { sky: 0.35, stars: 0.35, far: 0.6, mid: 1, captions: 1, near: 1.5 }; // share of TRAVEL per layer
const HORIZON = 440; // y of the horizon line in the 720px-tall stage
const DISTANCE = 12; // kilometres end to end
const DAY = { start: 5 * 60 + 40, end: 22 * 60 + 10 }; // clock readout at the start and end, minutes from midnight
const DESIGN = { width: 1280, height: 720 }; // the stage is composed at this size and scaled to cover the viewport
const PALETTE = {
  farRange: '#8d97c0', farHills: '#5f6b98', mid: '#222b47', near: '#0f1429', lamp: '#ffe9a8',
};
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const world = document.querySelector('[data-world]');
const layer = (name) => world.querySelector(`[data-layer="${name}"]`);
const widths = Object.fromEntries(Object.entries(DEPTH).map(([name, depth]) => [name, DESIGN.width + TRAVEL * depth]));

// Deterministic value noise: enough to draw convincing ridgelines and shores.
const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) + (hash(i + 1) - hash(i)) * u;
};
const fbm = (x, octaves = 4) => {
  let v = 0;
  let a = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    v += a * noise(x);
    total += a;
    x = x * 2 + 11.7;
    a *= 0.5;
  }
  return v / total;
};
const bump = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));
const f = (n) => n.toFixed(1);
// A filled shape from a height function: the line across, then closed down to the bottom.
const ridge = (width, step, height) => {
  let d = `M0 720L0 ${f(height(0))}`;
  for (let x = step; x < width; x += step) d += `L${x} ${f(height(x))}`;
  return `${d}L${width} ${f(height(width))}L${width} 720Z`;
};
const paint = (name, body, defs = '') => {
  const svg = layer(name).querySelector('svg');
  svg.setAttribute('viewBox', `0 0 ${widths[name]} 720`);
  svg.setAttribute('width', widths[name]);
  svg.setAttribute('height', 720);
  svg.innerHTML = `${defs ? `<defs>${defs}</defs>` : ''}${body}`;
};

// Sky and stars: both sit at the far depth, so they move together.
layer('sky').style.width = `${widths.sky}px`;
layer('captions').style.width = `${widths.captions}px`;
let stars = '';
for (let i = 0; i < 160; i++) {
  const x = 1150 + hash(i + 900) * (widths.stars - 1170);
  const y = 12 + hash(i + 1200) ** 1.7 * 390;
  const r = 0.5 + hash(i + 1500) * 1.1;
  stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff6dd" opacity="${(0.35 + hash(i + 1800) * 0.65).toFixed(2)}"/>`;
}
paint('stars', stars);

// Far ranges: two ridgelines, the farther one taller and paler.
const farRange = (x) => HORIZON - 20 - 175 * (1 - Math.abs(2 * fbm(x / 230 + 3.1) - 1));
const farHills = (x) => HORIZON - 12 - 112 * fbm(x / 120 + 40) - 14 * (noise(x / 9) - 0.5);
paint(
  'far',
  `<path d="${ridge(widths.far, 6, farRange)}" fill="${PALETTE.farRange}"/>` +
    `<path d="${ridge(widths.far, 5, farHills)}" fill="${PALETTE.farHills}"/>`,
);

// Sea glitter: a few pale dashes that sit still while the land slides past.
let glitter = '';
for (let i = 0; i < 54; i++) {
  const x = hash(i + 2000) * 1260;
  const y = 6 + hash(i + 2100) ** 1.5 * 90;
  const w = 10 + hash(i + 2200) * 46;
  glitter += `<path d="M${f(x)} ${f(y)}h${f(w)}" stroke="#fff4dc" stroke-opacity="${(0.06 + hash(i + 2300) * 0.22).toFixed(2)}" stroke-width="${f(0.6 + hash(i + 2400) * 1.2)}"/>`;
}
document.querySelector('[data-glitter]').innerHTML = glitter;

// Middle ground: a shore with a harbour town, a headland, a viaduct over an inlet, a wind
// farm on a hill and the lighthouse rock. Each landmark is a bump or a dip in the ridge.
const midY = (x) =>
  578 -
  92 * fbm(x / 210 + 9) -
  150 * bump(x, 1290, 150) -
  150 * bump(x, 1650, 75) -
  150 * bump(x, 2170, 75) -
  118 * bump(x, 2830, 130) +
  92 * bump(x, 1910, 190) -
  58 * bump(x, 3186, 26);

let town = '';
for (let i = 0; i < 19; i++) {
  const x = 296 + i * 18 + hash(i + 50) * 6;
  const w = 12 + hash(i + 80) * 9;
  const h = 14 + hash(i + 110) * 26;
  const y = midY(x) + 3;
  town += `<path d="M${f(x)} ${f(y)}V${f(y - h)}L${f(x + w / 2)} ${f(y - h - 7)}L${f(x + w)} ${f(y - h)}V${f(y)}Z"/>`;
}
const churchX = 470;
const churchY = midY(churchX) + 3;
town += `<path d="M${f(churchX)} ${f(churchY)}V${f(churchY - 52)}h11V${f(churchY)}ZM${f(churchX - 2)} ${f(churchY - 52)}L${f(churchX + 5.5)} ${f(churchY - 70)}L${f(churchX + 13)} ${f(churchY - 52)}Z"/>`;
const craneX = 604;
const craneY = midY(craneX) + 3;
town += `<path d="M${f(craneX)} ${f(craneY)}h5V${f(craneY - 56)}h-5ZM${f(craneX - 38)} ${f(craneY - 54)}h92v4h-92ZM${f(craneX + 46)} ${f(craneY - 50)}v20h2v-20Z"/>`;
for (const mast of [636, 650, 664]) town += `<path d="M${mast} ${f(midY(mast) - 4)}v-46h1.5v46Z"/>`;

const ruinX = 1290;
const ruinY = midY(ruinX) + 3;
const ruin = `<path d="M${f(ruinX - 22)} ${f(ruinY)}V${f(ruinY - 20)}h6v-6h5v6h6v-6h5v6h6V${f(ruinY)}ZM${f(ruinX + 10)} ${f(ruinY)}V${f(ruinY - 34)}h12V${f(ruinY)}Z"/>`;

const deck = 470;
let viaduct = `<rect x="1700" y="${deck - 14}" width="420" height="14"/>`;
for (let x = 1700; x <= 2120; x += 52) viaduct += `<rect x="${x - 7}" y="${deck}" width="14" height="190"/>`;
for (let x = 1700; x < 2120; x += 52) {
  viaduct += `<path d="M${x + 7} ${deck + 44}A19 19 0 0 1 ${x + 45} ${deck + 44}" fill="none" stroke-width="6"/>`;
}

let farm = '';
for (const tx of [2792, 2836, 2880]) {
  const hubY = midY(tx) - 72;
  farm += `<rect x="${tx - 2}" y="${f(hubY)}" width="4" height="74"/>`;
  for (const a of [0.2, 2.29, 4.39]) {
    farm += `<path d="M${tx} ${f(hubY)}L${f(tx + Math.cos(a) * 34)} ${f(hubY + Math.sin(a) * 34)}" fill="none" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  farm += `<circle cx="${tx}" cy="${f(hubY)}" r="3.5"/>`;
}

const boat = (x, s) => {
  const y = midY(x) - 5;
  return `<path d="M${f(x - 14 * s)} ${f(y)}h${f(28 * s)}l${f(-5 * s)} ${f(6 * s)}h${f(-18 * s)}ZM${f(x)} ${f(y - 2)}v${f(-34 * s)}l${f(15 * s)} ${f(32 * s)}ZM${f(x - 2)} ${f(y - 3)}v${f(-26 * s)}l${f(-11 * s)} ${f(24 * s)}Z"/>`;
};

const lx = 3186;
const ly = midY(lx) + 4;
const lighthouse =
  `<path d="M${lx - 40} ${f(ly + 26)}Q${lx - 22} ${f(ly - 6)} ${lx - 10} ${f(ly - 2)}L${lx + 10} ${f(ly - 2)}Q${lx + 24} ${f(ly - 4)} ${lx + 44} ${f(ly + 30)}Z"/>` +
  `<path d="M${lx - 9} ${f(ly - 2)}L${lx - 6} ${f(ly - 58)}H${lx + 6}L${lx + 9} ${f(ly - 2)}Z"/>` +
  `<rect x="${lx - 8}" y="${f(ly - 70)}" width="16" height="12"/>` +
  `<path d="M${lx - 10} ${f(ly - 70)}L${lx} ${f(ly - 82)}L${lx + 10} ${f(ly - 70)}Z"/>`;

paint(
  'mid',
  `<g fill="${PALETTE.mid}" stroke="${PALETTE.mid}">` +
    `<path d="${ridge(widths.mid, 4, midY)}"/>${town}${ruin}${viaduct}${farm}${boat(820, 1)}${boat(1540, 0.8)}${boat(2620, 1.1)}` +
    `${lighthouse}</g>` +
    `<circle cx="${lx}" cy="${f(ly - 64)}" r="26" fill="url(#lamp)"/>` +
    `<circle cx="${lx}" cy="${f(ly - 64)}" r="4" fill="${PALETTE.lamp}"/>`,
  `<radialGradient id="lamp"><stop offset="0" stop-color="${PALETTE.lamp}" stop-opacity=".85"/><stop offset="1" stop-color="${PALETTE.lamp}" stop-opacity="0"/></radialGradient>`,
);

// Foreground: a low, near-black shore with pine tops and a line of poles.
const nearY = (x) => 696 - 30 * fbm(x / 150 + 77) - 16 * bump(x, 420, 120) - 16 * bump(x, 3100, 160);
let pines = '';
for (let x = 30, i = 0; x < widths.near - 20; i++, x += 30 + hash(i + 300) * 46) {
  const h = 28 + hash(i + 330) * 34;
  const y = nearY(x) + 6;
  const w = h * 0.36;
  pines +=
    `<path d="M${f(x)} ${f(y - h)}L${f(x + w)} ${f(y - h * 0.42)}L${f(x + w * 0.5)} ${f(y - h * 0.42)}L${f(x + w * 1.45)} ${f(y)}` +
    `L${f(x - w * 1.45)} ${f(y)}L${f(x - w * 0.5)} ${f(y - h * 0.42)}L${f(x - w)} ${f(y - h * 0.42)}Z"/>`;
}
let poles = '';
for (const x of [180, 980, 1780, 2580, 3380, 4180, 4980]) {
  poles += `<path d="M${x} ${f(nearY(x) + 4)}v-78h3v78ZM${x - 12} ${f(nearY(x) - 70)}h27v2.5h-27Z"/>`;
}
paint('near', `<g fill="${PALETTE.near}"><path d="${ridge(widths.near, 4, nearY)}"/>${pines}${poles}</g>`);

// One timeline spans 0 to 1 and carries every layer, so scroll progress is the same moment
// for the land, the sky and the light.
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate({ progress }) {
      document.querySelector('[data-km]').textContent = `${(progress * DISTANCE).toFixed(1).padStart(4, '0')} km`;
      const minutes = Math.round(DAY.start + progress * (DAY.end - DAY.start));
      document.querySelector('[data-clock]').textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    },
  },
});
for (const [name, depth] of Object.entries(DEPTH)) timeline.to(layer(name), { x: -TRAVEL * depth }, 0);
timeline.to('[data-fill]', { scaleX: 1 }, 0).to('[data-marker]', { x: 340 }, 0);

// The sun rises out of the harbour, hangs at noon, sets behind the far range; the moon and
// the stars take the night shift.
timeline
  .fromTo('[data-sun]', { x: 230, y: 335 }, { x: 640, y: 150, duration: 0.42, ease: 'sine.out' }, 0)
  .to('[data-sun]', { x: 1060, y: 430, duration: 0.38, ease: 'sine.in' }, 0.42)
  .to('[data-sun]', { x: 1180, y: 640, duration: 0.2, ease: 'power1.in' }, 0.8)
  .fromTo('[data-glare]', { x: 230, opacity: 0.3 }, { x: 640, opacity: 0.1, duration: 0.42, ease: 'sine.out' }, 0)
  .to('[data-glare]', { x: 1060, opacity: 0.32, duration: 0.38, ease: 'sine.in' }, 0.42)
  .to('[data-glare]', { x: 1140, opacity: 0, duration: 0.14 }, 0.8)
  .to('[data-night]', { opacity: 0.88, duration: 0.34 }, 0.64)
  .to(layer('stars'), { opacity: 1, duration: 0.22 }, 0.7)
  .fromTo('[data-moon]', { x: 1150, y: 470, autoAlpha: 0 }, { y: 150, autoAlpha: 1, duration: 0.3, ease: 'sine.out' }, 0.7);

// The stage is designed at 1280x720; scale it uniformly so the composition holds anywhere.
const fit = () => stage.style.setProperty('--s', Math.max(stage.clientWidth / DESIGN.width, stage.clientHeight / DESIGN.height));
new ResizeObserver(fit).observe(stage);
