/**
 * Hyperspace starline jump. A canvas starfield drifts until "engage" is clicked: the stars
 * stretch into streaking lines as warp speed ramps, a white flash covers the frame at the
 * jump, the destination nav card swaps underneath, and the field decelerates to a drift
 * around the new system. The warp-charge gauge drains on the jump and recharges while
 * cruising. The next click jumps back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_V = 0.06; // starfield drift speed while cruising
const JUMP_V = 1.55; // peak starfield speed during the jump
const RAMP_T = 0.95; // seconds to ramp from drift to jump speed
const FLASH_AT = 0.98; // seconds into the jump when the white flash lands
const STAR_COUNT = 640; // stars in the field
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const flash = document.querySelector('[data-flash]');
const panels = [
  document.querySelector('[data-panel="0"]'),
  document.querySelector('[data-panel="1"]'),
];
const statusEl = document.querySelector('[data-status]');
const chargeNum = document.querySelector('[data-charge]');
const chargeFill = document.querySelector('[data-chargefill]');
const engage = document.querySelector('[data-engage]');
const frame = document.querySelector('.frame');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
window.addEventListener('resize', resize);

const stars = [];
for (let i = 0; i < STAR_COUNT; i++) {
  stars.push({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    z: 0.05 + Math.random() * 0.95,
  });
}

const speed = { v: IDLE_V };
const charge = { v: 62 };
let phase = 'cruise'; // 'cruise' | 'transit'
let showing = 0;
let busy = false;

function drawFrame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'transit') charge.v = Math.max(4, charge.v - 85 * dt);
  else charge.v = Math.min(100, charge.v + 3.5 * dt);
  chargeNum.textContent = Math.round(charge.v) + '%';
  chargeFill.style.transform = 'scaleX(' + (charge.v / 100).toFixed(3) + ')';

  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, W, H);
  const R = Math.min(W, H) * 0.55;
  const cx = W / 2;
  const cy = H * 0.46;
  ctx.lineCap = 'round';
  for (const s of stars) {
    const pz = s.z;
    s.z -= speed.v * dt;
    if (s.z <= 0.03) {
      s.z = 1;
      s.x = Math.random() * 2 - 1;
      s.y = Math.random() * 2 - 1;
      continue;
    }
    const x1 = cx + (s.x / s.z) * R;
    const y1 = cy + (s.y / s.z) * R;
    const x0 = cx + (s.x / pz) * R;
    const y0 = cy + (s.y / pz) * R;
    const depth = 1 - s.z;
    ctx.strokeStyle = 'rgba(214, 232, 255, ' + (0.2 + depth * 0.75).toFixed(3) + ')';
    ctx.lineWidth = 0.6 + depth * 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  requestAnimationFrame(drawFrame);
}
let last = performance.now();
requestAnimationFrame(drawFrame);

gsap.set(panels[1], { autoAlpha: 0 });

function jump() {
  if (busy) return;
  busy = true;
  phase = 'transit';
  statusEl.textContent = 'Transit — hold on';
  gsap.to(speed, { v: JUMP_V, duration: RAMP_T, ease: 'power3.in' });

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // The flash covers the swap.
  tl.fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'power1.in' }, FLASH_AT);
  tl.to(flash, { opacity: 0, duration: 0.4, ease: 'power1.out' }, FLASH_AT + 0.42);

  tl.call(
    () => {
      showing = 1 - showing;
      gsap.set(panels[0], { autoAlpha: showing === 0 ? 1 : 0 });
      gsap.set(panels[1], { autoAlpha: showing === 1 ? 1 : 0 });
      engage.textContent = showing === 1 ? 'Return ↯' : 'Engage ↯';
    },
    null,
    FLASH_AT + 0.16
  );

  tl.call(
    () => {
      gsap.to(speed, { v: IDLE_V, duration: 0.85, ease: 'power2.out' });
      phase = 'cruise';
      statusEl.textContent = 'Arrived — systems nominal';
    },
    null,
    FLASH_AT + 0.47
  );
  tl.call(() => {
    statusEl.textContent = 'Systems nominal';
  }, null, FLASH_AT + 1.3);

  // A small arrival thunk through the console.
  tl.to(frame, { x: 4, duration: 0.05, ease: 'none' }, FLASH_AT + 0.47)
    .to(frame, { x: -3, duration: 0.05, ease: 'none' }, FLASH_AT + 0.52)
    .to(frame, { x: 0, duration: 0.06, ease: 'none' }, FLASH_AT + 0.57);
}

engage.addEventListener('click', jump);
