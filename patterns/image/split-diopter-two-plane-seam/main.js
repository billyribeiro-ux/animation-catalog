/**
 * Split diopter. A painted night harbour is composited from a far plate (headland,
 * lighthouse, water) and a near plate (mooring post, lantern, reeds), each pre-blurred once
 * so the per-frame work is only clipping. Scroll mounts the half lens: a hard seam sweeps in
 * from the right edge — the far headland sharpens left of it while the lantern stays crisp
 * right of it — then glides to rest between the two depths with a shimmering glass glint,
 * and focus brackets lock onto both subjects. A teal grade and vignette do the cinema.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ENGAGE = [0.16, 0.55]; // progress span: the seam sweeps in from the right edge
const GLIDE = [0.55, 0.86]; // progress span: the seam glides to its final position
const SEAM_IN = 1.06; // seam start, off the right edge
const SEAM_MID = 0.56; // seam when the split first reads
const SEAM_FINAL = 0.46; // resting seam, between the two depths
const FAR_BLUR = 10; // px of blur on the far plate while focused near
const NEAR_BLUR = 10; // px of blur on the near plate where the diopter is not
const BRACKETS = 0.6; // progress from which the focus brackets lock on
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tcEl = document.querySelector('[data-tc]');
const diopterEl = document.querySelector('[data-diopter]');
const seamEl = document.querySelector('[data-seam]');
const bothEl = document.querySelector('[data-both]');
const tagFarEl = document.querySelector('[data-tagfar]');
const tagNearEl = document.querySelector('[data-tagnear]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let farC, farBlurC, nearC, nearBlurC;
let LAMP = { x: 0, y: 0 };
let LANTERN = { x: 0, y: 0 };
let LH_BOX = { x0: 0, y0: 0, x1: 0, y1: 0 };
let LA_BOX = { x0: 0, y0: 0, x1: 0, y1: 0 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};

function progress() {
  const doc = document.documentElement;
  return clamp(window.scrollY / Math.max(1, doc.scrollHeight - window.innerHeight));
}

function seamAt(p) {
  if (p < ENGAGE[0]) return SEAM_IN;
  if (p <= ENGAGE[1]) return lerp(SEAM_IN, SEAM_MID, smooth((p - ENGAGE[0]) / (ENGAGE[1] - ENGAGE[0])));
  if (p <= GLIDE[1]) return lerp(SEAM_MID, SEAM_FINAL, smooth((p - GLIDE[0]) / (GLIDE[1] - GLIDE[0])));
  return SEAM_FINAL;
}

function layer() {
  const off = document.createElement('canvas');
  off.width = Math.max(2, Math.round(W));
  off.height = Math.max(2, Math.round(H));
  return off;
}

function blurred(src, px) {
  const off = layer();
  const c = off.getContext('2d');
  c.filter = `blur(${px}px)`;
  c.drawImage(src, 0, 0);
  return off;
}

function buildFar() {
  farC = layer();
  const c = farC.getContext('2d');
  const hz = H * 0.545;
  const sky = c.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#081721');
  sky.addColorStop(1, '#0e2c3a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, hz + 2);

  let s = 4451;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 130; i++) {
    c.globalAlpha = 0.3 + rnd() * 0.62;
    c.fillStyle = '#d5e8ea';
    c.beginPath();
    c.arc(rnd() * W, rnd() * hz * 0.82, 0.7 + rnd() * 1.6, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // moon
  const mg = c.createRadialGradient(W * 0.8, H * 0.14, 4, W * 0.8, H * 0.14, 78);
  mg.addColorStop(0, 'rgba(216,232,230,0.6)');
  mg.addColorStop(1, 'rgba(216,232,230,0)');
  c.fillStyle = mg;
  c.beginPath();
  c.arc(W * 0.8, H * 0.14, 78, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#d8e6e4';
  c.beginPath();
  c.arc(W * 0.8, H * 0.14, 24, 0, Math.PI * 2);
  c.fill();

  // far shore
  c.fillStyle = '#0b2230';
  c.beginPath();
  c.moveTo(0, H * 0.5);
  c.lineTo(W * 0.12, H * 0.515);
  c.lineTo(W * 0.3, H * 0.5);
  c.lineTo(W * 0.5, H * 0.525);
  c.lineTo(W * 0.72, H * 0.512);
  c.lineTo(W, H * 0.53);
  c.lineTo(W, hz + 14);
  c.lineTo(0, hz + 14);
  c.closePath();
  c.fill();
  // near headland, left
  c.fillStyle = '#081a26';
  c.beginPath();
  c.moveTo(0, H * 0.52);
  c.lineTo(W * 0.16, H * 0.498);
  c.lineTo(W * 0.34, H * 0.53);
  c.lineTo(W * 0.44, hz + 6);
  c.lineTo(W * 0.3, hz + 14);
  c.lineTo(0, hz + 14);
  c.closePath();
  c.fill();

  // town lights on the far shore
  for (let i = 0; i < 9; i++) {
    c.globalAlpha = 0.5 + rnd() * 0.4;
    c.fillStyle = '#ffc98a';
    c.beginPath();
    c.arc(W * (0.42 + rnd() * 0.5), H * (0.515 + rnd() * 0.014), 1.3, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // the lighthouse, right of the copy panel and left of the resting seam
  const bx = W * 0.4;
  const base = H * 0.545;
  const top = H * 0.368;
  c.fillStyle = '#b9c9c6';
  c.beginPath();
  c.moveTo(bx - 15, base);
  c.lineTo(bx - 10, top);
  c.lineTo(bx + 10, top);
  c.lineTo(bx + 15, base);
  c.closePath();
  c.fill();
  c.fillStyle = '#31494e';
  c.fillRect(bx - 13, base - (base - top) * 0.32, 26, 7);
  c.fillRect(bx - 11.5, base - (base - top) * 0.66, 23, 7);
  c.fillStyle = '#22343a';
  c.fillRect(bx - 12, top - 12, 24, 13);
  c.fillStyle = '#ffd9a0';
  c.beginPath();
  c.arc(bx, top - 5.5, 4.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#31494e';
  c.beginPath();
  c.moveTo(bx - 13, top - 12);
  c.lineTo(bx, top - 24);
  c.lineTo(bx + 13, top - 12);
  c.closePath();
  c.fill();
  LAMP = { x: bx, y: top - 5.5 };

  // water
  const water = c.createLinearGradient(0, hz, 0, H);
  water.addColorStop(0, '#113342');
  water.addColorStop(1, '#06141c');
  c.fillStyle = water;
  c.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 46; i++) {
    const y = hz + 8 + rnd() * (H - hz - 12);
    c.globalAlpha = 0.06 + rnd() * 0.11;
    c.strokeStyle = '#9fd8d4';
    c.lineWidth = 1;
    const x = rnd() * W;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 30 + rnd() * 130, y);
    c.stroke();
  }
  c.globalAlpha = 1;
  // warm reflections under the lamp and the moon
  for (let i = 0; i < 10; i++) {
    const y = hz + 6 + i * (H - hz) * 0.09;
    c.globalAlpha = 0.22 - i * 0.016;
    c.fillStyle = '#ffce8e';
    c.fillRect(bx - 4 + Math.sin(i * 2.2) * 6, y, 8, 5);
  }
  for (let i = 0; i < 8; i++) {
    const y = hz + 6 + i * (H - hz) * 0.1;
    c.globalAlpha = 0.09 - i * 0.008;
    c.fillStyle = '#cfe6e2';
    c.fillRect(W * 0.8 - 12 + Math.sin(i * 1.7) * 10, y, 24, 4);
  }
  c.globalAlpha = 1;
}

function buildNear() {
  nearC = layer();
  const c = nearC.getContext('2d');

  // reeds, bottom left — they sit left of the seam and go soft with the far zone
  c.strokeStyle = '#0e1a22';
  c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = W * (0.055 + i * 0.017);
    const top = H * (0.74 + (i % 3) * 0.025);
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(x, H + 4);
    c.quadraticCurveTo(x - 12, H * 0.88, x - 20 + Math.sin(i * 2.1) * 8, top);
    c.stroke();
  }

  // mooring post
  const cx = W * 0.74;
  const topY = H * 0.3;
  const post = c.createLinearGradient(cx - 16, 0, cx + 16, 0);
  post.addColorStop(0, '#241a10');
  post.addColorStop(0.42, '#17110a');
  post.addColorStop(1, '#0e0a06');
  c.fillStyle = post;
  c.beginPath();
  c.moveTo(cx - 12, topY);
  c.lineTo(cx + 12, topY);
  c.lineTo(cx + 16, H);
  c.lineTo(cx - 16, H);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(90, 64, 38, 0.5)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(cx - 11, topY + 4);
  c.lineTo(cx - 14, H - 4);
  c.stroke();
  c.fillStyle = '#241a10';
  c.beginPath();
  c.ellipse(cx, topY, 13, 5, 0, 0, Math.PI * 2);
  c.fill();

  // rope coil
  for (let i = 0; i < 5; i++) {
    const y = H * 0.6 + i * 9;
    c.strokeStyle = 'rgba(90, 61, 34, 0.95)';
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(cx, y, 26, 8, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(140, 100, 56, 0.7)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(cx, y - 1.5, 26, 8, 0, Math.PI * 1.05, Math.PI * 1.8);
    c.stroke();
  }

  // ripple at the base
  c.strokeStyle = 'rgba(159, 216, 212, 0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(cx, H - 8, 46, 6, 0, 0, Math.PI * 2);
  c.stroke();

  // bracket arm and hanging lantern
  const armY = H * 0.4;
  const lx = cx - 105;
  c.fillStyle = '#1a120a';
  c.fillRect(lx, armY, 108, 8);
  c.strokeStyle = '#1a120a';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(cx - 52, armY + 8);
  c.lineTo(cx - 8, armY + 36);
  c.stroke();
  c.strokeStyle = '#14100a';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(lx, armY + 6);
  c.lineTo(lx, armY + 18);
  c.stroke();
  const ty = armY + 18;
  c.fillStyle = '#1c140c';
  c.beginPath();
  c.moveTo(lx - 16, ty + 10);
  c.lineTo(lx - 9, ty);
  c.lineTo(lx + 9, ty);
  c.lineTo(lx + 16, ty + 10);
  c.closePath();
  c.fill();
  const glass2 = c.createRadialGradient(lx, ty + 40, 4, lx, ty + 40, 34);
  glass2.addColorStop(0, '#fff3d2');
  glass2.addColorStop(0.45, '#ffcf8e');
  glass2.addColorStop(1, '#d98f4e');
  c.fillStyle = glass2;
  c.beginPath();
  c.roundRect(lx - 17, ty + 10, 34, 62, 5);
  c.fill();
  c.strokeStyle = 'rgba(28, 20, 12, 0.85)';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(lx - 17, ty + 10, 34, 62, 5);
  c.stroke();
  c.beginPath();
  c.moveTo(lx, ty + 12);
  c.lineTo(lx, ty + 70);
  c.stroke();
  c.fillStyle = '#1c140c';
  c.fillRect(lx - 19, ty + 72, 38, 5);
  c.strokeStyle = '#1c140c';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(lx, ty + 82, 6, 0, Math.PI);
  c.stroke();
  LANTERN = { x: lx, y: ty + 41 };
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildFar();
  buildNear();
  farBlurC = blurred(farC, FAR_BLUR);
  nearBlurC = blurred(nearC, NEAR_BLUR);
  LH_BOX = { x0: W * 0.4 - 42, y0: H * 0.3, x1: W * 0.4 + 42, y1: H * 0.57 };
  LA_BOX = {
    x0: LANTERN.x - 46,
    y0: H * 0.415,
    x1: LANTERN.x + 46,
    y1: H * 0.525,
  };
  // the subject tags sit just outside their brackets, their ticks landing on the bracket edge
  const fw = tagFarEl.offsetWidth;
  tagFarEl.style.left = `${Math.round(LH_BOX.x0 - fw - 30)}px`;
  tagFarEl.style.top = `${Math.round(LH_BOX.y0 - 10)}px`;
  const nw = tagNearEl.offsetWidth;
  tagNearEl.style.left = `${Math.round(LA_BOX.x1 + 30)}px`;
  tagNearEl.style.top = `${Math.round(LA_BOX.y0 - 10)}px`;
}

function beam(t) {
  ctx.save();
  ctx.translate(LAMP.x, LAMP.y);
  const ang = t * 0.16;
  for (const dir of [ang, ang + Math.PI]) {
    ctx.save();
    ctx.rotate(dir);
    const len = W * 0.62;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, 'rgba(255, 226, 170, 0.28)');
    g.addColorStop(1, 'rgba(255, 226, 170, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, -16);
    ctx.lineTo(len, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  halo.addColorStop(0, `rgba(255, 214, 150, ${0.5 + 0.12 * Math.sin(t * 2.4)})`);
  halo.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function seamGlint(sx, p, t) {
  const engaging = p < GLIDE[0] + 0.05;
  const width = engaging ? 26 : 10;
  const a = (engaging ? 0.5 : 0.26) * (0.8 + 0.2 * Math.sin(t * 6.3));
  const grad = ctx.createLinearGradient(sx - width, 0, sx + width, 0);
  grad.addColorStop(0, 'rgba(214, 244, 246, 0)');
  grad.addColorStop(0.5, `rgba(214, 244, 246, ${a})`);
  grad.addColorStop(1, 'rgba(214, 244, 246, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(sx - width, 0, width * 2, H);
  ctx.strokeStyle = `rgba(230, 248, 250, ${Math.min(0.9, a + 0.25)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = 0; y <= H; y += 14) {
    const x = sx + Math.sin(y * 0.02 + t * 2.2) * (engaging ? 2.6 : 1.4);
    if (y === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function brackets(box, alpha) {
  const L = 16;
  ctx.strokeStyle = `rgba(216, 240, 240, ${0.9 * alpha})`;
  ctx.lineWidth = 2;
  [
    [box.x0, box.y0, 1, 1],
    [box.x1, box.y0, -1, 1],
    [box.x0, box.y1, 1, -1],
    [box.x1, box.y1, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * L);
    ctx.stroke();
  });
}

function tc(t) {
  const pad = (v) => String(v).padStart(2, '0');
  const f = Math.floor(t * 24) % 24;
  const s = Math.floor(t) % 60;
  const m = Math.floor(t / 60) % 60;
  return `00:${pad(m)}:${pad(s)}:${pad(f)}`;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const p = progress();
  const seamF = seamAt(p);
  const sx = seamF * W;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(farBlurC, 0, 0, W, H);
  if (seamF < 0.995) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, sx, H);
    ctx.clip();
    ctx.drawImage(farC, 0, 0, W, H);
    ctx.restore();
    ctx.drawImage(nearBlurC, 0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, 0, W - sx, H);
    ctx.clip();
    ctx.drawImage(nearC, 0, 0, W, H);
    ctx.restore();
  } else {
    ctx.drawImage(nearC, 0, 0, W, H);
  }

  beam(t);
  const pulse = 0.55 + 0.12 * Math.sin(t * 2.1);
  const g = ctx.createRadialGradient(LANTERN.x, LANTERN.y, 4, LANTERN.x, LANTERN.y, 130);
  g.addColorStop(0, `rgba(255, 196, 120, ${0.5 * pulse})`);
  g.addColorStop(1, 'rgba(255, 196, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(LANTERN.x - 130, LANTERN.y - 130, 260, 260);

  if (seamF < 0.995) seamGlint(sx, p, t);

  const ba = clamp((p - BRACKETS) / 0.1);
  if (ba > 0) {
    brackets(LH_BOX, ba);
    brackets(LA_BOX, ba);
  }

  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(15, 62, 76, 0.32)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(
    W / 2,
    H * 0.46,
    Math.min(W, H) * 0.35,
    W / 2,
    H * 0.5,
    Math.max(W, H) * 0.75,
  );
  v.addColorStop(0, 'rgba(3, 9, 13, 0)');
  v.addColorStop(1, 'rgba(3, 9, 13, 0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  tcEl.textContent = tc(t);
  diopterEl.classList.toggle('on', p > ENGAGE[0]);
  const seamOn = p > ENGAGE[0] + 0.04;
  seamEl.classList.toggle('on', seamOn);
  if (seamOn) seamEl.textContent = `SEAM ${String(Math.round(seamF * 100)).padStart(3, '0')}%`;
  bothEl.classList.toggle('on', p > GLIDE[1]);
  tagFarEl.classList.toggle('on', ba > 0.5);
  tagNearEl.classList.toggle('on', ba > 0.5);
}

function frameLoop(now) {
  render(now);
  requestAnimationFrame(frameLoop);
}

layout();
render(performance.now());
requestAnimationFrame(frameLoop);
window.addEventListener('resize', layout);
