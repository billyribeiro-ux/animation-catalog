/**
 * Tiles tilt toward cursor.
 *
 * Builds a 7×4 architectural wall of 3D-tilting panels. On pointer movement, every tile computes
 * the vector from its center to the cursor and pivots smoothly so its front normal faces toward
 * the pointer, weighted by a radial Gaussian falloff (INFLUENCE_RADIUS). A directional copper
 * sheen and subtle Z lift amplify the spatial depth of the active cluster.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 7; // tiles across
const ROWS = 4; // tiles down
const MAX_TILT = 32; // maximum tilt angle in degrees
const LIFT_Z = 24; // forward Z lift in px at peak proximity
const INFLUENCE_RADIUS = 310; // Gaussian falloff radius in px
const DAMPING = 11; // exponential smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const focusOut = document.querySelector('[data-focus]');
const peakOut = document.querySelector('[data-peak]');
const rowLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

const tiles = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const code = `${rowLetters[r]}${c + 1}`;
    const el = document.createElement('div');
    el.className = 'tile';
    el.innerHTML = `
      <div class="tile-sheen"></div>
      <div class="tile-rib"></div>
      <div class="tile-pin"></div>
      <span class="tile-code">${code}</span>
      <span class="tile-deg">0°</span>
    `;
    wall.appendChild(el);
    tiles.push({
      el,
      sheen: el.querySelector('.tile-sheen'),
      pin: el.querySelector('.tile-pin'),
      deg: el.querySelector('.tile-deg'),
      code,
      cx: 0,
      cy: 0,
      rx: 0,
      ry: 0,
      tz: 0,
      glow: 0,
      targetRx: 0,
      targetRy: 0,
      targetTz: 0,
      targetGlow: 0,
      sheenX: 50,
      sheenY: 50,
    });
  }
}

let pointerActive = false;
let pointerX = 0;
let pointerY = 0;

function measure() {
  for (let i = 0; i < tiles.length; i++) {
    const rect = tiles[i].el.getBoundingClientRect();
    tiles[i].cx = rect.left + rect.width / 2;
    tiles[i].cy = rect.top + rect.height / 2;
  }
}

window.addEventListener('resize', measure);
measure();

function updateTargets() {
  if (!pointerActive) {
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].targetRx = 0;
      tiles[i].targetRy = 0;
      tiles[i].targetTz = 0;
      tiles[i].targetGlow = 0;
    }
    focusOut.textContent = 'REST';
    return;
  }

  let closest = tiles[0];
  let bestDist = Infinity;
  const twoSigmaSq = 2 * INFLUENCE_RADIUS * INFLUENCE_RADIUS;

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    const dx = pointerX - t.cx;
    const dy = pointerY - t.cy;
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      closest = t;
    }

    const falloff = Math.exp(-((dist * dist) / twoSigmaSq));
    const norm = Math.max(dist, 54);
    const dirX = dx / norm;
    const dirY = dy / norm;

    // Positive rotateY turns surface normal toward +X; negative rotateX turns it toward +Y.
    t.targetRy = dirX * MAX_TILT * falloff;
    t.targetRx = -dirY * MAX_TILT * falloff;
    t.targetTz = LIFT_Z * falloff;
    t.targetGlow = falloff;
    t.sheenX = 50 + dirX * 36;
    t.sheenY = 50 + dirY * 36;
  }

  focusOut.textContent = closest.code;
}

wall.addEventListener('pointermove', (event) => {
  pointerActive = true;
  pointerX = event.clientX;
  pointerY = event.clientY;
  updateTargets();
});

wall.addEventListener('pointerleave', () => {
  pointerActive = false;
  updateTargets();
});

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  const alpha = 1 - Math.exp(-DAMPING * dt);

  let peakAngle = 0;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    t.rx += (t.targetRx - t.rx) * alpha;
    t.ry += (t.targetRy - t.ry) * alpha;
    t.tz += (t.targetTz - t.tz) * alpha;
    t.glow += (t.targetGlow - t.glow) * alpha;

    const tiltMag = Math.hypot(t.rx, t.ry);
    if (tiltMag > peakAngle) peakAngle = tiltMag;

    t.el.style.transform = `translateZ(${t.tz.toFixed(1)}px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg)`;
    t.el.style.borderColor = `rgba(229, 154, 92, ${(0.1 + t.glow * 0.68).toFixed(3)})`;
    t.el.style.boxShadow = `0 ${(10 + t.glow * 14).toFixed(1)}px ${(24 + t.glow * 22).toFixed(1)}px rgba(0, 0, 0, ${(0.42 + t.glow * 0.25).toFixed(2)})`;

    t.sheen.style.opacity = (t.glow * 0.95).toFixed(3);
    t.sheen.style.background = `radial-gradient(circle at ${t.sheenX.toFixed(1)}% ${t.sheenY.toFixed(1)}%, rgba(229, 154, 92, 0.56), rgba(229, 154, 92, 0.08) 56%, transparent 82%)`;
    t.pin.style.background =
      t.glow > 0.25
        ? `rgba(229, 154, 92, ${(0.35 + t.glow * 0.65).toFixed(2)})`
        : 'rgba(242, 236, 227, 0.24)';
    t.deg.textContent = `${Math.round(tiltMag)}°`;
  }

  peakOut.textContent = `${peakAngle.toFixed(1)}°`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
