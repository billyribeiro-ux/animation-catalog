/**
 * Airhall membrane inflate. Scrolling runs the fans and raises an air-supported hall: the
 * vinyl membrane billows off the slab, wrinkles smooth into taut seams, the door sleeve
 * seals, the guys pay out from their coils and pull tight, and the skin becomes a glowing
 * milky dome at dusk with snow sliding off its shoulder. Every mark on the canvas is a pure
 * function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // height of the scroll track, in viewport heights
const RISE_MAX = 9.5; // metres the crown climbs at full scroll
const PRESSURE_MAX = 3.5; // fan pressure in inches of water at full scroll
const DOOR_SEAL_AT = 0.72; // progress where the door sleeve seals
const SLIDE_AT = 0.84; // progress where snow starts sliding off the skin
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
let W = 2;
let H = 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function size() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(p) {
  const inflate = Math.pow(p, 1.3);
  const skyMix = sm(0.35, 0.9, p);
  const gl = sm(0.55, 0.95, p); // interior glow through the vinyl
  const slabY = H * 0.8;
  const cx2 = W * 0.62;
  const rx = W * 0.26;
  const ry = lerp(H * 0.055, H * 0.6, inflate);

  // Sky: overcast day sinking toward winter dusk.
  const sky = ctx.createLinearGradient(0, 0, 0, slabY);
  sky.addColorStop(0, rgba(mix([215, 221, 227], [65, 83, 122], skyMix)));
  sky.addColorStop(0.6, rgba(mix([227, 231, 234], [126, 144, 173], skyMix)));
  sky.addColorStop(1, rgba(mix([238, 240, 239], [195, 204, 214], skyMix)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, slabY);

  // Far field and a little conifer treeline.
  ctx.fillStyle = rgba(mix([242, 244, 246], [176, 188, 202], skyMix));
  ctx.fillRect(0, H * 0.58, W, slabY - H * 0.58);
  ctx.fillStyle = `rgba(124,144,156,${0.5 + 0.25 * skyMix})`;
  for (let i = 0; i < 14; i++) {
    const tx = (i / 13) * W + ((i * 37) % 23);
    const th = 14 + ((i * 17) % 12);
    ctx.beginPath();
    ctx.moveTo(tx - 7, H * 0.585);
    ctx.lineTo(tx, H * 0.585 - th);
    ctx.lineTo(tx + 7, H * 0.585);
    ctx.closePath();
    ctx.fill();
  }

  // Ground snow and the slab.
  const snow = ctx.createLinearGradient(0, slabY, 0, H);
  snow.addColorStop(0, rgba(mix([238, 242, 245], [201, 212, 224], skyMix)));
  snow.addColorStop(1, rgba(mix([222, 229, 234], [160, 174, 192], skyMix)));
  ctx.fillStyle = snow;
  ctx.fillRect(0, slabY + H * 0.075, W, H);
  ctx.fillStyle = '#9a978f';
  ctx.fillRect(0, slabY, W, H * 0.075);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, slabY, W, 2);
  ctx.fillStyle = 'rgba(38,42,48,0.25)';
  ctx.fillRect(0, slabY + H * 0.075 - 3, W, 3);
  ctx.strokeStyle = 'rgba(60,64,70,0.3)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 12; i++) {
    const jx = (i / 12) * W;
    ctx.beginPath();
    ctx.moveTo(jx, slabY + 2);
    ctx.lineTo(jx, slabY + H * 0.075 - 3);
    ctx.stroke();
  }

  // Soft shadow under the hall.
  ctx.fillStyle = `rgba(40,52,72,${0.08 + 0.08 * inflate})`;
  ctx.beginPath();
  ctx.ellipse(cx2, slabY + H * 0.09, rx * 1.06, H * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();

  // Halo of the light the finished dome throws onto the yard.
  if (gl > 0.02) {
    const halo = ctx.createRadialGradient(
      cx2,
      slabY - ry * 0.55,
      rx * 0.3,
      cx2,
      slabY - ry * 0.55,
      Math.max(rx, ry) * 1.6
    );
    halo.addColorStop(0, `rgba(255,238,200,${0.22 * gl})`);
    halo.addColorStop(1, 'rgba(255,238,200,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
  }

  // The membrane: slack and wrinkled at first, a smooth arc when inflated.
  const domePath = new Path2D();
  const wob = (1 - inflate) * 0.055 + 0.004;
  for (let a = Math.PI; a <= Math.PI * 2 + 0.001; a += Math.PI / 48) {
    const rr = 1 + Math.sin(a * 7 + 1.7) * wob + Math.sin(a * 13 + 0.5) * wob * 0.6;
    const px2 = cx2 + Math.cos(a) * rx * rr;
    const py2 = slabY + Math.sin(a) * ry * rr;
    if (a <= Math.PI + 0.001) domePath.moveTo(px2, py2);
    else domePath.lineTo(px2, py2);
  }
  domePath.closePath();
  const fill = ctx.createLinearGradient(0, slabY - ry, 0, slabY);
  fill.addColorStop(0, rgba(mix([228, 228, 222], [255, 244, 218], gl), 0.97));
  fill.addColorStop(0.55, rgba(mix([233, 232, 226], [252, 246, 232], gl), 0.95));
  fill.addColorStop(1, rgba(mix([214, 214, 208], [240, 236, 222], gl), 0.96));
  ctx.fillStyle = fill;
  ctx.fill(domePath);

  ctx.save();
  ctx.clip(domePath);
  // Lamps glowing inside the finished hall.
  if (gl > 0.03) {
    [
      [-0.5, -18],
      [0, -46],
      [0.5, -18],
    ].forEach(([u, dy]) => {
      const gx = cx2 + u * rx * 0.9;
      const gy2 = slabY + dy * (0.3 + 0.7 * inflate);
      const g = ctx.createRadialGradient(gx, gy2, 4, gx, gy2, 110);
      g.addColorStop(0, `rgba(255,214,150,${0.3 * gl})`);
      g.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - 120, gy2 - 120, 240, 240);
    });
  }
  // Seams: wavy while slack, smooth meridians when taut.
  ctx.strokeStyle = 'rgba(110,108,100,0.3)';
  ctx.lineWidth = 1.5;
  for (let k = -2; k <= 2; k++) {
    const t = k / 2.4;
    const sway = Math.sin(t * 5 + p * 2.5) * (1 - inflate) * 12;
    ctx.beginPath();
    ctx.moveTo(cx2 + t * rx * 0.96, slabY - 4);
    ctx.quadraticCurveTo(cx2 + t * rx * 0.62 + sway, slabY - ry * 0.72, cx2 + t * rx * 0.1, slabY - ry * 0.99);
    ctx.stroke();
  }
  // Loose folds while the fabric still lies on the slab.
  const wrA = (1 - inflate) * 0.5;
  if (wrA > 0.03) {
    ctx.strokeStyle = `rgba(150,148,138,${wrA})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const yy = slabY - ry * (0.12 + 0.13 * i);
      ctx.beginPath();
      ctx.moveTo(cx2 - rx * (0.85 - i * 0.06), yy);
      ctx.quadraticCurveTo(cx2 + Math.sin(i * 2.2) * 60, yy - 8 - i * 2, cx2 + rx * (0.85 - i * 0.06), yy);
      ctx.stroke();
    }
  }
  // Sheen.
  const sheen = ctx.createRadialGradient(
    cx2 - rx * 0.35,
    slabY - ry * 0.72,
    6,
    cx2 - rx * 0.35,
    slabY - ry * 0.72,
    rx * 0.7
  );
  sheen.addColorStop(0, 'rgba(255,255,255,0.5)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(cx2 - rx, slabY - ry - 20, rx * 2, ry + 24);
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,92,96,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke(domePath);

  // Anchor skirt along the base.
  ctx.fillStyle = 'rgba(94,92,86,0.95)';
  ctx.fillRect(cx2 - rx - 8, slabY - 7, rx * 2 + 16, 10);
  ctx.fillStyle = 'rgba(40,42,46,0.8)';
  for (let i = 0; i <= 12; i++) {
    ctx.fillRect(cx2 - rx - 8 + (i / 12) * (rx * 2 + 16) - 1.5, slabY - 7, 3, 10);
  }

  // Guys: coils at first, then cables that straighten as the skin rises.
  const guyA = clamp01((ry - 60) / 120);
  const sag = (1 - inflate) * 80;
  const stakes = [];
  [
    [0.8, 0.6, 60, 26],
    [0.95, 0.34, 118, 36],
  ].forEach(([au, ay, dx, dy]) => {
    stakes.push([cx2 - dx, slabY + dy]);
    stakes.push([cx2 + dx, slabY + dy]);
  });
  const coil = 1 - sm(0.06, 0.2, p);
  if (coil > 0.02) {
    ctx.strokeStyle = `rgba(74,78,86,${0.8 * coil})`;
    ctx.lineWidth = 2;
    stakes.forEach(([sx2, sy2]) => {
      ctx.beginPath();
      ctx.arc(sx2, sy2 - 4, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx2, sy2 - 4, 3, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  if (guyA > 0.02) {
    ctx.strokeStyle = 'rgba(62,66,74,0.85)';
    ctx.lineWidth = 2;
    [
      [0.8, 0.6, 60, 26],
      [0.95, 0.34, 118, 36],
    ].forEach(([au, ay, dx, dy]) => {
      for (const s of [-1, 1]) {
        const ax = cx2 + s * rx * au;
        const ay2 = slabY - ry * ay;
        const sx2 = cx2 + s * dx;
        const sy2 = slabY + dy;
        const mx = (ax + sx2) / 2;
        const my = (ay2 + sy2) / 2 + sag;
        ctx.beginPath();
        ctx.moveTo(ax, ay2);
        ctx.quadraticCurveTo(mx, my, sx2, sy2);
        ctx.stroke();
        const t = 0.35;
        const tx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * sx2;
        const ty = (1 - t) * (1 - t) * ay2 + 2 * (1 - t) * t * my + t * t * sy2;
        ctx.fillStyle = 'rgba(52,56,62,0.95)';
        ctx.fillRect(tx - 3, ty - 5, 6, 10);
        ctx.beginPath();
        ctx.moveTo(sx2 - 6, sy2 + 6);
        ctx.lineTo(sx2 + 6, sy2 + 6);
        ctx.lineTo(sx2, sy2 - 12);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  // Fan units: idle at first, streaked while they fill the hall.
  [0, 1].forEach((fi) => {
    const fx2 = cx2 - rx - 70 - fi * 88;
    const fy2 = slabY - 20;
    ctx.fillStyle = '#575b61';
    ctx.beginPath();
    ctx.roundRect(fx2 - 29, fy2 - 24, 58, 46, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,30,34,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1e2126';
    ctx.beginPath();
    ctx.arc(fx2, fy2 - 1, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa0a8';
    ctx.lineWidth = 2.5;
    const ba = p * 4.8 * (fi ? 1.15 : 1) + fi * 0.7;
    for (let b2 = 0; b2 < 3; b2++) {
      const ang = ba + (b2 * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(fx2, fy2 - 1);
      ctx.lineTo(fx2 + Math.cos(ang) * 12, fy2 - 1 + Math.sin(ang) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#4b4f55';
    ctx.fillRect(fx2 + 20, slabY - 16, Math.max(6, cx2 - rx - fx2 - 22), 9);
    const sA = sm(0.04, 0.14, p) * (1 - sm(0.86, 0.96, p));
    if (sA > 0.03) {
      ctx.strokeStyle = `rgba(190,200,210,${0.45 * sA})`;
      ctx.lineWidth = 2;
      for (let s2 = 0; s2 < 2; s2++) {
        ctx.beginPath();
        ctx.arc(fx2 + 38 + s2 * 14, fy2 - 1, 16 + s2 * 4, -0.5, 0.5);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(58,64,72,0.85)';
    ctx.font = `600 11px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`FAN ${fi + 1}`, fx2, fy2 + 42);
  });

  // Entry sleeve: a flat flap, then a rising sleeve, then a sealed zipped door.
  const seal = sm(0.3, DOOR_SEAL_AT, p);
  const dx = cx2 + rx * 0.68;
  if (p < 0.3) {
    ctx.fillStyle = '#d7d6cf';
    ctx.beginPath();
    ctx.roundRect(dx - 30, slabY - 13, 62, 13, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,108,100,0.6)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(dx - 30 + (i * 62) / 3, slabY - 13);
      ctx.lineTo(dx - 30 + (i * 62) / 3 - 4, slabY);
      ctx.stroke();
    }
  } else {
    const dh = lerp(14, 48, seal);
    ctx.fillStyle = '#d7d6cf';
    ctx.beginPath();
    ctx.roundRect(dx - 4, slabY - dh, 66, dh + 8, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,92,96,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = seal > 0.95 ? '#2c2f34' : 'rgba(24,26,30,0.75)';
    const ow = lerp(10, 20, seal);
    const oh = lerp(10, 32, seal);
    ctx.beginPath();
    ctx.roundRect(dx + 40, slabY - oh - 4, ow, oh, 3);
    ctx.fill();
    if (seal > 0.95) {
      ctx.strokeStyle = '#b9bcbf';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(dx + 34, slabY - dh + 6);
      ctx.lineTo(dx + 34, slabY - 4);
      ctx.stroke();
    }
  }

  // Snow on the skin: it lands once the shell is up, then slides off the shoulder.
  const onSkin = sm(0.66, 0.74, p);
  if (onSkin > 0.02) {
    const slide = sm(SLIDE_AT, 1, p);
    const pt = (u) => [
      cx2 + Math.sin((u * Math.PI) / 2) * rx * 0.99,
      slabY - Math.cos((u * Math.PI) / 2) * ry * 0.99,
    ];
    [
      { u: lerp(0.1, 0.6, slide), s: 1.1, trail: true },
      { u: lerp(0.06, 0.42, slide * 0.9), s: 0.8, trail: true },
      { u: -0.12, s: 0.9, trail: false },
    ].forEach(({ u, s, trail }) => {
      const [sx2, sy2] = pt(Math.abs(u));
      const sgn = u < 0 ? -1 : 1;
      ctx.save();
      ctx.translate(sx2, sy2);
      ctx.rotate(sgn * Math.abs(u) * 1.2);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(250,252,254,0.96)';
      ctx.beginPath();
      ctx.ellipse(0, -4, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      if (trail && slide > 0.05) {
        ctx.strokeStyle = `rgba(250,252,254,${0.5 * slide})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-2, -6);
        ctx.quadraticCurveTo(-14, -18, -22, -34);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(6, -6);
        ctx.quadraticCurveTo(-2, -20, -8, -38);
        ctx.stroke();
      }
      ctx.restore();
    });
    const pile = sm(0.9, 1, p);
    if (pile > 0.02) {
      ctx.fillStyle = `rgba(250,252,254,${0.95 * pile})`;
      ctx.beginPath();
      ctx.ellipse(cx2 + rx * 0.86, slabY + 12, 52 * pile + 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(30,40,60,0)');
  vig.addColorStop(1, `rgba(30,40,60,${0.1 + 0.14 * skyMix})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function chip(p) {
  const inflate = Math.pow(p, 1.3);
  const ry = lerp(H * 0.055, H * 0.6, inflate);
  const press = (PRESSURE_MAX * p).toFixed(1);
  const rise = ((ry / (H * 0.6)) * RISE_MAX).toFixed(1);
  const state = p < 0.3 ? 'FLAP OPEN' : p < DOOR_SEAL_AT ? 'SLEEVE OPEN' : p < 0.9 ? 'DOOR SEALED' : 'GUYS TAUT';
  chipEl.textContent = `FAN ${press} inWG · RISE ${rise} m · ${state}`;
}

const drive = { p: 0 };
const render = () => {
  draw(drive.p);
  chip(drive.p);
};

size();
render();

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
timeline.to(drive, { p: 1, duration: 1, ease: 'none', onUpdate: render });

window.addEventListener('resize', () => {
  size();
  render();
});
