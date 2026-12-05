/**
 * Clothesline letters. Each glyph hangs from a wooden pin on the line and swings as a
 * damped pendulum: a pointer passing nearby injects angular velocity, and a light
 * breeze keeps the whole line swaying between gusts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'HUNG OUT TO DRY';
const SWING_K = 26; // pendulum stiffness; period ≈ 2π/√K ≈ 1.2s
const SWING_DAMP = 0.85; // damping; lower keeps letters rocking longer
const PUSH_RADIUS = 180; // px around a letter where the passing pointer is felt
const PUSH_GAIN = 0.004; // pointer px/s → rad/s² conversion
const PUSH_MAX = 3.4; // clamp on induced angular velocity, rad/s
const BREEZE = 0.9; // idle gust strength, rad/s²
const MAX_TILT = 0.62; // hard clamp on the hang angle, rad
// ---------------------------------------------------------------------------------------------

const rig = document.querySelector('[data-rig]');
const line = document.querySelector('[data-line]');
const ropePath = document.querySelector('[data-rope] path');

const letters = [];
for (const ch of WORD) {
  if (ch === ' ') {
    const spacer = document.createElement('span');
    spacer.className = 'gapw';
    line.appendChild(spacer);
    continue;
  }
  const holder = document.createElement('span');
  holder.className = 'ltr';
  const swing = document.createElement('span');
  swing.className = 'swing';
  swing.textContent = ch;
  const pin = document.createElement('span');
  pin.className = 'pin';
  holder.append(pin, swing);
  line.appendChild(holder);
  letters.push({ holder, el: swing, theta: 0, omega: 0, phase: Math.random() * Math.PI * 2, cx: 0, cy: 0 });
}

function measure() {
  for (const l of letters) {
    const r = l.holder.getBoundingClientRect();
    l.cx = r.left + r.width / 2;
    l.cy = r.top + r.height * 0.55;
  }
  const rigR = rig.getBoundingClientRect();
  const w = Math.round(rigR.width + 160);
  ropePath.ownerSVGElement.setAttribute('viewBox', `0 0 ${w} 42`);
  ropePath.setAttribute('d', `M0 20 Q ${Math.round(w / 2)} 34 ${w} 20`);
}
document.fonts.ready.then(measure);

const pointer = { x: -9999, y: -9999, vx: 0, t: 0 };
window.addEventListener('pointermove', (event) => {
  const now = performance.now();
  const dt = Math.max(8, now - pointer.t) / 1000;
  if (pointer.t) {
    const instant = (event.clientX - pointer.x) / dt;
    pointer.vx += (instant - pointer.vx) * 0.55;
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.t = now;
});

let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  const t = now / 1000;
  pointer.vx *= Math.exp(-3.2 * dt);
  const hit = pointer.t ? Math.max(-PUSH_MAX, Math.min(PUSH_MAX, pointer.vx)) : 0;
  for (const l of letters) {
    if (hit) {
      const dx = pointer.x - l.cx;
      const dy = pointer.y - l.cy;
      const g = Math.exp(-((dx * dx + dy * dy) / (PUSH_RADIUS * PUSH_RADIUS)));
      l.omega += hit * PUSH_GAIN * g * dt * 60;
    }
    l.omega += Math.sin(t * 1.35 + l.phase) * BREEZE * dt;
    l.omega += (-SWING_K * Math.sin(l.theta) - SWING_DAMP * l.omega) * dt;
    l.theta += l.omega * dt;
    l.theta = Math.max(-MAX_TILT, Math.min(MAX_TILT, l.theta));
    l.el.style.transform = `rotate(${l.theta.toFixed(4)}rad)`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', measure);
