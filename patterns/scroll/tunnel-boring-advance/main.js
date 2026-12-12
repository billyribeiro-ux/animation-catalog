/**
 * Tunnel boring machine in side cutaway. Scroll advances the drive: the cutterhead turns
 * against the rock face, segment rings erect one by one behind the shield, spoil cars roll
 * out along the bench, and the tram on the surface keeps its timetable. The machine travels
 * rightward while the tunnel behind it grows into a long garter of lit rings. Pure function
 * of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RING_GAP = 60;      // px between erecting rings
const SHIELD_LEN = 240;   // shield length in px
const TURNS = 9;          // cutterhead revolutions over the full scroll
const ADVANCE_M = 12.8;   // metres bored at full scroll, for the readout
const ERECTOR = [0.36, 0.72]; // progress window in which the erector places a segment
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ringsEl = document.querySelector('[data-rings]');
const advEl = document.querySelector('[data-adv]');
const barEl = document.querySelector('[data-bar]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2;

function draw(p) {
  const W = window.innerWidth, H = window.innerHeight;
  const surfH = H * 0.17;
  const roadY = surfH * 0.72;
  const cy = H * 0.37;
  const Rt = H * 0.172;
  const faceX = lerp(W * 0.36, W * 0.88, smooth(0, 1, p));
  const shieldBack = faceX - SHIELD_LEN;
  const cam = faceX - W * 0.36;
  const portalX = 26;

  // Sky, city, tram — the surface never notices
  const sky = ctx.createLinearGradient(0, 0, 0, roadY);
  sky.addColorStop(0, '#1e2740');
  sky.addColorStop(1, '#3a3452');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, roadY);
  const b0 = Math.floor(cam / 90) - 1;
  for (let i = b0; i < b0 + W / 90 + 3; i++) {
    const sx = i * 90 - cam;
    const bw = 54 + rand(i * 3.1) * 44;
    const bh = 42 + rand(i * 7.7) * 88;
    ctx.fillStyle = '#141a2b';
    ctx.fillRect(sx, roadY - bh, bw, bh);
    ctx.fillStyle = 'rgba(255, 207, 142, 0.85)';
    for (let wy = roadY - bh + 8; wy < roadY - 10; wy += 14) {
      for (let wx = sx + 6; wx < sx + bw - 8; wx += 12) {
        if (rand(wx * 1.7 + wy) > 0.55) ctx.fillRect(wx, wy, 5, 7);
      }
    }
  }
  ctx.strokeStyle = 'rgba(140, 150, 180, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, roadY - 96); ctx.lineTo(W, roadY - 96); ctx.stroke();
  ctx.fillStyle = '#20263a';
  ctx.fillRect(0, roadY, W, surfH - roadY);
  ctx.fillStyle = 'rgba(230, 226, 210, 0.35)';
  for (let x = -((cam * 0.9) % 46); x < W; x += 46) ctx.fillRect(x, (roadY + surfH) / 2 - 1, 22, 2);

  // Tram
  const tx = lerp(W * 1.15, -W * 0.3, p * 0.94);
  const ty = roadY - 34;
  ctx.fillStyle = '#0d1322';
  ctx.beginPath(); ctx.roundRect(tx, ty, 172, 30, 5); ctx.fill();
  ctx.strokeStyle = '#2c3550'; ctx.stroke();
  ctx.fillStyle = 'rgba(255, 207, 142, 0.9)';
  for (let k = 0; k < 6; k++) ctx.fillRect(tx + 12 + k * 26, ty + 8, 16, 9);
  ctx.fillStyle = '#0d1322';
  ctx.beginPath(); ctx.arc(tx + 40, ty + 32, 6, 0, TAU); ctx.arc(tx + 130, ty + 32, 6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(tx + 86, ty); ctx.lineTo(tx + 86, roadY - 96); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const head = ctx.createRadialGradient(tx + 172, ty + 20, 2, tx + 172, ty + 20, 60);
  head.addColorStop(0, 'rgba(255, 224, 170, 0.5)'); head.addColorStop(1, 'rgba(255, 224, 170, 0)');
  ctx.fillStyle = head; ctx.fillRect(tx + 120, ty - 30, 160, 100);
  ctx.globalCompositeOperation = 'source-over';

  // Earth
  const earth = ctx.createLinearGradient(0, surfH, 0, H);
  earth.addColorStop(0, '#241609');
  earth.addColorStop(1, '#150c05');
  ctx.fillStyle = earth;
  ctx.fillRect(0, surfH, W, H - surfH);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  for (let s = 0; s < 3; s++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) {
      const y = surfH + 50 + s * 84 + Math.sin(x * 0.011 + s * 2.4) * 12;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8, 4, 2, 0.5)';
  for (let i = 0; i < 130; i++) {
    ctx.fillRect(rand(i * 5.3) * W, surfH + 20 + rand(i * 9.7 + 3) * (H - surfH - 24), 2.4, 1.8);
  }

  // Excavated bore (dark) up to the rock face
  ctx.fillStyle = '#221610';
  ctx.fillRect(portalX, cy - Rt, faceX - portalX, Rt * 2);
  const boreShade = ctx.createLinearGradient(0, cy - Rt, 0, cy + Rt);
  boreShade.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  boreShade.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
  boreShade.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = boreShade;
  ctx.fillRect(portalX, cy - Rt, faceX - portalX, Rt * 2);

  // Bench, track
  ctx.fillStyle = '#46331f';
  ctx.fillRect(portalX, cy + Rt * 0.46, faceX - portalX, Rt * 0.42);
  ctx.strokeStyle = '#5f4930';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(portalX, cy + Rt * 0.46); ctx.lineTo(faceX, cy + Rt * 0.46); ctx.stroke();
  ctx.strokeStyle = '#6e5535';
  ctx.beginPath(); ctx.moveTo(portalX, cy + Rt * 0.72); ctx.lineTo(faceX, cy + Rt * 0.72); ctx.stroke();
  ctx.strokeStyle = 'rgba(84, 64, 40, 0.95)';
  for (let x = portalX + 8; x < faceX - 200; x += 26) ctx.fillRect(x, cy + Rt * 0.68, 10, Rt * 0.09);

  // Erected rings behind the shield
  const nRings = Math.max(2, Math.floor((shieldBack - 30 - portalX) / RING_GAP));
  for (let i = nRings - 1; i >= 0; i--) {
    const x = shieldBack - 28 - i * RING_GAP;
    if (x < portalX - 12) break;
    ctx.beginPath();
    ctx.ellipse(x, cy, 11, Rt, 0, 0, TAU);
    ctx.fillStyle = 'rgba(58, 42, 26, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#6e5738';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(22, 14, 8, 0.9)';
    ctx.lineWidth = 2.2;
    for (const f of [-0.62, -0.31, 0.02, 0.32]) {
      ctx.beginPath();
      ctx.moveTo(x - 11, cy + Rt * f);
      ctx.lineTo(x + 11, cy + Rt * f);
      ctx.stroke();
    }
    if (i % 2 === 0) {
      ctx.globalCompositeOperation = 'lighter';
      const lamp = ctx.createRadialGradient(x, cy - Rt + 20, 2, x, cy - Rt + 20, 22);
      lamp.addColorStop(0, 'rgba(255, 216, 150, 0.75)');
      lamp.addColorStop(1, 'rgba(255, 190, 110, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(x - 26, cy - Rt - 8, 52, 56);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath(); ctx.arc(x, cy - Rt + 20, 3.5, 0, TAU); ctx.fill();
    }
  }

  // Spoil cars on the bench
  for (let j = 0; j < 3; j++) {
    const x = shieldBack - 130 - j * 120 - p * (210 + 90 * j);
    if (x < portalX + 30) continue;
    const yT = cy + Rt * 0.5;
    ctx.beginPath();
    ctx.moveTo(x - 44, yT);
    ctx.lineTo(x + 44, yT);
    ctx.lineTo(x + 37, yT + 32);
    ctx.lineTo(x - 37, yT + 32);
    ctx.closePath();
    ctx.fillStyle = '#3c2b1a';
    ctx.fill();
    ctx.strokeStyle = '#75593a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#1f140b';
    ctx.beginPath();
    ctx.ellipse(x, yT + 3, 38, 11, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 189, 126, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 44, yT); ctx.lineTo(x + 44, yT); ctx.stroke();
    ctx.fillStyle = '#0e0a07';
    ctx.beginPath(); ctx.arc(x - 24, yT + 36, 6, 0, TAU); ctx.arc(x + 24, yT + 36, 6, 0, TAU); ctx.fill();
  }

  // Boulders waiting in the undrilled earth ahead of the face
  for (let i = 0; i < 6; i++) {
    const sx = W * 0.36 + 330 + i * 175 + rand(i * 3.3) * 80 - cam;
    if (sx < faceX + 80 || sx > W - 30) continue;
    const sy = surfH + 60 + rand(i * 7.1) * (H - surfH - 140);
    const brx = 26 + rand(i * 2.9) * 32, bry = 16 + rand(i * 5.7) * 18;
    ctx.fillStyle = '#0f0905';
    ctx.beginPath(); ctx.ellipse(sx, sy, brx, bry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(96, 64, 38, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, brx, bry, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }

  // Back gantries and conveyor
  for (const gx of [shieldBack - 70, shieldBack - 150]) {
    ctx.fillStyle = '#242c34';
    ctx.fillRect(gx - 22, cy - Rt * 0.82, 44, Rt * 1.6);
    ctx.strokeStyle = '#39434d';
    ctx.strokeRect(gx - 22, cy - Rt * 0.82, 44, Rt * 1.6);
    ctx.fillStyle = '#181d23';
    ctx.fillRect(gx - 30, cy - Rt * 0.94, 60, 10);
  }
  ctx.strokeStyle = '#2c333b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(shieldBack - 40, cy - Rt * 0.8);
  ctx.lineTo(shieldBack - 250, cy - Rt * 1.0);
  ctx.stroke();
  ctx.fillStyle = '#17110b';
  for (let k = 0; k < 3; k++) {
    const mx = lerp(shieldBack - 60, shieldBack - 240, k / 2);
    const my = lerp(cy - Rt * 0.82, cy - Rt * 1.02, k / 2) - 6;
    ctx.beginPath(); ctx.ellipse(mx, my, 10, 6, 0, 0, TAU); ctx.fill();
  }

  // Shield
  ctx.fillStyle = '#3b434d';
  ctx.beginPath(); ctx.roundRect(shieldBack, cy - Rt * 0.82, SHIELD_LEN, Rt * 1.64, 10); ctx.fill();
  ctx.strokeStyle = '#20262c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#2c343d';
  ctx.fillRect(shieldBack, cy - Rt * 0.82, 16, Rt * 1.64);
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.6)';
  for (const f of [-0.35, 0.1, 0.5]) ctx.strokeRect(shieldBack + 40, cy + Rt * f - 8, 60, 18);

  // Erector placing a segment
  const erA = smooth(ERECTOR[0], ERECTOR[0] + 0.08, p) * (1 - smooth(ERECTOR[1], ERECTOR[1] + 0.08, p));
  if (erA > 0.01) {
    const px = faceX - 66, py = cy - Rt * 0.6;
    const a1 = lerp(-0.7, 0.6, clamp01((p - ERECTOR[0]) / (ERECTOR[1] - ERECTOR[0])));
    const sx2 = px + Math.cos(a1) * 74, sy2 = py + Math.sin(a1) * 74;
    ctx.save();
    ctx.globalAlpha = erA;
    ctx.strokeStyle = '#59626b';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx2, sy2); ctx.stroke();
    ctx.fillStyle = '#7a6a52';
    ctx.save();
    ctx.translate(sx2, sy2);
    ctx.rotate(a1);
    ctx.beginPath(); ctx.roundRect(-26, -12, 52, 24, 5); ctx.fill();
    ctx.strokeStyle = '#d8642e'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // Cutterhead against the rock face
  const rHead = Rt * 0.8;
  const rot = p * TURNS * TAU;
  ctx.fillStyle = '#4a545e';
  ctx.beginPath(); ctx.arc(faceX + 4, cy, rHead, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#20262c';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#333b44';
  ctx.lineWidth = 8;
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * TAU) / 6;
    ctx.beginPath();
    ctx.moveTo(faceX + 4, cy);
    ctx.lineTo(faceX + 4 + Math.cos(a) * rHead * 0.92, cy + Math.sin(a) * rHead * 0.92);
    ctx.stroke();
  }
  ctx.fillStyle = '#d8642e';
  for (let k = 0; k < 12; k++) {
    const a = rot + (k * TAU) / 12;
    const tx2 = faceX + 4 + Math.cos(a) * (rHead + 7);
    const ty2 = cy + Math.sin(a) * (rHead + 7);
    ctx.save();
    ctx.translate(tx2, ty2);
    ctx.rotate(a);
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.fillStyle = '#20262c';
  ctx.beginPath(); ctx.arc(faceX + 4, cy, rHead * 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffbd7e';
  ctx.beginPath(); ctx.arc(faceX + 4, cy, 5, 0, TAU); ctx.fill();

  // Rock face cracks and rubble
  ctx.strokeStyle = 'rgba(10, 5, 2, 0.6)';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + rot * 0.03;
    ctx.beginPath();
    ctx.moveTo(faceX + 10, cy);
    ctx.quadraticCurveTo(
      faceX + 40 + Math.cos(a) * 26, cy + Math.sin(a) * 30,
      faceX + 66 + Math.cos(a) * 46, cy + Math.sin(a) * 60
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#1b1108';
  ctx.beginPath();
  ctx.moveTo(faceX - 10, cy + Rt * 0.8);
  ctx.quadraticCurveTo(faceX + 40, cy + Rt * 0.6, faceX + 90, cy + Rt * 0.82);
  ctx.lineTo(faceX - 10, cy + Rt * 0.82);
  ctx.closePath();
  ctx.fill();

  // Portal spill, early in the drive
  const portalA = 1 - smooth(0.12, 0.4, p);
  if (portalA > 0.01 && portalX < W) {
    ctx.globalCompositeOperation = 'lighter';
    const spill = ctx.createLinearGradient(0, 0, 120, 0);
    spill.addColorStop(0, `rgba(240, 224, 184, ${0.5 * portalA})`);
    spill.addColorStop(1, 'rgba(240, 224, 184, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(portalX, cy - Rt, 130, Rt * 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.36, W * 0.5, H * 0.52, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(8, 4, 1, 0)'); vig.addColorStop(1, 'rgba(8, 4, 1, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  return nRings;
}

const state = { p: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  updateHud(draw(state.p));
}

function updateHud(nRings) {
  ringsEl.textContent = String(nRings);
  advEl.textContent = `Advance ${(state.p * ADVANCE_M).toFixed(1)} m`;
  barEl.style.transform = `scaleX(${state.p})`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => updateHud(draw(state.p)),
}, 0);

window.addEventListener('resize', resize);
resize();
