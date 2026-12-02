/**
 * Magnetic release overshoot: sculptural controls stretch toward the pointer while inside
 * their capture field, then launch back through their dashed origin socket with a damped
 * elastic spring overshoot the moment the cursor breaks away.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CAPTURE_RADIUS = 190; // px distance from socket center that engages magnetic pull
const PULL_STRENGTH = 0.86; // share of cursor offset applied to the outer shell
const INNER_STRENGTH = 0.28; // extra parallax offset on the inner label
const PULL_DURATION = 0.26; // seconds to track pointer while engaged
const RELEASE_DURATION = 1.65; // seconds for the elastic snap-back to settle
const ELASTIC_EASE = 'elastic.out(1.65, 0.46)'; // amplitude & period for crisp overshoot
const CONTROLS = [
  { id: '01', title: 'Play Reel', size: 152, px: 0.58, py: 0.41 },
  { id: '02', title: 'Start Brief', size: 142, px: 0.22, py: 0.70 },
  { id: '03', title: 'Archive', size: 130, px: 0.82, py: 0.68 },
];
// ---------------------------------------------------------------------------------------------

const arena = document.querySelector('[data-arena]');
const svg = document.querySelector('[data-tethers]');
const telemetry = document.querySelector('[data-telemetry]');
const NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

const items = CONTROLS.map((cfg) => {
  const socket = document.createElement('div');
  socket.className = 'socket';
  socket.style.width = `${cfg.size}px`;
  socket.style.height = `${cfg.size}px`;
  socket.style.left = `${cfg.px * 100}%`;
  socket.style.top = `${cfg.py * 100}%`;
  arena.appendChild(socket);

  const orb = document.createElement('button');
  orb.type = 'button';
  orb.className = 'orb';
  orb.dataset.mode = 'rest';
  orb.style.width = `${cfg.size}px`;
  orb.style.height = `${cfg.size}px`;
  orb.style.left = `${cfg.px * 100}%`;
  orb.style.top = `${cfg.py * 100}%`;
  orb.innerHTML = `
    <span class="orb-inner" data-inner>
      <span class="orb-idx">${cfg.id}</span>
      <span class="orb-title">${cfg.title}</span>
      <span class="orb-state" data-state>REST</span>
    </span>
  `;
  arena.appendChild(orb);

  const halo = svgEl('circle', {
    r: CAPTURE_RADIUS,
    fill: 'none',
    stroke: 'rgba(243, 239, 230, 0.06)',
    'stroke-width': 1,
  });
  const ripple = svgEl('circle', {
    r: cfg.size * 0.5,
    fill: 'none',
    stroke: '#ff5c38',
    'stroke-width': 2,
    opacity: 0,
  });
  const ghost = svgEl('circle', {
    r: cfg.size * 0.5,
    fill: 'none',
    stroke: '#ff5c38',
    'stroke-width': 1.5,
    'stroke-dasharray': '5 5',
    opacity: 0,
  });
  const line = svgEl('line', {
    stroke: '#c6ff4a',
    'stroke-width': 2.5,
    'stroke-linecap': 'round',
    opacity: 0,
  });
  const peakDot = svgEl('circle', { r: 5, fill: '#ff5c38', opacity: 0 });
  svg.append(halo, ghost, ripple, line, peakDot);

  return {
    cfg,
    orb,
    inner: orb.querySelector('[data-inner]'),
    stateEl: orb.querySelector('[data-state]'),
    halo,
    ghost,
    ripple,
    line,
    peakDot,
    cx: 0,
    cy: 0,
    engaged: false,
    rebounding: false,
    pullDirX: 0,
    pullDirY: 0,
    tween: null,
  };
});

function layout() {
  const width = arena.clientWidth;
  const height = arena.clientHeight;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  items.forEach((item) => {
    item.cx = width * item.cfg.px;
    item.cy = height * item.cfg.py;
    item.halo.setAttribute('cx', String(item.cx));
    item.halo.setAttribute('cy', String(item.cy));
    item.ripple.setAttribute('cx', String(item.cx));
    item.ripple.setAttribute('cy', String(item.cy));
    item.line.setAttribute('x1', String(item.cx));
    item.line.setAttribute('y1', String(item.cy));
  });
}

function setMode(item, mode, label) {
  item.orb.dataset.mode = mode;
  item.stateEl.textContent = label;
}

function release(item) {
  item.engaged = false;
  item.rebounding = true;
  setMode(item, 'rebound', 'OVERSHOOT');

  // Leave a fading dashed ghost ring at the release point to show full snap-back travel.
  const relX = Number(gsap.getProperty(item.orb, 'x')) || 0;
  const relY = Number(gsap.getProperty(item.orb, 'y')) || 0;
  item.ghost.setAttribute('cx', String(item.cx + relX));
  item.ghost.setAttribute('cy', String(item.cy + relY));
  gsap.killTweensOf(item.ghost);
  gsap.fromTo(item.ghost, { opacity: 0.72 }, { opacity: 0, duration: 1.4, ease: 'power1.in' });

  // Flash an outward coral ring from the origin socket on snap-back.
  gsap.killTweensOf(item.ripple);
  gsap.fromTo(
    item.ripple,
    { attr: { r: item.cfg.size * 0.5 }, opacity: 0.85 },
    { attr: { r: item.cfg.size * 1.02 }, opacity: 0, duration: 1.15, ease: 'power2.out' },
  );

  item.tween?.kill();
  item.tween = gsap.to(item.orb, {
    x: 0,
    y: 0,
    scale: 1,
    duration: RELEASE_DURATION,
    ease: ELASTIC_EASE,
    onComplete() {
      item.rebounding = false;
      setMode(item, 'rest', 'REST');
    },
  });
  gsap.to(item.inner, {
    x: 0,
    y: 0,
    duration: RELEASE_DURATION,
    ease: ELASTIC_EASE,
    overwrite: 'auto',
  });
}

function handlePointer(event) {
  const rect = arena.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;

  items.forEach((item) => {
    const dx = px - item.cx;
    const dy = py - item.cy;
    const dist = Math.hypot(dx, dy);

    if (dist < CAPTURE_RADIUS) {
      item.engaged = true;
      item.rebounding = false;
      item.pullDirX = dx;
      item.pullDirY = dy;
      setMode(item, 'pull', 'PULLING');
      item.tween?.kill();
      gsap.to(item.orb, {
        x: dx * PULL_STRENGTH,
        y: dy * PULL_STRENGTH,
        scale: 1.06,
        duration: PULL_DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      gsap.to(item.inner, {
        x: dx * INNER_STRENGTH,
        y: dy * INNER_STRENGTH,
        duration: PULL_DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    } else if (item.engaged) {
      release(item);
    }
  });
}

arena.addEventListener('pointerenter', handlePointer);
arena.addEventListener('pointermove', handlePointer);
arena.addEventListener('pointerleave', () => {
  items.forEach((item) => {
    if (item.engaged) release(item);
  });
});
window.addEventListener('resize', layout);

layout();

// Keep SVG tether lines and telemetry locked to the spring displacement every frame.
gsap.ticker.add(() => {
  let maxDisp = 0;
  let activeState = 'REST';

  items.forEach((item) => {
    const x = Number(gsap.getProperty(item.orb, 'x')) || 0;
    const y = Number(gsap.getProperty(item.orb, 'y')) || 0;
    const disp = Math.hypot(x, y);

    if (disp > 1.2) {
      const overshoot = item.rebounding && x * item.pullDirX + y * item.pullDirY < 0;
      const stroke = item.rebounding ? '#ff5c38' : '#c6ff4a';
      item.line.setAttribute('x2', String(item.cx + x));
      item.line.setAttribute('y2', String(item.cy + y));
      item.line.setAttribute('stroke', stroke);
      item.line.setAttribute('opacity', String(Math.min(1, disp / 14)));
      item.peakDot.setAttribute('cx', String(item.cx + x));
      item.peakDot.setAttribute('cy', String(item.cy + y));
      item.peakDot.setAttribute('fill', stroke);
      item.peakDot.setAttribute('opacity', overshoot ? '1' : '0.65');
    } else {
      item.line.setAttribute('opacity', '0');
      item.peakDot.setAttribute('opacity', '0');
    }

    if (disp > maxDisp) {
      maxDisp = disp;
      activeState = item.rebounding ? 'ELASTIC OVERSHOOT' : item.engaged ? 'MAGNETIC PULL' : 'REST';
    }
  });

  telemetry.textContent = `DISPLACEMENT ${String(Math.round(maxDisp)).padStart(2, '0')}px · STATE ${activeState}`;
});
