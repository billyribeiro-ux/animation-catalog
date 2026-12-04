/**
 * Scroll-scrubbed rocket ascent on a 2D canvas. Scroll runs the mission: a countdown on the
 * pad, liftoff through passing cloud layers, MAX-Q, MECO, a booster that separates and
 * tumbles away, a second-stage burn, SECO and orbit. The sky gradient keys off altitude,
 * stars fade in above the stratosphere, and a canvas altitude tape plus DOM clock, ALT/VEL
 * panel and event chips track the flight.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ALT = 210; // km at orbit insertion
const MAX_VEL = 7800; // m/s at orbit insertion
const MISSION_SECONDS = 510; // mission elapsed time at p = 1
const COUNTDOWN = 10; // seconds counted before liftoff
const IGNITION = 0.06; // scroll progress of ignition
const LIFTOFF = 0.08;
const MAXQ = 0.3;
const MECO = 0.44;
const SEP = 0.5;
const IGN2 = 0.54;
const SECO = 0.88;
const ORBIT = 0.94;
const STARS = 130;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const altEl = document.querySelector('[data-alt]');
const velEl = document.querySelector('[data-vel]');
const chips = [...document.querySelectorAll('[data-ev]')];
const EVENTS = [LIFTOFF, MAXQ, MECO, SEP, SECO, ORBIT];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

let seed = 99;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const stars = Array.from({ length: STARS }, () => ({ x: rand(), y: rand(), r: 0.4 + rand() * 1.2, ph: rand() * 6.28 }));

const SKY = [
  [0.0, '#a7c8de', '#d6e6ee'],
  [0.12, '#6aa2cb', '#9cc3dd'],
  [0.3, '#2b5e96', '#4d86b4'],
  [0.55, '#0d2547', '#1a3a63'],
  [0.78, '#040d20', '#0a1830'],
  [1.0, '#01040c', '#030814'],
];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function skyAt(f) {
  let i = 0;
  while (i < SKY.length - 2 && f > SKY[i + 1][0]) i++;
  const [f0, a0, b0] = SKY[i];
  const [f1, a1, b1] = SKY[i + 1];
  const t = Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
  const ca = hex(a0).map((v, k) => Math.round(v + (hex(a1)[k] - v) * t));
  const cb = hex(b0).map((v, k) => Math.round(v + (hex(b1)[k] - v) * t));
  return [`rgb(${ca.join(',')})`, `rgb(${cb.join(',')})`];
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const pad = (n) => String(n).padStart(2, '0');
function clockText(p) {
  const seconds = p < LIFTOFF ? -((LIFTOFF - p) / LIFTOFF) * COUNTDOWN : ((p - LIFTOFF) / (1 - LIFTOFF)) * MISSION_SECONDS;
  const s = Math.floor(Math.abs(seconds));
  return `T${seconds < 0 ? '-' : '+'}${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

const flight = (p) => ({
  alt: p <= LIFTOFF ? 0 : Math.pow((p - LIFTOFF) / (1 - LIFTOFF), 1.9) * MAX_ALT,
  vel: p <= LIFTOFF ? 0 : Math.pow((p - LIFTOFF) / (1 - LIFTOFF), 1.35) * MAX_VEL,
});

function cloud(x, y, s, a) {
  ctx.fillStyle = `rgba(235, 242, 248, ${a})`;
  for (const [dx, dy, r] of [[-26, 4, 18], [0, 0, 24], [26, 5, 17], [8, 8, 20]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, r * s, r * 0.55 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawUpper(cx, cy, L, w, flame) {
  const yN = cy - L * 0.5;
  const yNB = cy - L * 0.34;
  const yIT = cy + L * 0.1;
  ctx.beginPath();
  ctx.moveTo(cx, yN);
  ctx.quadraticCurveTo(cx + w * 0.55, yN + (yNB - yN) * 0.65, cx + w / 2, yNB);
  ctx.lineTo(cx + w / 2, yIT);
  ctx.lineTo(cx - w / 2, yIT);
  ctx.lineTo(cx - w / 2, yNB);
  ctx.quadraticCurveTo(cx - w * 0.55, yN + (yNB - yN) * 0.65, cx, yN);
  ctx.fillStyle = '#e8edf2';
  ctx.fill();
  ctx.fillStyle = 'rgba(12, 18, 30, 0.28)';
  ctx.fillRect(cx + w * 0.14, yNB, w * 0.2, yIT - yNB);
  ctx.fillStyle = '#ff9b45';
  ctx.fillRect(cx - w / 2, yNB + L * 0.02, w, Math.max(2, L * 0.014));
  ctx.fillStyle = '#1c2735';
  ctx.fillRect(cx - w / 2, yIT - Math.max(3, L * 0.02), w, Math.max(3, L * 0.02));

  if (flame > 0) {
    const fl = L * 0.5 * flame * (0.85 + Math.sin(flame * 90 + performance.now() * 0.04) * 0.15);
    const g = ctx.createLinearGradient(0, yIT, 0, yIT + fl);
    g.addColorStop(0, 'rgba(200, 235, 255, 0.9)');
    g.addColorStop(0.4, 'rgba(120, 190, 255, 0.5)');
    g.addColorStop(1, 'rgba(90, 150, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, yIT);
    ctx.lineTo(cx + w * 0.3, yIT);
    ctx.lineTo(cx + w * 0.1, yIT + fl);
    ctx.lineTo(cx - w * 0.1, yIT + fl);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBooster(cx, yTop, L, w, rot) {
  ctx.save();
  ctx.translate(cx, yTop + L * 0.2);
  ctx.rotate(rot);
  const h = L * 0.4;
  ctx.fillStyle = '#dde4ec';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(12, 18, 30, 0.28)';
  ctx.fillRect(w * 0.14, -h / 2, w * 0.2, h);
  ctx.fillStyle = '#1c2735';
  ctx.fillRect(-w / 2, -h / 2, w, Math.max(3, L * 0.02));
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2 - L * 0.08);
  ctx.lineTo(-w / 2 - L * 0.045, h / 2);
  ctx.lineTo(-w / 2, h / 2);
  ctx.moveTo(w / 2, h / 2 - L * 0.08);
  ctx.lineTo(w / 2 + L * 0.045, h / 2);
  ctx.lineTo(w / 2, h / 2);
  ctx.fillStyle = '#c6ced8';
  ctx.fill();
  ctx.fillStyle = '#39434f';
  ctx.fillRect(-w * 0.34, h / 2 - 3, w * 0.26, 4);
  ctx.fillRect(w * 0.08, h / 2 - 3, w * 0.26, 4);
  ctx.restore();
}

function drawFlame(cx, yTop, L, w, throttle) {
  if (throttle <= 0) return;
  const fl = L * 0.62 * throttle * (0.85 + Math.sin(performance.now() * 0.045) * 0.15);
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + fl);
  g.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 170, 80, 0.7)');
  g.addColorStop(1, 'rgba(255, 110, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.34, yTop);
  ctx.lineTo(cx + w * 0.34, yTop);
  ctx.quadraticCurveTo(cx + w * 0.16, yTop + fl * 0.75, cx, yTop + fl);
  ctx.quadraticCurveTo(cx - w * 0.16, yTop + fl * 0.75, cx - w * 0.34, yTop);
  ctx.fill();
}

function drawTape(alt) {
  const x0 = W - 56;
  const pxPerKm = H / 110;
  ctx.strokeStyle = 'rgba(238, 242, 247, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, 12);
  ctx.lineTo(x0, H - 12);
  ctx.stroke();
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  const first = Math.max(0, Math.ceil((alt - 55) / 5) * 5);
  for (let d = first; d <= alt + 55 && d <= MAX_ALT; d += 5) {
    const y = H * 0.5 + (d - alt) * pxPerKm;
    if (y < 14 || y > H - 14) continue;
    const major = d % 25 === 0;
    ctx.strokeStyle = major ? 'rgba(238, 242, 247, 0.5)' : 'rgba(238, 242, 247, 0.16)';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + (major ? 14 : 7), y);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = 'rgba(190, 200, 215, 0.6)';
      ctx.fillText(`${d}K`, x0 + 18, y + 3);
    }
  }
  ctx.fillStyle = '#ff9b45';
  ctx.fillRect(x0 - 22, H * 0.5 - 1, 22, 2);
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${alt.toFixed(1)}`, x0 - 6, H * 0.5 - 8);
}

const state = { p: 0 };

function draw(p, t) {
  const { alt, vel } = flight(p);
  const f = alt / MAX_ALT;
  const scale = 1 - 0.3 * f;
  const L = H * 0.36 * scale;
  const w = L * 0.16;
  const cx = W * 0.5;
  // On the pad the vehicle sits on the ground; after liftoff it eases to screen centre
  // while the ground and clouds drop away beneath it.
  const rise = Math.min(1, Math.max(0, (p - LIFTOFF) / 0.12));
  const ease = rise * rise * (3 - 2 * rise);
  const cy = (H * 0.82 - L / 2) * (1 - ease) + H * 0.52 * ease;

  const [top, bottom] = skyAt(f);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const starA = Math.min(1, Math.max(0, (f - 0.42) / 0.38));
  if (starA > 0) {
    ctx.fillStyle = '#e8f0f8';
    for (const s of stars) {
      ctx.globalAlpha = starA * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph)));
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Ground and tower slide away after liftoff.
  const groundY = H * 0.82 + Math.max(0, p - LIFTOFF) * H * 6;
  if (groundY < H + 300) {
    ctx.fillStyle = '#141d26';
    ctx.fillRect(0, groundY, W, H - groundY + 300);
    ctx.fillStyle = 'rgba(238, 242, 247, 0.5)';
    for (let i = 0; i < 6; i++) ctx.fillRect(cx - 78, groundY - 150 * scale - i * 26 * scale, 6, 16 * scale);
    ctx.fillRect(cx - 78, groundY - 150 * scale, 4, 150 * scale);
    ctx.fillRect(cx - 74, groundY - 150 * scale, 4, 150 * scale);
  }

  // Cloud layers pass downward during the climb.
  if (p > LIFTOFF && f < 0.85) {
    for (let k = 0; k < 5; k++) {
      const y = H * (0.1 + k * 0.24) + (p - LIFTOFF) * H * (3.4 + k * 0.5);
      if (y < -80 || y > H + 80) continue;
      cloud(W * (0.14 + ((k * 0.23) % 0.75)), y, 0.8 + (k % 3) * 0.5, Math.min(0.65, (1 - f) * 0.8));
    }
  }

  // Pad smoke around ignition.
  if (p > IGNITION - 0.01 && p < 0.2) {
    const fade = 1 - Math.max(0, (p - 0.06) / 0.14);
    ctx.fillStyle = `rgba(222, 230, 238, ${0.4 * fade})`;
    for (let i = 0; i < 12; i++) {
      const r = 14 + ((i * 17 + (p - IGNITION) * 260) % 42) * scale;
      ctx.beginPath();
      ctx.arc(cx + (i - 6) * 22 + Math.sin(t * 2.4 + i) * 9, groundY - r * 0.4, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const throttle = p > IGNITION && p < MECO ? Math.min(1, (p - IGNITION) / 0.02) : 0;
  const sep = Math.max(0, p - SEP);

  if (sep === 0) {
    // Stacked vehicle: booster under the upper stage, one flame under everything.
    drawBooster(cx, cy + L * 0.1, L, w, 0);
    drawUpper(cx, cy, L, w, false);
    drawFlame(cx, cy + L * 0.5, L, w, throttle);
  } else {
    // Booster falls away, tumbling; upper stage carries its own engine.
    drawBooster(cx + sep * W * 0.12, cy + L * 0.1 + sep * H * 1.6, L, w, sep * 0.55);
    const still = p < MECO + 0.02;
    drawUpper(cx, cy, L, w, p > IGN2 && p < SECO ? 1 : 0);
    if (still) drawFlame(cx, cy + L * 0.5, L, w, throttle * Math.max(0, 1 - sep / 0.02));
  }

  drawTape(alt);

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.36, W * 0.5, H * 0.48, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(3, 5, 10, 0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function telemetry(p) {
  const { alt, vel } = flight(p);
  clockEl.textContent = clockText(p);
  altEl.textContent = `${alt.toFixed(1).padStart(5, '0')} KM`;
  velEl.textContent = `${Math.round(vel).toLocaleString('en-US')} M/S`;
  chips.forEach((chip, k) => chip.classList.toggle('on', p >= EVENTS[k]));
}

new ScrollTrigger({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    telemetry(self.progress);
  },
});
telemetry(0);
draw(0, 0);

function frame(now) {
  draw(state.p, now * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
