/**
 * Clothesline letters. Each glyph hangs from a wooden pin on the line and swings as a
 * damped pendulum: the pointer's path sweeps past nearby letters and injects angular
 * velocity along the direction of travel, and a light breeze keeps the whole line
 * swaying between gusts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'HUNG OUT TO DRY';
const SWING_K = 26; // pendulum stiffness; period ≈ 2π/√K ≈ 1.2s
const SWING_DAMP = 0.85; // damping; lower keeps letters rocking longer
const PUSH_RADIUS = 180; // px around a letter where the passing pointer is felt
const PUSH_GAIN = 0.008; // pointer path px swept past a letter → rad/s of swing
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
  // Size the rope from the pinned letters themselves: the headline is a block that the
  // nowrap glyphs overflow, so neither the rig nor the h1 box bounds the line of type.
  const firstR = letters[0].holder.getBoundingClientRect();
  const lastR = letters[letters.length - 1].holder.getBoundingClientRect();
  const rigR = rig.getBoundingClientRect();
  const w = Math.round(lastR.right - firstR.left + 160);
  const svg = ropePath.ownerSVGElement;
  svg.style.left = `${firstR.left - rigR.left - 80}px`;
  svg.style.width = `${w}px`;
  svg.setAttribute('viewBox', `0 0 ${w} 42`);
  ropePath.setAttribute('d', `M0 20 Q ${Math.round(w / 2)} 34 ${w} 20`);
}
// Measure a frame after the fonts resolve, so the rope is sized on the final headline
// layout rather than fallback metrics; the svg stretches its viewBox to the CSS box.
document.fonts.ready.then(() => requestAnimationFrame(measure));
requestAnimationFrame(measure);

const pointer = { x: -9999, y: -9999, fx: -9999, fy: -9999 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  const t = now / 1000;
  // The pointer's travel since the previous frame sweeps the swing field as one segment,
  // so even a fast jump across the line brushes every letter it crosses at full strength.
  const segX = pointer.x - pointer.fx;
  const segY = pointer.y - pointer.fy;
  const segLen = Math.hypot(segX, segY);
  if (segLen > 0.5) {
    const dir = segX >= 0 ? 1 : -1;
    const len2 = segLen * segLen;
    for (const l of letters) {
      const ax = l.cx - pointer.fx;
      const ay = l.cy - pointer.fy;
      const tt = Math.max(0, Math.min(1, (ax * segX + ay * segY) / len2));
      const qx = segX * tt - ax;
      const qy = segY * tt - ay;
      const g = Math.exp(-((qx * qx + qy * qy) / (PUSH_RADIUS * PUSH_RADIUS)));
      if (g > 0.01) {
        l.omega = Math.max(-PUSH_MAX, Math.min(PUSH_MAX, l.omega + dir * segLen * PUSH_GAIN * g));
      }
    }
    pointer.fx = pointer.x;
    pointer.fy = pointer.y;
  }
  for (const l of letters) {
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
