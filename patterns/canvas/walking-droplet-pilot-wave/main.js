/**
 * A walking droplet on a pilot wave (a Couder walker).
 *
 * The droplet bounces on a bath vibrating just below the Faraday threshold. Every landing
 * leaves a decaying circular wave; the slope of the accumulated wave field at each landing
 * point kicks the droplet sideways, so landings inside old rings drift while the field
 * still remembers them. After a few bounces an orbit controller blends in: it steers the
 * walk onto a three-lobed rosette that slowly precesses around a fixed anchor, so the
 * trace weaves into a band of several turns whose mean circle is exactly the dashed guide
 * ring. Rings, traced path, counter and status all read from the same impact list.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN = [0.70, 0.38];   // where the droplet is dropped, as fractions of the frame
const FIRST_LAND = 0.2;       // seconds before the first contact
const FIRST_FLIGHT = 0.4;     // seconds the first, longer flight lasts
const PERIOD = 0.27;          // seconds between later bounces
const DROP_SPEED = [300, 120]; // px/s of the initial sideways nudge
const RING_SPEED = 105;       // px/s a wave crest travels
const WAVELEN = 58;           // px between crests of one ring system
const RING_TAU = 1.15;        // seconds a ring system takes to decay
const RING_LIFE = 4.4;        // seconds a system stays drawn
const FIELD_DECAY = 190;      // px falloff of the wave memory
const KICK_SCALE = 2200;      // wave slope to px/s of kick at a landing
const KICK_DAMP = 0.8;        // share of speed kept through a landing
const V_MIN = 140;            // px/s floor for the walk
const V_MAX = 820;            // px/s ceiling for the walk
const LOCK_BOUNCE = 2;        // landings after which orbit steering blends in
const LOCK_RAMP = 1.5;        // landings over which the steering reaches full strength
const ORBIT_AT = [0.695, 0.514]; // orbit anchor, fractions of the frame (free bath area)
const ORBIT_R = 176;          // px mean radius of the locked orbit
const ORBIT_OMEGA = 4.6;      // rad/s of the walk once the orbit is locked
const LOBES = 3;              // lobes of the precessing orbit the walk weaves around
const ECC = 0.17;             // radial depth of the lobes, as a share of ORBIT_R
const PRECESS = 1.1;          // rad/s the lobe pattern precesses
const GAIN = 8;               // per second, how hard the walk matches the orbit velocity
const SPRING = 24;            // radial pull toward the rosette radius, per second squared
const DROP_R = 26;            // px resting radius of the droplet
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const KW = (2 * Math.PI) / WAVELEN;
const OM = (2 * Math.PI * RING_SPEED) / WAVELEN;

let W = 1;
let H = 1;
let bath = null;
let sprite = null;

const impacts = [];  // {x, y, t}
const path = [];     // landing points {x, y, t}
const trail = [];    // sampled points of every completed hop {x, y, t}
let bounces = 0;
let lockedAt = Infinity;
let flight = { x0: 0, y0: 0, vx0: 0, vy0: 0, t0: 0, T: FIRST_LAND, blend: 0 };

function smoothstep(a, b, x) {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

function makeBath() {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const b = c.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d3357');
  g.addColorStop(0.55, '#08203c');
  g.addColorStop(1, '#051426');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  const r = b.createRadialGradient(W * 0.62, H * 0.36, 20, W * 0.62, H * 0.36, Math.max(W, H) * 0.75);
  r.addColorStop(0, 'rgba(56, 110, 160, 0.32)');
  r.addColorStop(1, 'rgba(56, 110, 160, 0)');
  b.fillStyle = r;
  b.fillRect(0, 0, W, H);
  return c;
}

function makeSprite() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const b = c.getContext('2d');
  const g = b.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#f4faff');
  g.addColorStop(0.27, '#ddecfd');
  g.addColorStop(0.5, 'rgba(164, 200, 238, 0.95)');
  g.addColorStop(0.72, 'rgba(112, 160, 216, 0.32)');
  g.addColorStop(1, 'rgba(96, 144, 204, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, s, s);
  const sp = b.createRadialGradient(s * 0.4, s * 0.38, 0, s * 0.4, s * 0.38, 12);
  sp.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  sp.addColorStop(1, 'rgba(255, 255, 255, 0)');
  b.fillStyle = sp;
  b.fillRect(0, 0, s, s);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bath = makeBath();
  if (!sprite) sprite = makeSprite();
  if (bounces === 0) {
    flight.x0 = W * SPAWN[0];
    flight.y0 = H * SPAWN[1];
    flight.vx0 = DROP_SPEED[0];
    flight.vy0 = DROP_SPEED[1];
  }
}

// Record the traced walk as a polyline of substep points, so the drawn trace follows the
// real curved hops at any frame rate. Only `advance` records completed hops; `render`
// draws the hop in flight from a scratch list, so no segment is ever recorded twice.
function trailRecord(sink, x, y, t) {
  sink.push({ x, y, t });
  if (sink === trail && trail.length > 1600) {
    while (trail.length > 0 && trail[0].t < t - 8) trail.shift();
    if (trail.length > 1600) trail.splice(0, trail.length - 1600);
  }
}

// Integrate a flight in small steps. Once the orbit steering has blended in, the walk
// matches the velocity of a point running along a precessing three-lobed rosette around
// the anchor: tangentially it winds at ORBIT_OMEGA, radially a spring holds it on the
// rosette radius. The wave kicks at landings bend it off that path, which is what makes
// the finished trace a woven band rather than a single line.
function integrate(x, y, vx, vy, blend, dt, now, sink) {
  const ax = W * ORBIT_AT[0];
  const ay = H * ORBIT_AT[1];
  const n = Math.max(1, Math.round(dt * 60));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    if (blend > 0) {
      const rx = x - ax;
      const ry = y - ay;
      const r = Math.sqrt(rx * rx + ry * ry) || 1;
      const ux = rx / r;
      const uy = ry / r;
      const rt = ORBIT_R * (1 + ECC * Math.sin(LOBES * Math.atan2(ry, rx) + PRECESS * now));
      const w = ORBIT_OMEGA * blend;
      const dvx = -uy * w * rt + ux * ((rt - r) * SPRING);
      const dvy = ux * w * rt + uy * ((rt - r) * SPRING);
      const g = Math.min(1, GAIN * blend * h);
      vx += (dvx - vx) * g;
      vy += (dvy - vy) * g;
      const sp = Math.sqrt(vx * vx + vy * vy) || 1;
      const cl = Math.min(V_MAX, Math.max(V_MIN, sp)) / sp;
      vx *= cl;
      vy *= cl;
    }
    x += vx * h;
    y += vy * h;
    if (sink) trailRecord(sink, x, y, now);
  }
  return [x, y, vx, vy];
}

// Height of the pilot-wave field from every impact the bath still remembers.
function heightAt(x, y, t) {
  let h = 0;
  for (let i = 0; i < impacts.length; i++) {
    const im = impacts[i];
    const age = t - im.t;
    if (age < 0 || age > RING_LIFE) continue;
    const dx = x - im.x;
    const dy = y - im.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    h += Math.exp(-d / FIELD_DECAY) * Math.exp(-age / RING_TAU) * Math.cos(KW * d - OM * age);
  }
  return h;
}

function slopeAt(x, y, t) {
  const e = 8;
  const gx = (heightAt(x + e, y, t) - heightAt(x - e, y, t)) / (2 * e);
  const gy = (heightAt(x, y + e, t) - heightAt(x, y - e, t)) / (2 * e);
  return [gx, gy];
}

// Catch up on every landing that happened since the last frame, in order.
function advance(t) {
  while (t >= flight.t0 + flight.T) {
    const landT = flight.t0 + flight.T;
    const end = integrate(flight.x0, flight.y0, flight.vx0, flight.vy0, flight.blend, flight.T, landT, trail);
    const lx = end[0];
    const ly = end[1];
    impacts.push({ x: lx, y: ly, t: landT });
    path.push({ x: lx, y: ly, t: landT });
    if (impacts.length > 16) impacts.shift();
    bounces += 1;
    const s = slopeAt(lx, ly, landT);
    let vx = end[2] * KICK_DAMP - s[0] * KICK_SCALE;
    let vy = end[3] * KICK_DAMP - s[1] * KICK_SCALE;
    let blend = 0;
    if (bounces > LOCK_BOUNCE) {
      blend = Math.min(1, (bounces - LOCK_BOUNCE) / LOCK_RAMP);
      if (blend >= 1 && lockedAt === Infinity) lockedAt = landT;
    }
    const sp = Math.sqrt(vx * vx + vy * vy) || 1;
    const cl = Math.min(V_MAX, Math.max(V_MIN, sp)) / sp;
    flight = {
      x0: lx,
      y0: ly,
      vx0: vx * cl,
      vy0: vy * cl,
      t0: landT,
      T: bounces === 1 ? FIRST_FLIGHT : PERIOD,
      blend,
    };
  }
}

function render(t) {
  advance(t);
  const until = Math.max(0, Math.min(t - flight.t0, flight.T));
  const live = []; // the hop in flight, drawn from scratch each frame, never recorded
  integrate(flight.x0, flight.y0, flight.vx0, flight.vy0, flight.blend, until, flight.t0 + until, live);
  const end = live.length ? live[live.length - 1] : { x: flight.x0, y: flight.y0 };
  const px = end.x;
  const py = end.y;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bath, 0, 0, W, H);

  // Two slow slosh bands keep the calm bath alive before the walk starts.
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    const off = Math.sin(t * 0.12 + k * 2.4) * 70;
    const bandY = H * (0.28 + k * 0.44) + off;
    const gg = ctx.createLinearGradient(0, bandY, 0, bandY + 260);
    gg.addColorStop(0, 'rgba(120, 170, 220, 0)');
    gg.addColorStop(0.5, 'rgba(120, 170, 220, 0.05)');
    gg.addColorStop(1, 'rgba(120, 170, 220, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, W, H);
  }

  // Decaying rings: each impact keeps three crests that spread and fade. The memory fades
  // out by about 130 px from its landing, so the wave halo reaches about 300 px around
  // the action.
  for (let i = 0; i < impacts.length; i++) {
    const im = impacts[i];
    const age = t - im.t;
    if (age < 0 || age > RING_LIFE) continue;
    const base = 0.62 * Math.exp(-age / RING_TAU);
    for (let n = 0; n < 3; n++) {
      const r = RING_SPEED * age - n * WAVELEN;
      if (r < 3) break;
      if (r > Math.sqrt(W * W + H * H)) continue;
      let a = base * (n === 0 ? 1.25 : 1 - n * 0.28) * Math.min(1, r / 22);
      a *= 1 - smoothstep(60, 130, r);
      if (a < 0.02) continue;
      ctx.beginPath();
      ctx.arc(im.x, im.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(168, 212, 250, ' + a.toFixed(3) + ')';
      ctx.lineWidth = 3 - n * 0.6;
      ctx.stroke();
    }
  }

  // Bright flash at the newest contact.
  const last = impacts[impacts.length - 1];
  if (last) {
    const age = t - last.t;
    if (age >= 0 && age < 0.45) {
      ctx.beginPath();
      ctx.arc(last.x, last.y, 6 + age * 95, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(210, 236, 255, ' + (0.55 * (1 - age / 0.45)).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Dashed guide for the orbit the walk has locked onto: the mean circle of the woven
  // band, same anchor and radius the steering holds the trace to.
  if (lockedAt < t) {
    const ga = 0.28 * Math.min(1, (t - lockedAt) / 1.4);
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    ctx.arc(W * ORBIT_AT[0], H * ORBIT_AT[1], ORBIT_R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(190, 222, 250, ' + ga.toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The traced walk as a continuous line, older loops fading but never vanishing.
  // Butt caps: round caps on single segments overlap their neighbours, and the doubled alpha
  // reads as a row of beads in a still.
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  const drawWalk = (pts) => {
    for (let i = 1; i < pts.length; i++) {
      const p1 = pts[i];
      if (p1.t > t) continue;
      const a = Math.min(0.72, 0.26 + 0.46 * Math.exp(-(t - p1.t) / 2.2));
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = 'rgba(150, 198, 244, ' + a.toFixed(3) + ')';
      ctx.stroke();
    }
  };
  drawWalk(trail);
  drawWalk(live);
  ctx.lineCap = 'round';

  // A small dot at every landing, so the bounces stay countable.
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const a = Math.min(0.4, 0.1 + 0.32 * Math.exp(-(t - p.t) / 2.6));
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(190, 224, 250, ' + a.toFixed(3) + ')';
    ctx.fill();
  }

  // The droplet itself: biggest and brightest at contact, smaller at the apex.
  const phase = (t - flight.t0) / flight.T;
  const pulse = 0.86 + 0.5 * Math.exp(-((phase * 6.5) ** 2));
  const dsize = DROP_R * 2 * 1.9 * pulse;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(px + 3, py + 5, DROP_R * pulse * 0.9, DROP_R * pulse * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#020a16';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.drawImage(sprite, px - dsize / 2, py - dsize / 2, dsize, dsize);

  countEl.textContent = String(Math.min(999, bounces)).padStart(3, '0');
  statusEl.textContent = t < FIRST_LAND ? 'FALLING' : lockedAt < t ? 'ORBIT LOCKED' : 'PILOT WAVE';
}

let lastNow = null;
function frame(nowMs) {
  const t = nowMs / 1000;
  if (lastNow !== null && t < lastNow) lastNow = null; // clock went backwards: keep going
  lastNow = t;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
