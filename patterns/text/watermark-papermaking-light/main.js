/**
 * Watermark papermaking. Scroll drives three moments of sheet formation: the mould drains in
 * the vat, the wet sheet couches onto felt under raking light, and the sheet is held to a
 * backlight where the sewn-wire headline glows through as a watermark. Every frame is drawn
 * straight from scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FOLIO'; // the sewn-wire headline the sheet carries
const FORM_END = 0.32; // scroll fraction: the slurry has drained into a full sheet
const LIFT_END = 0.46; // the mould is clear of the vat
const COUCH_AT = 0.48; // the sheet couches onto the felt
const LIGHT_AT = 0.66; // the room falls dark and the backlight rises
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageLabels = [...document.querySelectorAll('[data-stage]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let SW = 1;
let SH = 1;
let frameBand = 40;
let ready = false;
const state = { p: 0 };

let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

function mix(hx, hy, t) {
  const a = parseInt(hx.slice(1), 16);
  const b = parseInt(hy.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}

const puddles = [];
for (let i = 0; i < 12; i++) {
  const parts = [];
  const n = 2 + Math.floor(rand() * 2);
  for (let k = 0; k < n; k++) {
    parts.push({ dx: (rand() - 0.5) * 0.16, dy: (rand() - 0.5) * 0.14, rx: 0.06 + rand() * 0.11, ry: 0.05 + rand() * 0.09, a: rand() * Math.PI });
  }
  puddles.push({ x: 0.06 + rand() * 0.88, y: 0.08 + rand() * 0.82, parts });
}
const droplets = [];
for (let i = 0; i < 16; i++) {
  droplets.push({ x: rand(), y: rand(), rx: 0.012 + rand() * 0.02, ry: 0.01 + rand() * 0.016, a: rand() * Math.PI });
}
const dripX = [];
const dripP = [];
for (let i = 0; i < 7; i++) {
  dripX.push(rand());
  dripP.push(rand());
}

let mouldTex = null;
let feltTex = null;
let sheetTex = null;
let wordDark = null;
let wordGlow = null;
let slurryPat = null;

function makeSlurryPattern() {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#e3d9c0';
  g.fillRect(0, 0, 48, 48);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(120,104,76,0.18)' : 'rgba(255,255,255,0.2)';
    g.fillRect(rand() * 48, rand() * 48, 1.6, 1.2);
  }
  slurryPat = ctx.createPattern(c, 'repeat');
}

function strokeRound(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.stroke();
}

// The mould: wet brass wire mesh behind a wooden deckle frame.
function makeMould(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#61655e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,172,132,0.4)';
  g.lineWidth = 1.4;
  const chain = w / 12;
  for (let x = chain; x < w; x += chain) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  g.strokeStyle = 'rgba(150,140,118,0.22)';
  g.lineWidth = 1;
  for (let y = 5; y < h; y += 6) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  grad.addColorStop(1, 'rgba(255,255,255,0.12)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const bw = frameBand;
  g.fillStyle = '#39281a';
  g.fillRect(0, 0, w, bw);
  g.fillRect(0, h - bw, w, bw);
  g.fillRect(0, 0, bw, h);
  g.fillRect(w - bw, 0, bw, h);
  g.fillStyle = 'rgba(255,220,170,0.10)';
  g.fillRect(0, 0, w, 3);
  g.fillRect(0, 0, 3, h);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(0, h - 4, w, 4);
  g.fillRect(w - 4, 0, 4, h);
  return c;
}

// The couching felt.
function makeFelt(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#877e6f';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(60,52,40,0.08)' : 'rgba(255,255,255,0.06)';
    g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(28,22,14,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  return c;
}

// The sheet: cream rag with fibres, laid and chain lines, a deckle edge.
function makeSheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#eae1cb';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(120,105,80,0.05)' : 'rgba(255,255,255,0.05)';
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1);
  }
  g.strokeStyle = 'rgba(150,135,105,0.10)';
  g.lineWidth = 1;
  for (let y = 4; y < h; y += 6) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(140,120,85,0.16)';
  for (let x = w / 9; x < w; x += w / 9) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  g.strokeStyle = 'rgba(105,90,60,0.35)';
  g.lineWidth = 3;
  strokeRound(g, 2, 2, w - 4, h - 4, 10);
  g.strokeStyle = 'rgba(60,50,30,0.5)';
  g.lineWidth = 1.5;
  strokeRound(g, 4, 4, w - 8, h - 8, 9);
  return c;
}

// The headline, once as a dark relief print, once as a glowing watermark.
function makeWord(fillStyle, blur) {
  const c = document.createElement('canvas');
  c.width = SW;
  c.height = SH;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(SW * 0.26)}px "Lora Var"`;
  if (blur > 0) {
    g.shadowColor = fillStyle;
    g.shadowBlur = blur;
  }
  g.fillStyle = fillStyle;
  const passes = blur > 0 ? 2 : 1;
  for (let i = 0; i < passes; i++) g.fillText(WORD, SW / 2, SH * 0.42);
  return c;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SW = Math.round(Math.min(W * 0.88, (H * 0.92) / 0.7));
  SH = Math.round(SW * 0.7);
  frameBand = Math.round(Math.min(W, H) * 0.055);
  mouldTex = makeMould(W, H);
  feltTex = makeFelt(W, H);
  sheetTex = makeSheet(SW, SH);
  wordDark = makeWord('rgba(84,72,52,0.85)', 0);
  wordGlow = makeWord('#fff3d8', Math.round(SW * 0.035));
  makeSlurryPattern();
  ready = true;
  draw(state.p);
}

function draw(p) {
  const dark = seg(p, LIGHT_AT, LIGHT_AT + 0.12);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, mix('#4f4941', '#0c0a08', dark));
  bg.addColorStop(1, mix('#3a352e', '#070605', dark));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (!ready) return;

  // --- the mould, from full-bleed in the vat to lifted and shrunk to the sheet
  const lift = seg(p, FORM_END, LIFT_END);
  const mouldA = 1 - seg(p, COUCH_AT, COUCH_AT + 0.05);
  if (mouldA > 0.001) {
    if (lift > 0.001 && lift < 0.999) {
      const vatY = H * 0.94 + lift * H * 0.2;
      ctx.fillStyle = '#2c2216';
      ctx.beginPath();
      ctx.ellipse(W / 2, vatY, W * 0.47, H * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = slurryPat;
      ctx.beginPath();
      ctx.ellipse(W / 2, vatY, W * 0.43, H * 0.115, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const mw = lerp(W, SW * 1.06, lift);
    const mh = lerp(H, SH * 1.06, lift);
    const mx = (W - mw) / 2;
    const my = lerp(0, (H - SH) / 2 - H * 0.04, lift);
    ctx.globalAlpha = mouldA;
    ctx.drawImage(mouldTex, mx, my, mw, mh);
    const bw = frameBand * (mw / W);
    const grow = 0.5 + seg(p, 0.02, FORM_END) * 0.58;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + bw, my + bw, mw - bw * 2, mh - bw * 2);
    ctx.clip();
    // one puddle: a speckled pulp fill with a sheen edge (wedges drawn separately)
    const paintPuddle = (cx, cy, rx, ry, a) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = slurryPat;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };
    for (const cl of puddles) {
      const pts = cl.parts.map((pt) => [
        mx + (cl.x + pt.dx) * mw,
        my + (cl.y + pt.dy) * mh,
        pt.rx * mw * grow,
        pt.ry * mh * grow,
        pt.a,
      ]);
      for (const [cx, cy, rx, ry, a] of pts) {
        ctx.save();
        ctx.translate(cx + 3, cy + 4);
        ctx.rotate(a);
        ctx.fillStyle = 'rgba(74,66,48,0.30)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const [cx, cy, rx, ry, a] of pts) paintPuddle(cx, cy, rx, ry, a);
    }
    for (const d of droplets) {
      paintPuddle(mx + d.x * mw, my + d.y * mh, d.rx * mw * grow * 0.6, d.ry * mh * grow * 0.6, d.a);
    }
    const wet = 1 - seg(p, 0.1, FORM_END + 0.05);
    if (wet > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${(0.1 * wet).toFixed(3)})`;
      for (let i = 0; i < 5; i++) {
        const sy = my + ((i * 0.19 + 0.08) % 1) * mh;
        ctx.fillRect(mx + mw * 0.1, sy, mw * 0.8, 2.5);
      }
    }
    ctx.restore();
    const sheetA = seg(p, 0.18, FORM_END);
    if (sheetA > 0.001) {
      ctx.globalAlpha = mouldA * sheetA;
      ctx.drawImage(sheetTex, mx + mw * 0.02, my + mh * 0.02, mw * 0.96, mh * 0.96);
    }
    const drips = seg(p, FORM_END + 0.01, FORM_END + 0.09) * (1 - seg(p, LIFT_END - 0.05, LIFT_END));
    if (drips > 0.01) {
      ctx.strokeStyle = `rgba(228,218,192,${(0.55 * drips).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < dripX.length; i++) {
        const phase = ((p - FORM_END) * 4 + dripP[i]) % 1;
        const dx = mx + mw * (0.12 + 0.76 * dripX[i]);
        const dy = my + mh + phase * Math.max(20, (H - my - mh) * 0.4);
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx, dy + 24 + 16 * phase);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // --- the couched sheet on the felt, then backlit
  const feltA = seg(p, COUCH_AT, COUCH_AT + 0.08);
  if (feltA > 0.001) {
    ctx.globalAlpha = feltA;
    ctx.drawImage(feltTex, 0, 0, W, H);
    if (dark > 0.001) {
      ctx.globalAlpha = dark * 0.9;
      ctx.fillStyle = '#0a0806';
      ctx.fillRect(0, 0, W, H);
    }
    const lit = seg(p, LIGHT_AT, LIGHT_AT + 0.14);
    const glow = seg(p, LIGHT_AT + 0.08, LIGHT_AT + 0.24);
    const rot = -0.03 * (1 - seg(p, LIGHT_AT + 0.02, LIGHT_AT + 0.16));
    if (lit > 0.001) {
      const halo = ctx.createRadialGradient(W / 2, H / 2, SH * 0.22, W / 2, H / 2, Math.max(W, H) * 0.64);
      halo.addColorStop(0, `rgba(255,213,148,${(0.55 * lit).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255,213,148,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
    }
    const rake = seg(p, COUCH_AT + 0.02, COUCH_AT + 0.14) * (1 - seg(p, LIGHT_AT - 0.02, LIGHT_AT + 0.06));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(rot);
    if (rake > 0.01) {
      // raking light falls on the sheet only, never on the room around it
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-SW / 2, -SH / 2, SW, SH, 10);
      ctx.clip();
      ctx.globalAlpha = 0.18 * rake;
      const bandGrad = ctx.createLinearGradient(0, -H, 0, H);
      bandGrad.addColorStop(0, 'rgba(255,188,118,0)');
      bandGrad.addColorStop(0.5, 'rgba(255,188,118,1)');
      bandGrad.addColorStop(1, 'rgba(255,188,118,0)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(-W * 1.2, -SH * 0.36, W * 2.4, SH * 0.17);
      ctx.fillRect(-W * 1.2, SH * 0.04, W * 2.4, SH * 0.11);
      ctx.fillRect(-W * 1.2, SH * 0.3, W * 2.4, SH * 0.07);
      ctx.restore();
    }
    ctx.globalAlpha = feltA * (0.97 - 0.4 * lit);
    ctx.drawImage(sheetTex, -SW / 2, -SH / 2, SW, SH);
    const relief = seg(p, COUCH_AT + 0.05, COUCH_AT + 0.18) * (1 - seg(p, LIGHT_AT, LIGHT_AT + 0.1));
    if (relief > 0.01) {
      ctx.globalAlpha = 0.22 * relief;
      ctx.drawImage(wordDark, -SW / 2, -SH / 2, SW, SH);
    }
    if (glow > 0.001) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glow;
      ctx.drawImage(wordGlow, -SW / 2, -SH / 2, SW, SH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.6 * glow;
      ctx.strokeStyle = 'rgba(255,226,168,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-SW / 2 + 1, -SH / 2 + 1, SW - 2, SH - 2, 10);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

async function start() {
  try {
    await document.fonts.load('700 200px "Lora Var"');
    await document.fonts.ready;
  } catch (err) {
    /* the headline falls back to the default serif */
  }
  layout();
  window.addEventListener('resize', layout);
}

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
timeline.to(state, {
  p: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    if (!ready) return;
    draw(state.p);
    const stage = state.p < 0.42 ? 0 : state.p < 0.64 ? 1 : 2;
    stageLabels.forEach((el, i) => el.classList.toggle('on', i === stage));
  },
}, 0);

start();
