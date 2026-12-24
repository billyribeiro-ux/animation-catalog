/**
 * Acoustic levitation. A transducer bar hangs over a dark stage with a heap of foam beads
 * below it. Hovering powers the array: beads climb into the pressure nodes and sit there.
 * The pointer position maps the bar's tilt and the standing wave's phase, so a pass of the
 * pointer tilts the bar, sweeps the node grid sideways and sends the beads streaming to the
 * new seats. Each node holds a small cluster of beads in three raised tiers, and the readout
 * counts only nodes whose beads have actually arrived.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODES = 11; // node clusters under the bar; the readout counts clusters seated
const PER_NODE = 7; // beads hanging at each node, stacked in three raised tiers
const TIER_DYS = [50, 96, 142]; // px each tier hangs below the bar centre
const NODE_GAP = 46; // px between neighbouring nodes at unit scale
const TILT_GAIN = 0.45; // radians of bar tilt across the full pointer sweep
const PHASE_GAIN = 1.6; // radians of phase sweep across the full pointer sweep
const CHASE_V = 420; // px/s a levitated bead may close on its seat, so a sweeping grid drags a visible stream behind it
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, t) => {
  const x = clamp((t - a) / (b - a || 1e-6), 0, 1);
  return x * x * (3 - 2 * x);
};
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elDrive = document.querySelector('[data-drive]');
const elNodes = document.querySelector('[data-nodes]');
const elPhase = document.querySelector('[data-phase]');
const strip = document.querySelector('[data-strip]');
const ticks = [...strip.querySelectorAll('i')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const glow = document.createElement('canvas');
const gx = glow.getContext('2d');
glow.width = 256;
glow.height = 256;
{
  const g = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(124,92,240,0.6)');
  g.addColorStop(0.5, 'rgba(124,92,240,0.16)');
  g.addColorStop(1, 'rgba(124,92,240,0)');
  gx.fillStyle = g;
  gx.fillRect(0, 0, 256, 256);
}

const G = {};
let heapSlots = [];
let tones = [];

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function layout() {
  const w = Math.max(8, hero.clientWidth);
  const h = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width;
  bg.height = canvas.height;
  bgx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const u = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
  G.w = w;
  G.h = h;
  G.u = u;
  G.barCx = w * 0.6;
  G.barCy = h * 0.3;
  G.hw = clamp(w * 0.2, 170, 300); // bar half width
  G.barH = 52 * u;
  G.floorY = h * 0.88;
  G.heapCx = w * 0.62;
  G.r = 8.2 * u;

  // Heap: bottom row first; the last PER_NODE * NODES slots (the mound's top) are the beads
  // that lift into the node clusters.
  seed = 7;
  heapSlots = [];
  const rows = [23, 18, 13, 12, 12, 11, 10, 9, 8, 7, 5, 3];
  for (let r = 0; r < rows.length; r++) {
    for (let k = 0; k < rows[r]; k++) {
      heapSlots.push({
        x: G.heapCx + (k - (rows[r] - 1) / 2) * 17.2 * u + (rnd() - 0.5) * 4 * u,
        y: G.floorY - 9 * u - (rows.length - 1 - r) * 13.8 * u + (rnd() - 0.5) * 3 * u,
      });
    }
  }
  G.floorCount = heapSlots.length - NODES * PER_NODE;
  tones = [];
  for (let i = 0; i < heapSlots.length; i++) {
    tones.push(`hsl(46, 32%, ${Math.round(86 + (i * 37) % 9)}%)`);
  }
  // A re-layout while hovering (the viewport changing under us) must not teleport levitated
  // beads back into the heap: keep whatever positions the beads actually hold.
  const keep = P.live && flyers.length === NODES * PER_NODE ? flyers : null;
  flyers.length = 0;
  for (let j = 0; j < NODES; j++) {
    for (let m = 0; m < PER_NODE; m++) {
      const slot = heapSlots[G.floorCount + j * PER_NODE + m];
      const p = keep ? keep[j * PER_NODE + m] : slot;
      flyers.push({ x: p.x, y: p.y });
    }
  }

  paintStatic();
}

function paintStatic() {
  const { w, h, u, floorY, barCx, barCy } = G;
  const g = bgx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b0c12');
  g.addColorStop(1, '#08090d');
  bgx.fillStyle = g;
  bgx.fillRect(0, 0, w, h);
  // Faint standby halo behind the bar.
  const halo = bgx.createRadialGradient(barCx, barCy, 0, barCx, barCy, G.hw * 2.1);
  halo.addColorStop(0, 'rgba(124,92,240,0.07)');
  halo.addColorStop(1, 'rgba(124,92,240,0)');
  bgx.fillStyle = halo;
  bgx.fillRect(0, 0, w, h);
  // Stage floor.
  bgx.fillStyle = '#101219';
  bgx.fillRect(0, floorY, w, h - floorY);
  bgx.fillStyle = 'rgba(255,255,255,0.06)';
  bgx.fillRect(0, floorY, w, 1.4 * u);
  const sheen = bgx.createLinearGradient(0, floorY, 0, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  bgx.fillStyle = sheen;
  bgx.fillRect(0, floorY, w, h - floorY);
  // Heap shadow.
  bgx.fillStyle = 'rgba(0,0,0,0.5)';
  bgx.beginPath();
  bgx.ellipse(G.heapCx, floorY + 6 * u, 205 * u, 9 * u, 0, 0, Math.PI * 2);
  bgx.fill();
  // Vignette.
  const vig = bgx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  bgx.fillStyle = vig;
  bgx.fillRect(0, 0, w, h);
}

// --- Pointer state ------------------------------------------------------------------------------
const P = {
  live: false,
  liveAt: 0,
  px: 0.5,
  py: 0.5,
  tilt: 0,
  phi: 0,
  amp: 0,
  tiltT: 0,
  phiT: 0,
  ampT: 0,
};

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const now = performance.now();
  P.tiltT = (px / G.w - 0.5) * TILT_GAIN;
  P.phiT = (px / G.w - 0.5) * PHASE_GAIN;
  P.ampT = clamp(1 + (py / G.h - 0.5) * 2.4, 0.6, 1.6);
  if (!P.live) {
    P.live = true;
    P.liveAt = now;
  }
});

// Where each levitated bead stands right now; it chases its seat at a limited speed, so a
// sweeping grid always drags a visible stream behind it.
const flyers = [];

// Seat for bead m of node j under the given tilt and phase: each node hangs as a small
// cluster in three raised tiers below the bar, and the whole grid slides with the wave's
// phase and rotates with the bar's tilt.
function clusterPos(j, m, tiltV, phiV) {
  const { u, barCx, barCy } = G;
  const tier = m < 2 ? 0 : m < 4 ? 1 : 2;
  const inTier = tier === 2 ? m - 4 : m;
  const nIn = tier === 2 ? 3 : 2;
  const jx = (((j * 31 + m * 17) % 5) - 2) * 1.1 * u;
  const jy = (((j * 13 + m * 7) % 5) - 2) * 1.2 * u;
  const dx =
    (j - (NODES - 1) / 2) * NODE_GAP * u + phiV * 100 * u + (inTier - (nIn - 1) / 2) * 17 * u + jx;
  const dy = TIER_DYS[tier] * u + jy;
  const cos = Math.cos(tiltV);
  const sin = Math.sin(tiltV);
  return { x: barCx + dx * cos - dy * sin, y: barCy + dx * sin + dy * cos };
}

function bezY(from, to, st, u) {
  const cx = (from.x + to.x) / 2;
  const cy = Math.min(from.y, to.y) - 64 * u;
  const o = 1 - st;
  return {
    x: o * o * from.x + 2 * o * st * cx + st * st * to.x,
    y: o * o * from.y + 2 * o * st * cy + st * st * to.y,
  };
}

function drawBead(x, y, r, fill, rimA) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (rimA > 0.02) {
    ctx.strokeStyle = `rgba(196,181,253,${rimA})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r - 0.8, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function drawBar(now, liveA) {
  const { u, barCx, barCy, hw, barH } = G;
  // Suspension stem, rigid at the bar's centre.
  ctx.strokeStyle = '#262a33';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(barCx, 0);
  ctx.lineTo(barCx, barCy);
  ctx.stroke();
  ctx.save();
  ctx.translate(barCx, barCy);
  ctx.rotate(P.tilt);
  ctx.fillStyle = '#14171d';
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-hw, -barH / 2, hw * 2, barH, 7 * u);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(-hw + 10 * u, -barH / 2 + 4 * u);
  ctx.lineTo(hw - 10 * u, -barH / 2 + 4 * u);
  ctx.stroke();
  // Emitter cells along the face.
  const cells = 16;
  for (let k = 0; k < cells; k++) {
    const x = -hw + 24 * u + k * ((hw * 2 - 48 * u) / (cells - 1));
    ctx.fillStyle = '#232733';
    ctx.beginPath();
    ctx.roundRect(x - 11 * u, barH / 2 - 10 * u, 22 * u, 6 * u, 2 * u);
    ctx.fill();
    if (liveA > 0.02) {
      ctx.globalAlpha = liveA;
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.roundRect(x - 11 * u, barH / 2 - 10 * u, 22 * u, 6 * u, 2 * u);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // Status LED.
  ctx.beginPath();
  ctx.arc(-hw + 14 * u, -2 * u, 4 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3f4d';
  ctx.fill();
  if (liveA > 0.02) {
    ctx.globalAlpha = liveA;
    ctx.beginPath();
    ctx.arc(-hw + 14 * u, -2 * u, 9 * u, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(196,181,253,0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-hw + 14 * u, -2 * u, 4 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#c4b5fd';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Stencil on the bar face.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(150,160,185,0.8)';
  ctx.font = `600 ${Math.round(9.5 * u)}px ${MONO}`;
  ctx.fillText('ULTRASONIC ARRAY · 40 KHZ', 0, -7 * u);
  ctx.restore();
}

const setTxt = (el, str) => {
  if (el.__t !== str) {
    el.__t = str;
    el.textContent = str;
  }
};

let lastNow = performance.now();

function render(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  const k = 1 - Math.exp(-6 * dt);
  P.tilt += (P.tiltT - P.tilt) * k;
  P.phi += (P.phiT - P.phi) * k;
  P.amp += (P.ampT - P.amp) * k;

  const liveA = P.live ? ss(0, 0.3, now - P.liveAt) : 0;
  const { u, w, h, barCx, barCy, hw, floorY, r } = G;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bg, 0, 0, w, h);

  // Array glow, the lit front edge it casts on the floor, and the faint pressure bands
  // hanging between array and floor.
  if (liveA > 0.02) {
    ctx.globalAlpha = 0.5 * liveA * (0.55 + 0.45 * (P.amp / 1.6));
    ctx.drawImage(glow, barCx - hw * 1.6, barCy - hw * 1.15, hw * 3.2, hw * 3.2);
    ctx.globalAlpha = 1;
    const edge = ctx.createLinearGradient(0, floorY, 0, floorY + 6);
    edge.addColorStop(0, `rgba(167,139,250,${0.45 * liveA})`);
    edge.addColorStop(1, 'rgba(167,139,250,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(barCx - hw, floorY, hw * 2, 6);
    ctx.save();
    ctx.translate(barCx, barCy);
    ctx.rotate(P.tilt);
    const span = ((NODES - 1) / 2) * NODE_GAP * u + 70 * u;
    for (let t = 0; t < TIER_DYS.length; t++) {
      const by = TIER_DYS[t] * u;
      const band = ctx.createLinearGradient(0, by - 10 * u, 0, by + 10 * u);
      band.addColorStop(0, 'rgba(167,139,250,0)');
      band.addColorStop(0.5, `rgba(167,139,250,${0.15 * liveA})`);
      band.addColorStop(1, 'rgba(167,139,250,0)');
      ctx.fillStyle = band;
      ctx.fillRect(-span, by - 10 * u, span * 2, 20 * u);
    }
    ctx.restore();
  }

  // Heap on the floor, minus the beads that have lifted into the nodes.
  const heapCount = P.live ? G.floorCount : heapSlots.length;
  for (let i = 0; i < heapCount; i++) {
    const p = heapSlots[i];
    drawBead(p.x, p.y, r * 0.96, tones[i], 0);
  }

  // Levitated beads: each lifts from the heap, then chases its seat in a node cluster at a
  // limited speed, so a sweeping grid always drags a visible stream with ghost trails until
  // every cluster is seated again.
  let seated = 0;
  for (let j = 0; j < NODES; j++) {
    let nodeSeated = true;
    for (let m = 0; m < PER_NODE; m++) {
      const li = j * PER_NODE + m;
      const slot = heapSlots[G.floorCount + li];
      const f = flyers[li];
      const seat = clusterPos(j, m, P.tilt, P.phi);
      seat.y += Math.sin(now * 0.0021 + j * 0.9 + m * 0.55) * 2.8 * u * P.amp;
      const t0 = P.liveAt + 10 + li * 1.2;
      if (!P.live || now < t0) {
        f.x = slot.x;
        f.y = slot.y;
        nodeSeated = false;
      } else {
        const st = ss(0, 0.15, (now - t0) / 1000);
        if (st < 1) {
          const p = bezY(slot, seat, st, u);
          f.x = p.x;
          f.y = p.y;
          nodeSeated = false;
        } else {
          const dx = seat.x - f.x;
          const dy = seat.y - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5) {
            const step = Math.min(dist, CHASE_V * dt * (0.55 + 0.45 * Math.min(1, dist / 50)));
            if (dist > 12 && step / dt > 45) {
              drawBead(f.x - (dx / dist) * 13, f.y - (dy / dist) * 13, r * 0.88, 'rgba(242,239,230,0.35)', 0);
              drawBead(f.x - (dx / dist) * 27, f.y - (dy / dist) * 27, r * 0.8, 'rgba(242,239,230,0.16)', 0);
            }
            f.x += (dx / dist) * step;
            f.y += (dy / dist) * step;
          }
          if (dist > 4) nodeSeated = false;
        }
      }
      drawBead(f.x, f.y, r, '#f2efe6', 0.9 * liveA);
    }
    if (P.live && nodeSeated) seated++;
  }
  const streaming = P.live ? NODES - seated : 0;

  drawBar(now, liveA);

  // Readouts, all derived from the same state as the drawing.
  setTxt(elDrive, `${Math.round(P.amp * 70)} %`);
  setTxt(elNodes, !P.live ? 'STANDBY'
    : streaming > 0 ? `${seated}/${NODES} STREAMING` : `${seated}/${NODES} SEATED`);
  setTxt(elPhase, `${P.phi >= 0 ? '+' : '-'}${Math.abs(P.phi).toFixed(2)} rad`);
  const liveTicks = liveA > 0.4;
  for (let i = 0; i < NODES; i++) {
    const tx = `translateX(${((i - (NODES - 1) / 2) * 17 + P.phi * 26).toFixed(1)}px)`;
    if (ticks[i].__t !== tx) {
      ticks[i].__t = tx;
      ticks[i].style.transform = tx;
    }
    const cls = liveTicks ? 'on' : '';
    if (ticks[i].__c !== cls) {
      ticks[i].__c = cls;
      ticks[i].className = cls;
    }
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
