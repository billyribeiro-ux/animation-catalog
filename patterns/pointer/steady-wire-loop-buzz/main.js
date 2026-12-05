/**
 * Steady-hand buzz wire. The brass wand tracks the pointer with a light lag along a bent
 * copper course sampled from the SVG path. Distance to the wire drives the state: grazing it
 * hums (amber glow, halo at the nearest point, a fine tremble), touching it bites — a spark
 * burst at the contact point, a sustained flickering arc, the wire flashing red, a jolt of
 * the whole board and a tick on the fault counter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 13;      // how hard the wand chases the pointer (per-second rate)
const CONTACT = 30;     // viewBox units: inside this the circuit bites
const NEAR = 85;        // viewBox units: inside this the wire hums
const PARK = { x: 640, y: 90 }; // where the wand rests, off the wire, before the pointer arrives
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('.board');
const wire = document.querySelector('[data-wire]');
const hot = document.querySelector('[data-hot]');
const wand = document.querySelector('[data-wand]');
const halo = document.querySelector('[data-halo]');
const arc = document.querySelector('[data-arc]');
const arcRays = [...arc.querySelectorAll('i')];
const lamp = document.querySelector('[data-lamp]');
const faultsEl = document.querySelector('[data-faults]');

// Sample the course once so distance tests are a plain loop.
const samples = [];
const total = wire.getTotalLength();
const COUNT = 220;
for (let i = 0; i < COUNT; i++) samples.push(wire.getPointAtLength((total * i) / (COUNT - 1)));

const toView = (cx, cy) => {
  const m = svg.getScreenCTM();
  return m ? new DOMPoint(cx, cy).matrixTransform(m.inverse()) : { x: 0, y: 0 };
};
const toClient = (x, y) => {
  const m = svg.getScreenCTM();
  return m ? new DOMPoint(x, y).matrixTransform(m) : { x: 0, y: 0 };
};

const wandPos = { x: PARK.x, y: PARK.y };
const pointer = { x: PARK.x, y: PARK.y, live: false };
let faults = 0;
let touching = false;

function park() {
  if (!pointer.live) {
    const p = toClient(PARK.x, PARK.y);
    wandPos.x = p.x;
    wandPos.y = p.y;
  }
}
park();
window.addEventListener('resize', park);

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.live = true;
});

function nearest(x, y) {
  let best = Infinity;
  let bx = samples[0].x;
  let by = samples[0].y;
  for (let i = 0; i < COUNT; i++) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) {
      best = d;
      bx = samples[i].x;
      by = samples[i].y;
    }
  }
  return { d: Math.sqrt(best), x: bx, y: by };
}

function sparkBurst(clientX, clientY) {
  for (let i = 0; i < 9; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.left = `${clientX}px`;
    s.style.top = `${clientY}px`;
    s.style.setProperty('--a', `${Math.round(Math.random() * 360)}deg`);
    s.style.setProperty('--r', `${60 + Math.round(Math.random() * 90)}px`);
    stage.appendChild(s);
    setTimeout(() => s.remove(), 650);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // wand chases the pointer, or its park spot
  const target = pointer.live ? pointer : toClient(PARK.x, PARK.y);
  const ease = 1 - Math.exp(-dt * FOLLOW);
  wandPos.x += (target.x - wandPos.x) * ease;
  wandPos.y += (target.y - wandPos.y) * ease;

  const view = pointer.live ? toView(wandPos.x, wandPos.y) : { x: PARK.x, y: PARK.y };
  const hit = nearest(view.x, view.y);
  const near = Math.max(0, 1 - Math.max(0, hit.d - CONTACT) / (NEAR - CONTACT));
  const isTouch = hit.d < CONTACT && pointer.live;

  if (isTouch && !touching) {
    faults += 1;
    faultsEl.textContent = String(faults).padStart(2, '0');
    sparkBurst(wandPos.x, wandPos.y);
    stage.classList.remove('jolt');
    void stage.offsetWidth;
    stage.classList.add('jolt');
  }
  touching = isTouch;
  lamp.classList.toggle('hot', isTouch);

  // wand: tremble while in contact, soft glow while humming
  const tremble = isTouch ? 2.4 : near * 1.2;
  const jx = (Math.random() - 0.5) * 2 * tremble;
  const jy = (Math.random() - 0.5) * 2 * tremble;
  wand.style.transform = `translate(${(wandPos.x + jx).toFixed(1)}px, ${(wandPos.y + jy).toFixed(1)}px)`;
  wand.style.boxShadow = `0 0 0 3px rgba(58,40,20,0.8), 0 0 ${(6 + 30 * near).toFixed(0)}px rgba(255,176,62,${(0.16 + 0.6 * near).toFixed(2)})`;

  const at = toClient(hit.x, hit.y);
  halo.style.left = `${at.x}px`;
  halo.style.top = `${at.y}px`;
  halo.style.opacity = (pointer.live ? near * 0.8 : 0).toFixed(2);

  // sustained arc while touching: flickering core plus re-aimed rays
  const flicker = isTouch ? 0.55 + 0.45 * Math.abs(Math.sin(now * 0.024)) : 0;
  arc.style.left = `${at.x}px`;
  arc.style.top = `${at.y}px`;
  arc.style.opacity = flicker.toFixed(2);
  if (isTouch) arcRays.forEach((ray) => {
    ray.style.transform = `rotate(${Math.round(Math.random() * 360)}deg) scaleX(${(0.5 + Math.random()).toFixed(2)})`;
  });
  hot.style.opacity = (flicker * 0.85).toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
