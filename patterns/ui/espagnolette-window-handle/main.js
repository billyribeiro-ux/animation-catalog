/**
 * Espagnolette window handle. Clicking the chrome lever runs one quarter turn on a GSAP
 * timeline: the lever swings up and home, the rail in the locking stile drives the top and
 * bottom bolts into the frame keeps, the sash pulls the last ten pixels tight, and dusk
 * outside deepens to a rainy night behind the bevelled glass. The canvas reads only the
 * timeline's proxy values, so the drawing and the lever can never disagree.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN_DELAY = 0.15; // seconds after the click before the lever starts
const TURN_DUR = 1.25; // seconds for the quarter turn
const RAIL_AT = 0.35; // the rail starts driving the bolts
const RAIL_DUR = 0.8;
const SHUT_AT = 0.35; // the sash pulls shut
const SHUT_DUR = 0.65;
const NIGHT_AT = 0.3; // dusk starts deepening
const NIGHT_DUR = 1.0;
const RAIN_AT = 1.0; // rain ramps to streaming
const RAIN_DUR = 0.8;
const BOLT_TRAVEL = 24; // design px the bolts shoot (read as mm on the chip)
const SASH_PULL = 10; // design px the sash travels to seat
// ----------------------------------------------------------------------------------------------

const clamp01 = (x) => Math.max(0, Math.min(1, x));

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const boltsEl = document.querySelector('[data-bolts]');
const button = document.querySelector('[data-lever]');
const rotEl = document.querySelector('[data-rot]');

const proxy = { rail: 0, shut: 0, night: 0, rain: 0 };
let started = false;

gsap.set(rotEl, { rotation: 90, transformOrigin: '50% 50%' });
const tl = gsap.timeline({ paused: true });
tl.to(rotEl, { rotation: 0, duration: TURN_DUR, ease: 'power2.inOut' }, TURN_DELAY);
tl.to(proxy, { rail: 1, duration: RAIL_DUR, ease: 'power2.inOut' }, RAIL_AT);
tl.to(proxy, { shut: 1, duration: SHUT_DUR, ease: 'power3.out' }, SHUT_AT);
tl.to(proxy, { night: 1, duration: NIGHT_DUR, ease: 'power1.inOut' }, NIGHT_AT);
tl.to(proxy, { rain: 1, duration: RAIN_DUR, ease: 'power1.in' }, RAIN_AT);

button.addEventListener('click', () => {
  if (started) return;
  started = true;
  tl.play();
});

function mix(c1, c2, p) {
  const q = clamp01(p);
  return [
    Math.round(lerp(c1[0], c2[0], q)),
    Math.round(lerp(c1[1], c2[1], q)),
    Math.round(lerp(c1[2], c2[2], q)),
  ];
}
const lerp = (a, b, p) => a + (b - a) * p;
const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

// Dusk and night sky stops.
const DUSK = { top: [46, 58, 92], mid: [109, 100, 132], low: [201, 138, 95] };
const NIGHT = { top: [10, 18, 34], mid: [24, 39, 65], low: [46, 60, 94] };

let width = 2;
let height = 2;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let baseX = 0;
let baseY = 0;
let lastStatus = '';
let lastBolts = '';

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  scale = Math.min(width / 1280, height / 720);
  ox = (width - 1280 * scale) / 2;
  oy = (height - 720 * scale) / 2;
  baseX = ox + 1109 * scale;
  baseY = oy + 374 * scale;
  button.style.left = `${baseX}px`;
  button.style.top = `${baseY}px`;
}

const STARS = [
  [700, 130], [770, 200], [860, 120], [950, 170], [1040, 110], [1090, 210], [820, 250], [1010, 240],
];
const WINDOWS = [
  [720, 600], [760, 610], [810, 595], [860, 605], [905, 590], [950, 600],
  [1013, 500], [1013, 525], [1060, 600], [1100, 590], [700, 615], [980, 610],
];

function render(time) {
  const t = Math.max(0, time);
  const { rail, shut, night, rain } = proxy;
  const dx = SASH_PULL * shut;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0f171e';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Interior wall and floor.
  ctx.fillStyle = '#0f171e';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0a1016';
  ctx.fillRect(0, 656, 1280, 64);
  ctx.strokeStyle = '#1a242c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(582, 560);
  ctx.moveTo(0, 640);
  ctx.lineTo(620, 640);
  ctx.stroke();

  // Window frame.
  ctx.fillStyle = '#2b3a44';
  ctx.fillRect(620, 48, 540, 652);
  ctx.strokeStyle = '#1d2a33';
  ctx.lineWidth = 2;
  ctx.strokeRect(620, 48, 540, 652);

  // Outside, clipped to the opening: sky, moon, hillside town, ground.
  ctx.save();
  ctx.beginPath();
  ctx.rect(650, 78, 480, 592);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 78, 0, 620);
  sky.addColorStop(0, rgb(mix(DUSK.top, NIGHT.top, night)));
  sky.addColorStop(0.55, rgb(mix(DUSK.mid, NIGHT.mid, night)));
  sky.addColorStop(1, rgb(mix(DUSK.low, NIGHT.low, night)));
  ctx.fillStyle = sky;
  ctx.fillRect(650, 78, 480, 592);
  // Stars.
  for (let i = 0; i < STARS.length; i++) {
    const [sx, sy] = STARS[i];
    ctx.fillStyle = `rgba(232, 238, 248, ${(night * (0.35 + 0.35 * Math.sin(t * 2 + i * 1.7))).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon.
  const moonA = 0.25 + 0.75 * night;
  ctx.fillStyle = `rgba(233, 230, 218, ${(moonA * 0.14).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(795, 150, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(233, 230, 218, ${moonA.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(795, 150, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 165, 180, 0.35)';
  ctx.beginPath();
  ctx.arc(788, 144, 4, 0, Math.PI * 2);
  ctx.arc(801, 156, 3, 0, Math.PI * 2);
  ctx.fill();
  // Hillside town.
  ctx.fillStyle = '#0e1622';
  ctx.beginPath();
  ctx.ellipse(880, 600, 300, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(650, 590, 480, 80);
  ctx.fillRect(1000, 470, 26, 130);
  ctx.beginPath();
  ctx.moveTo(994, 476);
  ctx.lineTo(1013, 452);
  ctx.lineTo(1032, 476);
  ctx.closePath();
  ctx.fill();
  const winA = 0.3 + 0.65 * night;
  ctx.fillStyle = `rgba(255, 206, 138, ${winA.toFixed(3)})`;
  for (const [wx, wy] of WINDOWS) {
    ctx.beginPath();
    ctx.arc(wx, wy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rain outside the glass.
  const drops = Math.round(30 + 55 * rain);
  ctx.strokeStyle = 'rgba(205, 222, 238, 0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < drops; i++) {
    const rx = 652 + ((i * 83.7) % 476);
    const speed = 520 + (i % 5) * 70;
    const ry = ((t * speed + i * 137) % 800) - 60;
    const len = 14 + (i % 4) * 5;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + len * 0.16, ry + len);
    ctx.stroke();
  }
  ctx.restore();

  // Light leaking through the ajar gap at the locking stile.
  const gapW = Math.max(0, 10 * (1 - shut));
  if (gapW > 0.3) {
    ctx.fillStyle = rgb(mix([216, 160, 106], [58, 76, 116], night));
    ctx.globalAlpha = 0.85;
    ctx.fillRect(1120 + dx, 88, gapW, 568);
    ctx.globalAlpha = 1;
  }

  // Sash: stiles, rails and mullions (glass is the outside showing through).
  ctx.fillStyle = '#31414d';
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 1.5;
  const sash = (x, y, w, h) => {
    ctx.fillRect(x + dx, y, w, h);
    ctx.strokeRect(x + dx, y, w, h);
  };
  sash(656, 84, 22, 580);
  sash(1098, 84, 22, 580);
  sash(656, 84, 464, 20);
  sash(656, 644, 464, 20);
  sash(884, 104, 10, 540);
  sash(678, 368, 420, 10);

  // Bevelled panes: lit top-left bevels, shaded bottom-right, one diagonal sheen.
  const panes = [
    [682, 108, 198, 256],
    [898, 108, 196, 256],
    [682, 382, 198, 258],
    [898, 382, 196, 258],
  ];
  for (const [px, py, pw, ph] of panes) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + dx, py + ph);
    ctx.lineTo(px + dx, py);
    ctx.lineTo(px + pw + dx, py);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(px + pw + dx, py);
    ctx.lineTo(px + pw + dx, py + ph);
    ctx.lineTo(px + dx, py + ph);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(150, 185, 205, 0.1)';
  for (const [px, py, pw, ph] of panes) ctx.fillRect(px + dx, py, pw, ph);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.moveTo(700 + dx, 640);
  ctx.lineTo(880 + dx, 104);
  ctx.lineTo(920 + dx, 104);
  ctx.lineTo(740 + dx, 640);
  ctx.closePath();
  ctx.fill();
  // Trickles crawling straight down the outside of the glass once the rain is heavy.
  if (rain > 0.4) {
    ctx.strokeStyle = `rgba(220, 235, 250, ${(0.45 * rain).toFixed(3)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const tx = 706 + i * 88;
      const ty = ((t * 30 + i * 160) % 560);
      ctx.beginPath();
      ctx.moveTo(tx, 84 + ty);
      for (let s = 1; s <= 4; s++) {
        ctx.lineTo(tx + Math.sin(ty * 0.08 + i + s) * 2.5, 84 + ty + s * 18);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(226, 240, 252, 0.75)';
      ctx.beginPath();
      ctx.arc(tx + Math.sin(ty * 0.08 + i + 4) * 2.5, 84 + ty + 72, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Keeps in the frame, bolts shot from the stile, and the rail hint.
  ctx.fillStyle = '#0e1620';
  ctx.strokeStyle = '#243240';
  ctx.lineWidth = 1;
  for (const ky of [116, 604]) {
    ctx.fillRect(1134, ky, 24, 24);
    ctx.strokeRect(1134, ky, 24, 24);
  }
  ctx.fillStyle = 'rgba(201, 206, 212, 0.35)';
  ctx.fillRect(1102 + dx, 110 + 10 * (rail - 0.5), 6, 544);
  for (const by of [128, 616]) {
    const bx = 1122 + dx;
    const bw = 4 + BOLT_TRAVEL * rail;
    ctx.fillStyle = '#cdd3d9';
    ctx.strokeStyle = '#7d838c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by - 6, bw, 12, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(bx + 2, by - 4, Math.max(1, bw - 6), 2);
    ctx.fillStyle = '#eef1f4';
    ctx.beginPath();
    ctx.arc(bx + bw - 4, by, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Curtain on the left of the window.
  ctx.fillStyle = '#1c2833';
  ctx.fillRect(582, 60, 52, 640);
  ctx.strokeStyle = '#15202a';
  ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(582 + i * 13, 60);
    ctx.quadraticCurveTo(582 + i * 13 + 5, 380, 582 + i * 13, 700);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2f24';
  ctx.fillRect(572, 58, 72, 8);

  // Vignette.
  const vig = ctx.createRadialGradient(640, 360, 340, 640, 360, 800);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();

  // The chrome lever rides with the sash.
  button.style.transform = `translateX(${(dx * scale).toFixed(2)}px)`;

  // Readouts follow the drawing.
  const status = rail < 0.02 ? 'HANDLE DOWN · BOLTS RETRACTED' : rail < 0.98 ? 'TURNING · BOLTS DRIVING' : 'LOCKED · BOLTS IN KEEPS';
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  const bolts = `BOLTS ${Math.round(rail * BOLT_TRAVEL)} MM`;
  if (bolts !== lastBolts) {
    boltsEl.textContent = bolts;
    lastBolts = bolts;
  }
}

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
});
gsap.ticker.add(render);
