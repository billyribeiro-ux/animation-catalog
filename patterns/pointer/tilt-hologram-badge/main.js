/**
 * Tilt Hologram Badge.
 *
 * Pointer coordinates over the metallic card drive spring-damped 3D perspective rotation
 * (`rotateX` / `rotateY`) alongside a synchronized rainbow holographic foil spectrum,
 * micro-etched diffraction grid, specular hotspot and dynamic drop shadow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 24; // degrees of maximum 3D perspective tilt at card edges
const HOVER_SCALE = 1.045; // subtle lift scale while hovered
const SPRING_STIFFNESS = 175; // tilt spring stiffness
const SPRING_DAMPING = 18; // tilt spring damping
const REST_FOIL_OPACITY = 0.24; // faint metallic sheen while unhovered
const ACTIVE_FOIL_OPACITY = 0.96; // peak holographic foil brilliance while hovered
// ---------------------------------------------------------------------------------------------

const badge = document.querySelector('[data-badge]');
const tiltReadout = document.querySelector('[data-tilt]');
const foilReadout = document.querySelector('[data-foil]');

const target = {
  rx: 0,
  ry: 0,
  scale: 1,
  gx: 50,
  gy: 50,
  foilPos: 50,
  foilAngle: 118,
  foilOpacity: REST_FOIL_OPACITY,
  glareOpacity: 0.16,
  hovered: false,
};

const state = {
  rx: 0,
  ry: 0,
  scale: 1,
  gx: 50,
  gy: 50,
  foilPos: 50,
  foilAngle: 118,
  foilOpacity: REST_FOIL_OPACITY,
  glareOpacity: 0.16,
  vrx: 0,
  vry: 0,
  vs: 0,
  vgx: 0,
  vgy: 0,
  vfp: 0,
  vfa: 0,
  vfo: 0,
  vgo: 0,
};

function updateFromPointer(event) {
  const rect = badge.getBoundingClientRect();
  const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  const nx = (px - 0.5) * 2; // -1..1
  const ny = (py - 0.5) * 2; // -1..1

  target.hovered = true;
  target.ry = nx * MAX_TILT;
  target.rx = -ny * MAX_TILT;
  target.scale = HOVER_SCALE;
  target.gx = px * 100;
  target.gy = py * 100;
  target.foilPos = 15 + px * 75 + (1 - py) * 20;
  target.foilAngle = 92 + nx * 62 - ny * 48;
  target.foilOpacity = ACTIVE_FOIL_OPACITY;
  target.glareOpacity = 0.78;
}

badge.addEventListener('pointerenter', updateFromPointer);
badge.addEventListener('pointermove', updateFromPointer);
badge.addEventListener('pointerleave', () => {
  target.hovered = false;
  target.rx = 0;
  target.ry = 0;
  target.scale = 1;
  target.gx = 50;
  target.gy = 50;
  target.foilPos = 50;
  target.foilAngle = 118;
  target.foilOpacity = REST_FOIL_OPACITY;
  target.glareOpacity = 0.16;
});

function spring(val, vel, dest, dt) {
  const force = (dest - val) * SPRING_STIFFNESS - vel * SPRING_DAMPING;
  const nv = vel + force * dt;
  return [val + nv * dt, nv];
}

let lastTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const steps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / steps;
  const t = now * 0.001;

  const hoverRippleAngle = target.hovered ? Math.sin(t * 2.2) * 8 : 0;

  for (let s = 0; s < steps; s++) {
    [state.rx, state.vrx] = spring(state.rx, state.vrx, target.rx, dt);
    [state.ry, state.vry] = spring(state.ry, state.vry, target.ry, dt);
    [state.scale, state.vs] = spring(state.scale, state.vs, target.scale, dt);
    [state.gx, state.vgx] = spring(state.gx, state.vgx, target.gx, dt);
    [state.gy, state.vgy] = spring(state.gy, state.vgy, target.gy, dt);
    [state.foilPos, state.vfp] = spring(state.foilPos, state.vfp, target.foilPos, dt);
    [state.foilAngle, state.vfa] = spring(state.foilAngle, state.vfa, target.foilAngle + hoverRippleAngle, dt);
    [state.foilOpacity, state.vfo] = spring(state.foilOpacity, state.vfo, target.foilOpacity, dt);
    [state.glareOpacity, state.vgo] = spring(state.glareOpacity, state.vgo, target.glareOpacity, dt);
  }

  badge.style.setProperty('--rx', `${state.rx.toFixed(2)}deg`);
  badge.style.setProperty('--ry', `${state.ry.toFixed(2)}deg`);
  badge.style.setProperty('--scale', state.scale.toFixed(4));
  badge.style.setProperty('--gx', `${state.gx.toFixed(1)}%`);
  badge.style.setProperty('--gy', `${state.gy.toFixed(1)}%`);
  badge.style.setProperty('--foil-pos', `${state.foilPos.toFixed(1)}%`);
  badge.style.setProperty('--foil-angle', `${state.foilAngle.toFixed(1)}deg`);
  badge.style.setProperty('--foil-opacity', Math.max(0, Math.min(1, state.foilOpacity)).toFixed(3));
  badge.style.setProperty('--glare-opacity', Math.max(0, Math.min(1, state.glareOpacity)).toFixed(3));
  badge.style.setProperty('--shadow-x', `${(-state.ry * 1.4).toFixed(1)}px`);
  badge.style.setProperty('--shadow-y', `${(28 + state.rx * 1.2).toFixed(1)}px`);

  tiltReadout.textContent = `${state.rx >= 0 ? '+' : ''}${state.rx.toFixed(1)}° / ${state.ry >= 0 ? '+' : ''}${state.ry.toFixed(1)}°`;
  foilReadout.textContent = target.hovered ? `${Math.round(state.foilAngle)}° Spectrum` : 'Standby';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
