/**
 * Time-of-day theme scrub. The thumb position is an hour of the day; on every pointer move
 * the palette (sky gradient, haze, hills, ink, accent, glass panel, sun disc, star alpha) is
 * interpolated between keyframed times of day and written to CSS custom properties, so the
 * whole page morphs continuously while the slider drags.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DAY_START = 4; // hour at the left end of the slider
const DAY_SPAN = 16; // hours the slider covers
const START_S = 0.66; // initial thumb position (mid-afternoon)
// ---------------------------------------------------------------------------------------------

const c = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const rgba = (list, a) => (a == null ? `rgb(${list[0]}, ${list[1]}, ${list[2]})` : `rgba(${list[0]}, ${list[1]}, ${list[2]}, ${a})`);
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const mixNum = (a, b, f) => a + (b - a) * f;

// Palette keyframes through the day; fields with a fourth element carry their own alpha.
const KEYS = [
  { t: 4, skyTop: c('#0b1026'), skyBot: c('#232c4e'), haze: [...c('#5a6ebe'), 0.2], ink: c('#eef1fb'), soft: [...c('#eef1fb'), 0.72], panel: [...c('#10142c'), 0.44], panelEdge: [...c('#ffffff'), 0.16], panelInk: c('#eef1fb'), accent: c('#9db8ff'), onAccent: c('#10142e'), disc: c('#e8edff'), discGlow: [...c('#becdff'), 0.5], hillFar: c('#141a38'), hillNear: c('#0c1128'), stars: 1 },
  { t: 6, skyTop: c('#333a66'), skyBot: c('#ff9d76'), haze: [...c('#ff966e'), 0.38], ink: c('#fff3ea'), soft: [...c('#fff3ea'), 0.75], panel: [...c('#342640'), 0.42], panelEdge: [...c('#ffffff'), 0.22], panelInk: c('#fff3ea'), accent: c('#ff8a5c'), onAccent: c('#2a1220'), disc: c('#ffd9a8'), discGlow: [...c('#ffaa6e'), 0.55], hillFar: c('#3a2c4e'), hillNear: c('#241a36'), stars: 0.35 },
  { t: 8.5, skyTop: c('#6ea9f7'), skyBot: c('#ffd9a3'), haze: [...c('#ffcd96'), 0.3], ink: c('#182338'), soft: [...c('#182338'), 0.66], panel: [...c('#ffffff'), 0.4], panelEdge: [...c('#141e3c'), 0.14], panelInk: c('#182338'), accent: c('#f97b2f'), onAccent: c('#ffffff'), disc: c('#ffe3ae'), discGlow: [...c('#ffc878'), 0.55], hillFar: c('#5d7ba6'), hillNear: c('#33507c'), stars: 0 },
  { t: 12, skyTop: c('#3e8ef2'), skyBot: c('#cfe9ff'), haze: [...c('#ffffff'), 0.26], ink: c('#0d1f3c'), soft: [...c('#0d1f3c'), 0.62], panel: [...c('#ffffff'), 0.44], panelEdge: [...c('#0d1f3c'), 0.12], panelInk: c('#0d1f3c'), accent: c('#f97316'), onAccent: c('#ffffff'), disc: c('#fff6d8'), discGlow: [...c('#fff0be'), 0.6], hillFar: c('#6f95c9'), hillNear: c('#3c5f94'), stars: 0 },
  { t: 16, skyTop: c('#5b9df0'), skyBot: c('#ffe3ae'), haze: [...c('#ffd296'), 0.3], ink: c('#15223c'), soft: [...c('#15223c'), 0.64], panel: [...c('#ffffff'), 0.42], panelEdge: [...c('#141e3c'), 0.13], panelInk: c('#15223c'), accent: c('#f26a38'), onAccent: c('#ffffff'), disc: c('#ffe0a0'), discGlow: [...c('#ffbe6e'), 0.55], hillFar: c('#6288b8'), hillNear: c('#355586'), stars: 0 },
  { t: 18.7, skyTop: c('#4a3f7a'), skyBot: c('#ff8757'), haze: [...c('#ff8c5a'), 0.4], ink: c('#fff1e4'), soft: [...c('#fff1e4'), 0.74], panel: [...c('#3a263a'), 0.44], panelEdge: [...c('#ffffff'), 0.2], panelInk: c('#fff1e4'), accent: c('#ff6a3d'), onAccent: c('#ffffff'), disc: c('#ffc07a'), discGlow: [...c('#ff965a'), 0.6], hillFar: c('#47305c'), hillNear: c('#2b1c40'), stars: 0.25 },
  { t: 20, skyTop: c('#0b1026'), skyBot: c('#1a2340'), haze: [...c('#5a6ebe'), 0.16], ink: c('#eef1fb'), soft: [...c('#eef1fb'), 0.72], panel: [...c('#10142c'), 0.44], panelEdge: [...c('#ffffff'), 0.16], panelInk: c('#eef1fb'), accent: c('#9db8ff'), onAccent: c('#10142e'), disc: c('#e8edff'), discGlow: [...c('#becdff'), 0.5], hillFar: c('#141a38'), hillNear: c('#0c1128'), stars: 1 },
];
const FIELD_NAMES = Object.keys(KEYS[0]).filter((k) => k !== 't');

const starsBox = document.querySelector('[data-stars]');
for (let i = 0; i < 70; i++) {
  const star = document.createElement('i');
  star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
  star.style.top = `${(Math.random() * 100).toFixed(2)}%`;
  star.style.animationDuration = `${(1.8 + Math.random() * 2.4).toFixed(2)}s`;
  star.style.animationDelay = `${(-Math.random() * 3).toFixed(2)}s`;
  star.style.transform = `scale(${(0.6 + Math.random() * 0.9).toFixed(2)})`;
  starsBox.appendChild(star);
}

const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const slider = document.querySelector('[data-slider]');
const disc = document.querySelector('[data-disc]');
const clock = document.querySelector('[data-clock]');
const period = document.querySelector('[data-period]');
const rootStyle = document.documentElement.style;

// the slider strip shows the whole day's horizon colour at a glance
track.style.background = `linear-gradient(90deg, ${KEYS.map((k) => `${rgba(k.skyBot)} ${(((k.t - DAY_START) / DAY_SPAN) * 100).toFixed(1)}%`).join(', ')})`;

function paletteAt(time) {
  let i = 0;
  while (i < KEYS.length - 2 && time > KEYS[i + 1].t) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const f = Math.max(0, Math.min(1, (time - a.t) / (b.t - a.t)));
  const out = {};
  for (const name of FIELD_NAMES) {
    const va = a[name];
    const vb = b[name];
    out[name] = typeof va === 'number' ? mixNum(va, vb, f) : mix(va, vb, f);
  }
  return out;
}

const PERIODS = [
  [5.5, 'Deep night'],
  [7, 'Dawn'],
  [11, 'Morning'],
  [14, 'Midday'],
  [17, 'Afternoon'],
  [19, 'Golden hour'],
  [20.4, 'Dusk'],
];
function periodName(hour) {
  for (const [until, name] of PERIODS) if (hour < until) return name;
  return 'Night';
}

let currentS = START_S;

function apply(s) {
  currentS = s;
  const time = DAY_START + DAY_SPAN * s;
  const p = paletteAt(time);
  rootStyle.setProperty('--sky-top', rgba(p.skyTop));
  rootStyle.setProperty('--sky-bottom', rgba(p.skyBot));
  rootStyle.setProperty('--haze', rgba(p.haze, p.haze[3]));
  rootStyle.setProperty('--ink', rgba(p.ink));
  rootStyle.setProperty('--soft', rgba(p.soft, p.soft[3]));
  rootStyle.setProperty('--panel', rgba(p.panel, p.panel[3]));
  rootStyle.setProperty('--panel-edge', rgba(p.panelEdge, p.panelEdge[3]));
  rootStyle.setProperty('--panel-ink', rgba(p.panelInk));
  rootStyle.setProperty('--accent', rgba(p.accent));
  rootStyle.setProperty('--on-accent', rgba(p.onAccent));
  rootStyle.setProperty('--disc', rgba(p.disc));
  rootStyle.setProperty('--disc-glow', rgba(p.discGlow, p.discGlow[3]));
  rootStyle.setProperty('--hill-far', rgba(p.hillFar));
  rootStyle.setProperty('--hill-near', rgba(p.hillNear));
  rootStyle.setProperty('--stars', p.stars.toFixed(3));
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = (0.06 + 0.88 * s) * w;
  const y = h * 0.74 - Math.sin(s * Math.PI) * h * 0.52;
  disc.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  thumb.style.left = `${(s * 100).toFixed(2)}%`;
  const hh = Math.floor(time);
  let mm = Math.round(((time - hh) * 60) / 5) * 5;
  let shown = hh;
  if (mm === 60) {
    mm = 0;
    shown = hh + 1;
  }
  clock.textContent = `${String(shown).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  period.textContent = periodName(time);
}

let dragging = false;
function sFrom(clientX) {
  const r = track.getBoundingClientRect();
  return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
}
slider.addEventListener('pointerdown', (event) => {
  dragging = true;
  slider.setPointerCapture(event.pointerId);
  apply(sFrom(event.clientX));
  event.preventDefault();
});
slider.addEventListener('pointermove', (event) => {
  if (dragging) apply(sFrom(event.clientX));
});
const endDrag = () => {
  dragging = false;
};
slider.addEventListener('pointerup', endDrag);
slider.addEventListener('pointercancel', endDrag);

window.addEventListener('resize', () => apply(currentS));
apply(START_S);
