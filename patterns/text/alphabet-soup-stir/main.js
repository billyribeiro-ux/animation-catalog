/**
 * Alphabet soup stir. Noodle letters drift on the broth; a spoon wades in, stirs a spiral
 * that drags them inward with fluid drag, then sweeps the centre so the six letters of the
 * word spring-raft into their posts. A reverse stir scatters everything again and the loop
 * restarts. The clock is offset by WARM_S so the page opens mid-herd, rafting on camera.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SIMMER'; // the word the noodles raft into
const DECOYS = 'ACDGHKLNOPQTUWXYZ'; // noodle alphabet minus the word's own letters
const N_DECOY = 22; // decoy noodles floating with the word
const LETTER_S = 30; // noodle glyph size in px at unit scale
const WARM_S = 3.4; // seconds into the loop when the page opens
const DRIFT_S = 0.7; // plain drifting before the spoon arrives
const ENTER_S = 0.6; // the spoon wades in from the right
const STIR_S = 2.3; // the herding spiral
const SWEEP_S = 1.0; // the centre sweep that assigns letters to posts
const HOLD_S = 2.2; // the word holds, rafted, steam curling
const SCATTER_S = 0.8; // the reverse stir that scatters everything
const EXIT_S = 0.9; // the spoon leaves; letters drift until the loop restarts
const HERD = 7; // how strongly the spoon's velocity drags noodles (fluid drag)
const SPRING_K = 30; // raft spring stiffness once a letter owns a post
const SPRING_D = 7.5; // raft spring damping; slightly underdamped for a playful jiggle
// ---------------------------------------------------------------------------------------------

const P1 = DRIFT_S;
const P2 = P1 + ENTER_S;
const P3 = P2 + STIR_S;
const P4 = P3 + SWEEP_S;
const P5 = P4 + HOLD_S;
const P6 = P5 + SCATTER_S;
const LOOP = P6 + EXIT_S;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 * t - 2) * (2 * t - 2) / 2);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const dial = document.querySelector('[data-dial]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 1;
let H = 1;
let u = 1;
let noodleFont = '';
const B = { cx: 0, cy: 0, R: 0 };

const letters = [];
for (let i = 0; i < WORD.length; i++) {
  letters.push({ ch: WORD[i], target: i, slot: null, x: 0, y: 0, vx: 0, vy: 0, a: rnd() * TAU, tint: i % 3 });
}
for (let i = 0; i < N_DECOY; i++) {
  letters.push({ ch: DECOYS[Math.floor(rnd() * DECOYS.length)], target: -1, slot: null, x: 0, y: 0, vx: 0, vy: 0, a: rnd() * TAU, tint: Math.floor(rnd() * 3) });
}
function scatterLetters() {
  for (const L of letters) {
    const ang = rnd() * TAU;
    const rad = (0.25 + rnd() * 0.6) * B.R;
    L.x = B.cx + Math.cos(ang) * rad;
    L.y = B.cy + Math.sin(ang) * rad * 0.92;
    L.vx = (rnd() - 0.5) * 40;
    L.vy = (rnd() - 0.5) * 40;
  }
}

const TINTS = ['#f6e8c4', '#f2dfae', '#eed7a0'];
const ripples = [];
let sAng = 0;
let lastRipple = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  noodleFont = `800 ${Math.round(LETTER_S * u)}px "Mona Sans Var", "Inter Var", sans-serif`;
  B.cx = W * 0.62;
  B.cy = H * 0.52;
  B.R = Math.min(W, H) * 0.36;
}

function spoonAt(t) {
  const { cx, cy, R } = B;
  if (t < P1) return null;
  if (t < P2) {
    const p = easeInOut((t - P1) / ENTER_S);
    return [lerp(cx + R * 2.1, cx + R * 0.72, p), cy];
  }
  if (t < P3) {
    const q = t - P2;
    const ang = q * 2.6 + 0.4;
    const rad = R * (0.66 - 0.36 * (q / STIR_S));
    return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.92];
  }
  if (t < P4) {
    const p = easeInOut((t - P3) / SWEEP_S);
    const qEnd = STIR_S;
    const ang = qEnd * 2.6 + 0.4;
    const rad = R * (0.66 - 0.36 * (qEnd / STIR_S));
    return [lerp(cx + Math.cos(ang) * rad, cx, p), lerp(cy + Math.sin(ang) * rad * 0.92, cy + R * 0.06, p)];
  }
  if (t < P5) return [cx + R * 0.8, cy + R * 0.52];
  if (t < P6) {
    const q = (t - P5) / SCATTER_S;
    const ang = q * 7;
    const rad = R * (0.3 + 0.4 * q);
    return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.9];
  }
  const p = easeInOut((t - P6) / EXIT_S);
  return [lerp(cx + R * 0.7, cx + R * 2.1, p), cy + R * 0.2];
}

function update(t, dt, time) {
  const sp = spoonAt(t);
  const prevSp = spoonAt(t - dt);
  const sv = sp && prevSp ? [(sp[0] - prevSp[0]) / dt, (sp[1] - prevSp[1]) / dt] : [0, 0];
  const speed = Math.hypot(sv[0], sv[1]);
  // broth ripples behind a fast spoon
  if (sp && speed > 70 && time - lastRipple > 0.07) {
    lastRipple = time;
    ripples.push({ x: sp[0], y: sp[1], age: 0 });
    if (ripples.length > 10) ripples.shift();
  }
  for (const r of ripples) r.age += dt;

  // which word letters own posts: assigned one by one during the sweep, none while scattered
  const idx = t >= P5 ? -1 : Math.floor((t - P3 - 0.08) / 0.13);
  const spacing = 44 * u;
  for (const L of letters) {
    L.slot = L.target >= 0 && L.target <= idx ? L.target : null;
    if (L.slot !== null) {
      const sxx = B.cx + (L.slot - (WORD.length - 1) / 2) * spacing;
      const syy = B.cy + 4 * u + Math.sin(time * 2.2 + L.slot) * 1.4 * u;
      L.vx += (sxx - L.x) * SPRING_K * dt;
      L.vy += (syy - L.y) * SPRING_K * dt;
      const damp = Math.exp(-SPRING_D * dt);
      L.vx *= damp;
      L.vy *= damp;
      L.a += (0 - L.a) * 6 * dt;
    } else {
      L.vx *= Math.exp(-1.9 * dt);
      L.vy *= Math.exp(-1.9 * dt);
      L.vx += Math.sin(L.y * 0.013 + time * 0.6 + L.target * 3) * 9 * u * dt;
      L.vy += Math.cos(L.x * 0.011 - time * 0.5) * 9 * u * dt;
      L.a += Math.sin(time * 0.8 + L.target) * 0.25 * dt;
      // scatter phase blows everything outward
      if (t >= P5 && t < P6) {
        const dx = L.x - B.cx;
        const dy = L.y - B.cy;
        const d = Math.hypot(dx, dy) || 1;
        L.vx += (dx / d) * 220 * dt + (-dy / d) * 120 * dt;
        L.vy += (dy / d) * 220 * dt + (dx / d) * 120 * dt;
      }
    }
    if (sp) {
      const dx = L.x - sp[0];
      const dy = L.y - sp[1];
      const d = Math.hypot(dx, dy);
      if (d < 80 * u) {
        const f = 1 - d / (80 * u);
        const mix = Math.min(1, HERD * dt) * f;
        L.vx += (sv[0] - L.vx) * mix;
        L.vy += (sv[1] - L.vy) * mix;
        const push = (f * 130 - (L.slot === null && t >= P2 && t < P4 ? 55 : 0)) * u * dt;
        if (d > 1) {
          L.vx += (dx / d) * push;
          L.vy += (dy / d) * push;
        }
      }
    }
    L.x += L.vx * dt;
    L.y += L.vy * dt;
    // keep noodles in the broth
    const dx = L.x - B.cx;
    const dy = L.y - B.cy;
    const rr = Math.hypot(dx, dy);
    if (rr > B.R * 0.93) {
      const nX = dx / (rr || 1);
      const nY = dy / (rr || 1);
      L.x = B.cx + nX * B.R * 0.93;
      L.y = B.cy + nY * B.R * 0.93;
      const vr = L.vx * nX + L.vy * nY;
      if (vr > 0) {
        L.vx -= nX * vr * 1.6;
        L.vy -= nY * vr * 1.6;
        L.vy += -nX * 20 * u * dt;
        L.vx += nY * 20 * u * dt;
      }
    }
  }
  // noodles nudge each other apart
  for (let i = 0; i < letters.length; i++) {
    for (let j = i + 1; j < letters.length; j++) {
      const A = letters[i];
      const C = letters[j];
      const dx = C.x - A.x;
      const dy = C.y - A.y;
      const min = 34 * u;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) {
        const f = ((min - d) / min) * 260 * u * dt;
        A.vx -= (dx / d) * f;
        A.vy -= (dy / d) * f;
        C.vx += (dx / d) * f;
        C.vy += (dy / d) * f;
      }
    }
  }
  return sp;
}

function drawBowl(time) {
  ctx.fillStyle = '#e6d8bc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 246, 224, 0.5)';
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 1.9, 0, TAU);
  ctx.fill();
  // bowl shadow
  ctx.fillStyle = 'rgba(96, 64, 26, 0.28)';
  ctx.beginPath();
  ctx.ellipse(B.cx + 10 * u, B.cy + 16 * u, B.R * 1.1, B.R * 1.05, 0, 0, TAU);
  ctx.fill();
  // ceramic ring
  ctx.fillStyle = '#f2ead9';
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 1.06, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 110, 60, 0.35)';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 1.02, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  // broth
  const g = ctx.createRadialGradient(B.cx - B.R * 0.25, B.cy - B.R * 0.25, B.R * 0.1, B.cx, B.cy, B.R * 0.96);
  g.addColorStop(0, '#e3aa52');
  g.addColorStop(0.6, '#c07d29');
  g.addColorStop(1, '#8d5316');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 0.94, 0, TAU);
  ctx.fill();
  // slow sheen on the surface
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.07)';
  ctx.lineWidth = 26 * u;
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 0.62, time * 0.15, time * 0.15 + 1.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 40, 10, 0.16)';
  ctx.lineWidth = 12 * u;
  ctx.beginPath();
  ctx.arc(B.cx, B.cy, B.R * 0.9, 0, TAU);
  ctx.stroke();
}

function drawLetters() {
  ctx.font = noodleFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const L of letters) {
    ctx.save();
    ctx.translate(L.x, L.y);
    ctx.rotate(L.a);
    ctx.fillStyle = 'rgba(96, 54, 12, 0.45)';
    ctx.fillText(L.ch, 2 * u, 3 * u);
    ctx.fillStyle = TINTS[L.tint];
    ctx.fillText(L.ch, 0, 0);
    ctx.restore();
  }
}

function drawSpoon(sp, dt, time) {
  if (!sp) return;
  const [x, y] = sp;
  const dirX = x - B.cx;
  const dirY = y - B.cy;
  const d = Math.hypot(dirX, dirY) || 1;
  const target = Math.atan2(dirY, dirX);
  let diff = target - sAng;
  while (diff > Math.PI) diff -= TAU;
  while (diff < -Math.PI) diff += TAU;
  sAng += diff * Math.min(1, 6 * dt);
  // shadow in the broth
  ctx.save();
  ctx.translate(x + 6 * u, y + 10 * u);
  ctx.rotate(sAng);
  ctx.fillStyle = 'rgba(70, 36, 6, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 32 * u, 24 * u, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // handle out toward the rim
  ctx.strokeStyle = '#a7abb4';
  ctx.lineWidth = 11 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(sAng) * 18 * u, y + Math.sin(sAng) * 18 * u);
  ctx.lineTo(x + Math.cos(sAng) * B.R * 1.3, y + Math.sin(sAng) * B.R * 1.3);
  ctx.stroke();
  ctx.strokeStyle = '#dde0e6';
  ctx.lineWidth = 4 * u;
  ctx.stroke();
  // bowl of the spoon
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sAng);
  ctx.fillStyle = '#c7cad1';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * u, 22 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8f949e';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24 * u, 16 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(201, 159, 88, 0.6)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 19 * u, 11 * u, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawRipples() {
  for (const r of ripples) {
    const a = Math.max(0, 0.22 * (1 - r.age / 0.9));
    if (a <= 0) continue;
    ctx.strokeStyle = `rgba(247, 230, 191, ${a})`;
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 12 * u + r.age * 110 * u, 0, TAU);
    ctx.stroke();
  }
}

function drawSteam(time) {
  ctx.lineCap = 'round';
  for (let j = 0; j < 5; j++) {
    const x0 = B.cx - B.R * 0.35 + j * B.R * 0.18;
    const y0 = B.cy - B.R * 0.35;
    const hgt = H * 0.34;
    ctx.beginPath();
    for (let s = 0; s <= 1.001; s += 0.1) {
      const x = x0 + Math.sin(s * 5 + time * 1.1 + j * 2.1) * 30 * u * s;
      const y = y0 - s * hgt;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(255, 252, 244, ${0.05 + 0.05 * (0.5 + 0.5 * Math.sin(time * 0.7 + j))})`;
    ctx.lineWidth = (13 - j * 1.5) * u;
    ctx.stroke();
  }
}

let lastNow = 0;
function frame(nowMs) {
  const time = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, time - lastNow));
  lastNow = time;
  const t = (time + WARM_S) % LOOP;
  drawBowl(time);
  const sp = update(t, dt, time);
  drawRipples();
  drawLetters();
  drawSpoon(sp, dt, time);
  drawSteam(time);
  const formed = t >= P4 && t < P5;
  const serving = 1 + Math.floor((time + WARM_S) / LOOP);
  dial.textContent = `BROTH 84°C · ${formed ? 'SIMMER SERVED' : 'STIRRING'} · SERVING ${serving}`;
  requestAnimationFrame(frame);
}

await Promise.all([document.fonts.load('800 40px "Mona Sans Var"'), document.fonts.ready]);
layout();
scatterLetters();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
