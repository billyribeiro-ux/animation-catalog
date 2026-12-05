/**
 * Plate spinning as a scripted variety act. The porcelain plate spins on a bamboo stick;
 * from the moment the page loads the act plays true spin, then the spin dies, the wobble
 * widens, the plate slides off the stick, falls and smashes into shards on the podium mat,
 * and a fresh plate rises to start again — a full arc every couple of seconds, so any three
 * moments show three distinct stages. Circling the pointer fast around the stick rewinds
 * the act and holds the plate true; stop circling and the porcelain eventually pays.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_TIME = 0.27;   // seconds the plate takes to fall
const RISE_TIME = 0.25;   // seconds for the fresh plate to rise
const FLOOR_Y = 300;      // px from the stick tip down to the mat
const ORBIT_MIN = 2.2;    // rad/s of pointer orbit that counts as feeding the spin
const HOLD_REWIND = 2.2;  // how fast circling rewinds the act
const PERIOD = 2.3;       // seconds for the whole act, then it starts again — short enough
// that any three captures spaced ~0.7 s apart land in three different stages
// stage table: the second at which each stage of the act begins
const STAGES = [
  { at: 0.0, phase: 'spin' },
  { at: 0.55, phase: 'wobble' },
  { at: 1.15, phase: 'drop' },
  { at: 1.42, phase: 'shards' },
  { at: 2.05, phase: 'rise' },
];
// ---------------------------------------------------------------------------------------------

const podium = document.querySelector('[data-podium]');
const assembly = document.querySelector('[data-assembly]');
const tilt = document.querySelector('[data-tilt]');
const plate = document.querySelector('[data-plate]');
const spin = document.querySelector('[data-spin]');
const flash = document.querySelector('[data-flash]');
const energyEl = document.querySelector('[data-energy]');
const wobbleEl = document.querySelector('[data-wobble]');
const lostEl = document.querySelector('[data-lost]');

const ANCHOR = { x: 241, y: 100 };
const MAT_Y = 388;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// shards: created once, parked, thrown on smash
const shards = [];
for (let i = 0; i < 12; i++) {
  const el = document.createElement('div');
  el.className = 'shard';
  const size = 18 + Math.round(Math.random() * 22);
  el.style.width = `${size}px`;
  el.style.height = `${Math.round(size * (0.5 + Math.random() * 0.5))}px`;
  el.style.clipPath = 'polygon(0% 20%, 55% 0%, 100% 60%, 40% 100%)';
  podium.appendChild(el);
  shards.push({ el, live: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0 });
}

let tShow = 0;
let pa = 0;
let spinA = 0;
let lost = 0;
let lastPhase = 'spin';
let boost = 0;
let prevAngle = null;
const pointer = { x: 0, y: 0, live: false };

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.live = true;
});

function anchorClient() {
  const box = podium.getBoundingClientRect();
  return { x: box.left + ANCHOR.x, y: box.top + ANCHOR.y };
}

function stageAt(t) {
  let phase = 'spin';
  for (const s of STAGES) if (t >= s.at) phase = s.phase;
  return phase;
}

function smash() {
  lost += 1;
  lostEl.textContent = String(lost);
  plate.style.display = 'none';
  shards.forEach((s, i) => {
    const side = i % 2 ? 1 : -1;
    s.live = true;
    s.x = ANCHOR.x + side * (12 + Math.random() * 95);
    s.y = MAT_Y - 10;
    s.vx = side * (80 + Math.random() * 220);
    s.vy = -(120 + Math.random() * 320);
    s.rot = Math.random() * 360;
    s.vr = side * (220 + Math.random() * 520);
    s.el.style.opacity = '1';
  });
}

function renderShards(dt) {
  let live = 0;
  shards.forEach((s) => {
    if (!s.live) return;
    live += 1;
    s.vy += 2200 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    if (s.y > MAT_Y) {
      s.y = MAT_Y;
      s.vy *= -0.35;
      s.vx *= 0.6;
      s.vr *= 0.5;
      if (Math.abs(s.vy) < 60) {
        s.vy = 0;
        s.vx = 0;
        s.vr = 0;
      }
    }
    s.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.rot.toFixed(1)}deg)`;
  });
  return live;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tShow += dt;

  // circling the pointer around the stick feeds the spin: the act rewinds and holds
  if (pointer.live) {
    const a = anchorClient();
    const ddx = pointer.x - a.x;
    const ddy = pointer.y - a.y;
    const radius = Math.hypot(ddx, ddy);
    const angle = Math.atan2(ddy, ddx);
    if (prevAngle !== null && radius > 60) {
      let delta = angle - prevAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const rate = Math.abs(delta) / Math.max(dt, 0.001);
      if (rate > ORBIT_MIN) {
        tShow = Math.max(0.4, tShow - dt * HOLD_REWIND);
        boost = Math.min(1, boost + dt * 3);
      }
    }
    prevAngle = radius > 60 ? angle : null;
  }
  boost = Math.max(0, boost - dt * 0.7);

  const t = tShow % PERIOD;
  const phase = stageAt(t);
  if (phase === 'shards' && lastPhase === 'drop') smash();
  lastPhase = phase;

  let amp = 0;
  let dy = 0;
  let dx = 0;
  let tumble = 0;
  let tiltX = 58;

  if (phase === 'spin') {
    plate.style.display = 'block';
    spinA += dt * (9 + 16 * boost);
  } else if (phase === 'wobble') {
    plate.style.display = 'block';
    amp = 0.2 + 0.8 * smooth(clamp01((t - 0.55) / 0.6));
    pa += dt * (6 + 8 * amp);
    spinA += dt * Math.max(1, 9 * (1 - amp * 0.85));
    tiltX = 58 + 16 * amp;
  } else if (phase === 'drop') {
    plate.style.display = 'block';
    const k = clamp01((t - 1.15) / DROP_TIME);
    dy = k * k * FLOOR_Y;
    dx = Math.sin(pa) * 42 * k;
    tumble = k * 260;
    tiltX = 58 - 32 * k;
    spinA += dt * 4;
  } else if (phase === 'shards') {
    const tk = t - 1.42;
    renderShards(dt);
    flash.style.opacity = Math.max(0, 1 - tk / 0.3).toFixed(2);
    flash.style.transform = `scale(${(0.5 + tk * 1.9).toFixed(2)})`;
  } else if (phase === 'rise') {
    const k = clamp01((t - 2.05) / RISE_TIME);
    renderShards(dt);
    plate.style.display = 'block';
    dy = (1 - easeOutCubic(k)) * (FLOOR_Y + 40);
    tiltX = 30 + 28 * k;
    if (k >= 1) {
      pa = 0;
      prevAngle = null;
    }
  }

  const px = Math.cos(pa) * 40 * amp;
  const py = Math.sin(pa) * 20 * amp;
  const lean = Math.sin(pa) * 16 * amp;
  assembly.style.transform = `translate(${(dx + px).toFixed(1)}px, ${(dy + py).toFixed(1)}px)`;
  tilt.style.transform = `rotateZ(${(lean + tumble).toFixed(1)}deg)`;
  plate.style.transform = `rotateX(${tiltX.toFixed(1)}deg)`;
  spin.style.transform = `rotate(${spinA.toFixed(1)}deg)`;

  energyEl.textContent = `${Math.round((1 - amp * 0.85) * 100)}%`;
  wobbleEl.textContent = `${Math.round(amp * 100)}%`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
