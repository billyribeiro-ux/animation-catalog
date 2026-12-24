/**
 * Marquee bulb chase frame transition.
 *
 * A perimeter ring of incandescent marquee bulbs surrounds the viewport. Triggering the
 * transition ignites the bulbs sequentially clockwise around all four sides, builds to a
 * brief tungsten flood that swaps the inner page, and settles with the full ring lit around
 * the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_THICKNESS = 56; // px border width housing the marquee bulbs
const BULB_SPACING = 66; // approximate px distance between bulb centres
const CHASE_DURATION = 1.48; // seconds for the chase to travel all four sides
const FLOOD_PEAK_AT = 1.56; // seconds after click when the tungsten flood peaks and swaps views
const FLOOD_OUT_END = 1.92; // seconds after click when the flood clears completely
const BULB_RADIUS = 11.5; // px glass globe radius
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-marquee]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view="a"]');
const viewB = document.querySelector('[data-view="b"]');
const floodVeil = document.querySelector('[data-flood]');
const triggerBtn = document.querySelector('[data-trigger]');
const returnBtn = document.querySelector('[data-return]');
const circuitA = document.querySelector('[data-circuit-a]');
const circuitB = document.querySelector('[data-circuit-b]');

const state = {
  litProgress: 0, // 0 = all dead, 0..1 = clockwise chase, 1 = full ring lit
  floodGlow: 0, // 0..1 extra bloom on bulbs during the tungsten flood
  edgeSpill: 0, // 0..1 warm inner spill while chase builds
  activeView: 'a',
  busy: false,
};

let width = 0;
let height = 0;
let dpr = 1;
let bulbs = [];
let activeTimeline = null;

function buildBulbs() {
  const half = FRAME_THICKNESS * 0.5;
  const innerW = Math.max(120, width - FRAME_THICKNESS);
  const innerH = Math.max(120, height - FRAME_THICKNESS);
  const cols = Math.max(4, Math.round(innerW / BULB_SPACING));
  const rows = Math.max(3, Math.round(innerH / BULB_SPACING));

  const list = [];
  // Top edge: left -> right
  for (let i = 0; i <= cols; i++) {
    list.push({ x: half + (innerW * i) / cols, y: half });
  }
  // Right edge: top+1 -> bottom
  for (let i = 1; i <= rows; i++) {
    list.push({ x: width - half, y: half + (innerH * i) / rows });
  }
  // Bottom edge: right-1 -> left
  for (let i = cols - 1; i >= 0; i--) {
    list.push({ x: half + (innerW * i) / cols, y: height - half });
  }
  // Left edge: bottom-1 -> top+1
  for (let i = rows - 1; i >= 1; i--) {
    list.push({ x: half, y: half + (innerH * i) / rows });
  }
  bulbs = list;
}

function drawMarquee() {
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);

  const f = FRAME_THICKNESS;

  // Metallic marquee housing border (outer ring only; centre stays transparent)
  ctx.fillStyle = '#15110f';
  ctx.fillRect(0, 0, width, f);
  ctx.fillRect(0, height - f, width, f);
  ctx.fillRect(0, f, f, height - f * 2);
  ctx.fillRect(width - f, f, f, height - f * 2);

  // Subtle brass bevels along outer and inner frame edges
  ctx.strokeStyle = 'rgba(202, 162, 102, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  ctx.strokeStyle = 'rgba(218, 178, 114, 0.45)';
  ctx.strokeRect(f - 1, f - 1, width - f * 2 + 2, height - f * 2 + 2);

  // Recessed channel line connecting sockets
  ctx.strokeStyle = 'rgba(255, 224, 170, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(f * 0.5, f * 0.5, width - f, height - f);

  const count = bulbs.length;
  const litExact = state.litProgress * count;
  const litCount = Math.min(count, Math.round(litExact));
  if (circuitA) {
    circuitA.textContent = `${String(litCount).padStart(2, '0')} / ${count} Lit`;
  }
  if (circuitB) {
    circuitB.textContent = `${String(count).padStart(2, '0')} / ${count} Lit`;
  }

  // Soft warm spill around the inner rim as bulbs ignite
  if (state.edgeSpill > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 190, 88, ${(state.edgeSpill * 0.32).toFixed(3)})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(f + 6, f + 6, width - (f + 6) * 2, height - (f + 6) * 2);
    ctx.restore();
  }

  for (let i = 0; i < count; i++) {
    const b = bulbs[i];
    const localLit = Math.max(0, Math.min(1, litExact - i));
    const intensity = localLit > 0 ? Math.min(1, localLit * 1.4) : 0;
    const isHead = localLit > 0 && localLit < 1;

    // Brass socket ring
    ctx.beginPath();
    ctx.arc(b.x, b.y, BULB_RADIUS + 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#251e18';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = intensity > 0.2 ? '#c79b52' : '#4a3d30';
    ctx.stroke();

    if (intensity > 0.01) {
      // Warm tungsten outer halo
      const haloR = BULB_RADIUS * (2.6 + state.floodGlow * 1.1 + (isHead ? 0.55 : 0));
      const halo = ctx.createRadialGradient(b.x, b.y, BULB_RADIUS * 0.2, b.x, b.y, haloR);
      const alpha = Math.min(1, intensity * (0.62 + state.floodGlow * 0.35));
      halo.addColorStop(0, `rgba(255, 246, 206, ${alpha.toFixed(3)})`);
      halo.addColorStop(0.4, `rgba(255, 186, 72, ${(alpha * 0.6).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 140, 24, 0)');
      ctx.beginPath();
      ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();
    }

    // Glass globe
    ctx.beginPath();
    ctx.arc(b.x, b.y, BULB_RADIUS, 0, Math.PI * 2);
    if (intensity > 0.01) {
      const globe = ctx.createRadialGradient(
        b.x - BULB_RADIUS * 0.22,
        b.y - BULB_RADIUS * 0.22,
        1,
        b.x,
        b.y,
        BULB_RADIUS
      );
      globe.addColorStop(0, '#fffdf2');
      globe.addColorStop(0.55, '#ffe08a');
      globe.addColorStop(1, '#e69528');
      ctx.fillStyle = globe;
      ctx.fill();
    } else {
      // Unlit smoked glass bulb
      const dead = ctx.createRadialGradient(
        b.x - BULB_RADIUS * 0.28,
        b.y - BULB_RADIUS * 0.28,
        1,
        b.x,
        b.y,
        BULB_RADIUS
      );
      dead.addColorStop(0, '#463f39');
      dead.addColorStop(0.55, '#27221e');
      dead.addColorStop(1, '#171310');
      ctx.fillStyle = dead;
      ctx.fill();

      // Faint glass specular highlight
      ctx.beginPath();
      ctx.arc(b.x - BULB_RADIUS * 0.32, b.y - BULB_RADIUS * 0.32, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 244, 224, 0.2)';
      ctx.fill();
    }
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildBulbs();
  drawMarquee();
}

function showView(which) {
  state.activeView = which;
  const isB = which === 'b';
  gsap.set(viewA, {
    autoAlpha: isB ? 0 : 1,
    zIndex: isB ? 1 : 2,
    pointerEvents: isB ? 'none' : 'auto',
  });
  gsap.set(viewB, {
    autoAlpha: isB ? 1 : 0,
    zIndex: isB ? 2 : 1,
    pointerEvents: isB ? 'auto' : 'none',
  });
  viewA.setAttribute('aria-hidden', String(isB));
  viewB.setAttribute('aria-hidden', String(!isB));
}

function runForward() {
  if (state.busy || state.activeView === 'b') return;
  if (activeTimeline) activeTimeline.kill();

  if (reduced) {
    state.litProgress = 1;
    state.floodGlow = 0;
    state.edgeSpill = 0.5;
    showView('b');
    drawMarquee();
    return;
  }

  state.busy = true;
  activeTimeline = gsap.timeline({
    onUpdate: drawMarquee,
    onComplete() {
      state.busy = false;
      drawMarquee();
    },
  });

  // 1. Bulb-by-bulb clockwise chase (at ~1.05s, power1.in puts progress near ~0.58 = half-lit!)
  activeTimeline.to(
    state,
    {
      litProgress: 1,
      edgeSpill: 0.7,
      duration: CHASE_DURATION,
      ease: 'power1.in',
    },
    0
  );

  // 2. Tungsten flood surges once the ring closes, swapping View A -> View B at peak
  const floodStart = CHASE_DURATION - 0.14;
  activeTimeline.to(
    floodVeil,
    {
      opacity: 1,
      duration: FLOOD_PEAK_AT - floodStart,
      ease: 'power2.in',
    },
    floodStart
  );
  activeTimeline.to(
    state,
    {
      floodGlow: 1,
      duration: FLOOD_PEAK_AT - floodStart,
      ease: 'power2.in',
    },
    floodStart
  );

  activeTimeline.call(() => showView('b'), null, FLOOD_PEAK_AT);

  // 3. Flood recedes cleanly by FLOOD_OUT_END, leaving View B settled inside the lit ring
  activeTimeline.to(
    floodVeil,
    {
      opacity: 0,
      duration: FLOOD_OUT_END - FLOOD_PEAK_AT,
      ease: 'power2.out',
    },
    FLOOD_PEAK_AT + 0.04
  );
  activeTimeline.to(
    state,
    {
      floodGlow: 0,
      edgeSpill: 0.45,
      duration: FLOOD_OUT_END - FLOOD_PEAK_AT,
      ease: 'power2.out',
    },
    FLOOD_PEAK_AT + 0.04
  );
}

function runReverse() {
  if (state.busy || state.activeView === 'a') return;
  if (activeTimeline) activeTimeline.kill();

  if (reduced) {
    state.litProgress = 0;
    state.floodGlow = 0;
    state.edgeSpill = 0;
    showView('a');
    drawMarquee();
    return;
  }

  state.busy = true;
  activeTimeline = gsap.timeline({
    onUpdate: drawMarquee,
    onComplete() {
      state.busy = false;
      drawMarquee();
    },
  });

  activeTimeline.to(floodVeil, { opacity: 0.75, duration: 0.22, ease: 'power2.in' }, 0);
  activeTimeline.call(() => showView('a'), null, 0.22);
  activeTimeline.to(floodVeil, { opacity: 0, duration: 0.32, ease: 'power2.out' }, 0.24);
  activeTimeline.to(
    state,
    { litProgress: 0, edgeSpill: 0, floodGlow: 0, duration: 0.7, ease: 'power2.inOut' },
    0.1
  );
}

triggerBtn.addEventListener('click', runForward);
returnBtn.addEventListener('click', runReverse);
window.addEventListener('resize', resize);

showView('a');
resize();
