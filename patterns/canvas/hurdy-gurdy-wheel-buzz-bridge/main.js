import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const VW = 1280;
const VH = 720;
const MAX_DPR = 1.5;

const CONFIG = {
  scrub: 0.6,
  crankTurns: 1.35,
  buzzAmplitude: 28,
  rosinCount: 150,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseLabel = document.getElementById('phaseLabel');
const rpmVal = document.getElementById('rpmVal');
const noteVal = document.getElementById('noteVal');
const buzzVal = document.getElementById('buzzVal');
const railFill = document.getElementById('railFill');
const stateCaption = document.getElementById('stateCaption');

let dpr = 1;
let viewW = VW;
let viewH = VH;

// Deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Pre-bake reusable textures and glow sprites (zero per-frame allocations)
function makeGlowSprite(size, innerColor, midColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, midColor);
  grad.addColorStop(1, outerColor);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeWoodTexture(w, h, baseHex, darkLine, lightLine, seed, vertical = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = baseHex;
  g.fillRect(0, 0, w, h);
  const rand = mulberry32(seed);
  const count = vertical ? w : h;
  for (let i = 0; i < count; i += 2) {
    const wave = Math.sin(i * 0.045) * 4 + (rand() - 0.5) * 2.5;
    const isLight = rand() > 0.45;
    g.strokeStyle = isLight ? lightLine : darkLine;
    g.globalAlpha = 0.07 + rand() * 0.12;
    g.lineWidth = 0.7 + rand() * 1.4;
    g.beginPath();
    if (vertical) {
      g.moveTo(i, 0);
      g.bezierCurveTo(i + wave, h * 0.35, i - wave, h * 0.65, i + wave * 0.4, h);
    } else {
      g.moveTo(0, i);
      g.bezierCurveTo(w * 0.33, i + wave, w * 0.66, i - wave, w, i + wave * 0.3);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

const spruceTex = makeWoodTexture(
  760,
  400,
  '#b87d43',
  'rgba(58, 28, 10, 0.9)',
  'rgba(246, 204, 140, 0.85)',
  1047,
  false
);
const benchTex = makeWoodTexture(
  1280,
  720,
  '#110c09',
  'rgba(0, 0, 0, 0.6)',
  'rgba(92, 62, 38, 0.35)',
  3191,
  false
);
const glowAmber = makeGlowSprite(
  256,
  'rgba(255, 224, 150, 0.85)',
  'rgba(232, 152, 62, 0.32)',
  'rgba(232, 152, 62, 0)'
);
const glowEmber = makeGlowSprite(
  256,
  'rgba(255, 240, 198, 0.95)',
  'rgba(255, 130, 42, 0.42)',
  'rgba(255, 92, 24, 0)'
);
const glowIvory = makeGlowSprite(
  192,
  'rgba(255, 249, 232, 0.9)',
  'rgba(244, 210, 138, 0.25)',
  'rgba(244, 210, 138, 0)'
);

// Pre-allocated rosin particles around wheel contact & buzz bridge
const randP = mulberry32(8821);
const rosinMotes = Array.from({ length: CONFIG.rosinCount }, (_, i) => ({
  angle: -0.9 + randP() * 1.8,
  speed: 26 + randP() * 165,
  size: 1.0 + randP() * 2.8,
  phase: randP(),
  lift: (randP() - 0.5) * 86,
  bridge: i > CONFIG.rosinCount * 0.65,
  warm: randP(),
}));

// Pre-allocated string buzz phase offsets (zero allocs in render)
const buzzGhosts = Array.from({ length: 18 }, (_, i) => ({
  t: (i / 17) * 2 - 1,
  freq: 2.2 + (i % 5) * 1.15,
  alpha: 0.09 + (1 - Math.abs((i / 17) * 2 - 1)) * 0.16,
  width: 0.8 + (i % 3) * 0.9,
}));

// Key definitions along keybox
const KEYS = [
  { x: 186, note: 'C4', sharp: false, press: 0 },
  { x: 222, note: 'D4', sharp: false, press: 0.08 },
  { x: 258, note: 'E4', sharp: false, press: 0 },
  { x: 294, note: 'F4', sharp: false, press: 0.85 },
  { x: 330, note: 'G4', sharp: false, press: 1.0 },
  { x: 366, note: 'A4', sharp: false, press: 0.65 },
  { x: 402, note: 'B4', sharp: false, press: 0 },
  { x: 438, note: 'C5', sharp: false, press: 0 },
  { x: 474, note: 'D5', sharp: false, press: 0 },
];
const SHARPS = [
  { x: 206, pressed: false },
  { x: 242, pressed: false },
  { x: 314, pressed: false },
  { x: 350, pressed: false },
  { x: 386, pressed: false },
];

// Hurdy-gurdy body silhouette path (classic lute/guitar waist)
function traceBody(c) {
  c.beginPath();
  c.moveTo(458, 305);
  c.bezierCurveTo(548, 260, 680, 268, 760, 314);
  c.bezierCurveTo(818, 346, 868, 336, 912, 308);
  c.bezierCurveTo(1002, 250, 1110, 308, 1116, 434);
  c.bezierCurveTo(1122, 560, 1006, 636, 902, 578);
  c.bezierCurveTo(854, 550, 804, 540, 748, 576);
  c.bezierCurveTo(660, 632, 520, 622, 444, 554);
  c.bezierCurveTo(400, 514, 396, 350, 458, 305);
  c.closePath();
}

function drawCallout(c, x, y, tx, ty, label, sub, alpha, align = 'left', color = '#e8c280') {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = 1;
  if (align === 'center') {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(tx, ty + (ty < y ? 6 : -6));
    c.stroke();

    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, 3, 0, Math.PI * 2);
    c.fill();

    c.font = '600 10.5px "Inter Var", system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (ty < y) {
      if (sub) {
        c.fillText(label, tx, ty - 18);
        c.font = '500 10px "Inter Var", system-ui, sans-serif';
        c.fillStyle = 'rgba(245, 239, 227, 0.78)';
        c.fillText(sub, tx, ty - 4);
      } else {
        c.fillText(label, tx, ty - 8);
      }
    } else {
      if (sub) {
        c.fillText(label, tx, ty + 8);
        c.font = '500 10px "Inter Var", system-ui, sans-serif';
        c.fillStyle = 'rgba(245, 239, 227, 0.78)';
        c.fillText(sub, tx, ty + 22);
      } else {
        c.fillText(label, tx, ty + 10);
      }
    }
    c.restore();
    return;
  }

  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(tx, ty);
  c.stroke();

  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, 3, 0, Math.PI * 2);
  c.fill();

  const pad = 8;
  c.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  const lx = align === 'left' ? tx + pad : tx - pad;
  c.fillText(label, lx, ty - (sub ? 6 : 0));
  if (sub) {
    c.font = '500 10px "Inter Var", system-ui, sans-serif';
    c.fillStyle = 'rgba(245, 239, 227, 0.78)';
    c.fillText(sub, lx, ty + 8);
  }
  c.restore();
}

function drawBodyAndSoundboard(c, p, buzzAmt) {
  // Deep cast shadow on workshop bench
  c.save();
  c.translate(16, 26);
  traceBody(c);
  c.fillStyle = 'rgba(0, 0, 0, 0.56)';
  c.fill();
  c.restore();

  // Outer carved dark walnut rim
  traceBody(c);
  const rimGrad = c.createLinearGradient(440, 270, 1080, 620);
  rimGrad.addColorStop(0, '#5a3419');
  rimGrad.addColorStop(0.5, '#3b1f0d');
  rimGrad.addColorStop(1, '#261206');
  c.fillStyle = rimGrad;
  c.fill();

  // Clipped spruce soundboard slightly inset
  c.save();
  traceBody(c);
  c.clip();
  c.drawImage(spruceTex, 390, 250, 745, 390);

  // Subtle warm varnish glow over soundboard
  const boardLight = c.createRadialGradient(
    lerp(720, 880, buzzAmt),
    lerp(420, 490, buzzAmt),
    40,
    760,
    440,
    390
  );
  boardLight.addColorStop(0, `rgba(255, 228, 168, ${lerp(0.28, 0.52, buzzAmt)})`);
  boardLight.addColorStop(0.55, 'rgba(182, 112, 46, 0.12)');
  boardLight.addColorStop(1, 'rgba(24, 10, 4, 0.58)');
  c.fillStyle = boardLight;
  c.fillRect(390, 250, 745, 390);

  // Subtle decorative rosette / C-holes
  c.strokeStyle = 'rgba(28, 14, 6, 0.72)';
  c.lineWidth = 5;
  c.lineCap = 'round';
  // Upper C-hole
  c.beginPath();
  c.arc(822, 360, 28, Math.PI * 0.75, Math.PI * 1.92);
  c.stroke();
  c.strokeStyle = 'rgba(235, 194, 126, 0.4)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(822, 360, 32, Math.PI * 0.75, Math.PI * 1.92);
  c.stroke();

  // Lower soundhole
  c.fillStyle = '#180d06';
  c.beginPath();
  c.ellipse(578, 534, 42, 15, -0.14, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e7c68d';
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(578, 534, 46, 18, -0.14, 0, Math.PI * 2);
  c.stroke();

  // Dark recessed wheel slot in soundboard
  c.fillStyle = '#140b06';
  c.beginPath();
  c.roundRect(654, 344, 72, 192, 18);
  c.fill();
  c.strokeStyle = '#8e5e32';
  c.lineWidth = 2;
  c.stroke();

  c.restore();

  // Crisp double ebony/maple purfling border
  traceBody(c);
  c.strokeStyle = '#241206';
  c.lineWidth = 9;
  c.stroke();
  c.strokeStyle = '#e3be84';
  c.lineWidth = 1.8;
  c.stroke();

  // Inner carved highlight line
  c.save();
  traceBody(c);
  c.clip();
  c.strokeStyle = 'rgba(255, 232, 184, 0.25)';
  c.lineWidth = 3;
  c.stroke();
  c.restore();

  // Small tailpiece carved ebony anchor at right bout
  c.save();
  const tailGrad = c.createLinearGradient(1008, 384, 1072, 514);
  tailGrad.addColorStop(0, '#36261d');
  tailGrad.addColorStop(0.5, '#19110d');
  tailGrad.addColorStop(1, '#2d1e16');
  c.fillStyle = tailGrad;
  c.beginPath();
  c.moveTo(1004, 392);
  c.lineTo(1078, 404);
  c.lineTo(1078, 506);
  c.lineTo(1004, 518);
  c.closePath();
  c.fill();
  c.strokeStyle = '#c89b5a';
  c.lineWidth = 1.2;
  c.stroke();
  // Brass string anchor pins
  [410, 426, 456, 492].forEach((sy) => {
    c.fillStyle = '#e4bc72';
    c.beginPath();
    c.arc(1038, sy, 3.2, 0, Math.PI * 2);
    c.fill();
  });
  c.restore();

  // Acoustic soundwave ripples blooming across body when chien buzzes
  if (p > 0.56) {
    const waveAmt = smoothstep(0.56, 1.0, p);
    c.save();
    for (let i = 0; i < 6; i++) {
      const r = 46 + i * 54 + waveAmt * 38;
      const a = (1 - i / 6) * 0.42 * waveAmt;
      c.strokeStyle = i % 2 === 0
        ? `rgba(255, 224, 148, ${a})`
        : `rgba(244, 152, 62, ${a * 0.8})`;
      c.lineWidth = Math.max(1, 2.8 - i * 0.35);
      c.beginPath();
      c.ellipse(876, 492, r * 1.18, r * 0.68, -0.06, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
}

function drawKeyboxAndKeys(c, pressAmt) {
  // Subtle shadow under keybox
  c.fillStyle = 'rgba(0,0,0,0.48)';
  c.beginPath();
  c.roundRect(114, 376, 476, 114, 10);
  c.fill();

  // Pegbox scroll at far left
  c.save();
  const pegGrad = c.createLinearGradient(86, 360, 148, 498);
  pegGrad.addColorStop(0, '#3a271c');
  pegGrad.addColorStop(1, '#1a110c');
  c.fillStyle = pegGrad;
  c.beginPath();
  c.roundRect(78, 372, 66, 102, 16);
  c.fill();
  c.strokeStyle = '#9b7444';
  c.lineWidth = 1.4;
  c.stroke();
  // Carved boxwood tuning pegs
  [386, 412, 438, 462].forEach((py, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    const tx = idx % 2 === 0 ? 104 : 114;
    c.fillStyle = '#d7be92';
    c.beginPath();
    c.ellipse(tx, py + dir * 2, 7.5, 4.2, dir * 0.25, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#241810';
    c.beginPath();
    c.arc(tx, py, 2.2, 0, Math.PI * 2);
    c.fill();
  });
  c.restore();

  // Open-top cutaway ebony keybox cavity
  const boxGrad = c.createLinearGradient(136, 364, 136, 476);
  boxGrad.addColorStop(0, '#2e221b');
  boxGrad.addColorStop(0.25, '#19120d');
  boxGrad.addColorStop(0.85, '#140e0a');
  boxGrad.addColorStop(1, '#31231b');
  c.fillStyle = boxGrad;
  c.beginPath();
  c.roundRect(136, 366, 444, 108, 8);
  c.fill();
  c.strokeStyle = '#a67d47';
  c.lineWidth = 1.5;
  c.stroke();

  // Keybox top brass hinge rails
  c.fillStyle = '#c89d58';
  c.fillRect(148, 368, 420, 4);
  c.fillStyle = '#5c3c22';
  c.fillRect(148, 466, 420, 7);

  // Interior brass tangent pins / guide slots
  KEYS.forEach((k) => {
    c.strokeStyle = 'rgba(218, 178, 114, 0.2)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(k.x + 12, 382);
    c.lineTo(k.x + 12, 462);
    c.stroke();
  });

  // Draw sharp (ebony) keys extending upward from top rail (zero string crossing!)
  SHARPS.forEach((s) => {
    c.fillStyle = '#19130f';
    c.beginPath();
    c.roundRect(s.x, 326, 16, 40, 3);
    c.fill();
    c.strokeStyle = 'rgba(200, 160, 100, 0.35)';
    c.lineWidth = 0.8;
    c.stroke();
  });

  // Draw natural boxwood keys along top edge & animated interior tangents
  KEYS.forEach((k) => {
    const dep = k.press * pressAmt; // 0 = rest, 1 = fully pressed inward (down into keybox)
    const keyLen = 68 - dep * 14;
    const keyTop = 368 - keyLen;

    // Key shadow
    c.fillStyle = 'rgba(0,0,0,0.42)';
    c.beginPath();
    c.roundRect(k.x + 3, keyTop + 4, 24, keyLen, 4);
    c.fill();

    // Boxwood key shaft
    const kg = c.createLinearGradient(k.x, keyTop, k.x + 24, keyTop + keyLen);
    if (dep > 0.45) {
      kg.addColorStop(0, '#fff4dc');
      kg.addColorStop(0.5, '#f0cc84');
      kg.addColorStop(1, '#c58f42');
    } else {
      kg.addColorStop(0, '#ede2cc');
      kg.addColorStop(0.6, '#d6c4a3');
      kg.addColorStop(1, '#a9916d');
    }
    c.fillStyle = kg;
    c.beginPath();
    c.roundRect(k.x, keyTop, 24, keyLen, 4);
    c.fill();
    c.strokeStyle = dep > 0.45 ? '#ffe7a6' : '#6c583f';
    c.lineWidth = dep > 0.45 ? 1.5 : 1;
    c.stroke();

    // Crisp engraved key note on exposed top tip of pressed active keys
    if (dep > 0.5) {
      c.fillStyle = '#2d1a0b';
      c.font = '700 9px "Inter Var", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(k.note, k.x + 12, keyTop + 14);
    }

    // Wooden/brass tangent blade sliding inside keybox downward toward chanterelle (y = 408)
    const tangentY = 382 + dep * 22;
    const tangentTilt = (1 - dep) * -0.22;
    c.save();
    c.translate(k.x + 12, tangentY);
    c.rotate(tangentTilt);
    c.fillStyle = dep > 0.45 ? '#f0c06c' : '#8a6f4d';
    c.beginPath();
    c.roundRect(-4.5, -10, 9, 26, 2);
    c.fill();
    c.strokeStyle = dep > 0.45 ? '#fff2cc' : '#3a2b1d';
    c.lineWidth = 1;
    c.stroke();
    c.restore();

    // Glow glint right at the active pinching contact on chanterelle (G4)
    if (k.note === 'G4' && dep > 0.35) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = dep * 0.85;
      c.drawImage(glowIvory, k.x + 12 - 34, 412 - 34, 68, 68);
      c.restore();
    }
  });
}

function drawRosinedWheel(c, crankAngle, frictionAmt) {
  const wx = 690;
  const wy = 440;
  const rx = 28;
  const ry = 104;

  // Back side of wheel inside cavity
  c.save();
  // Rosin friction glow bloom behind rim
  if (frictionAmt > 0.05) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.25 + frictionAmt * 0.55;
    c.drawImage(glowAmber, wx - 118, wy - 122, 236, 244);
    c.restore();
  }

  // Wheel thickness edge (wooden cylinder rim facing right)
  const rimGrad = c.createLinearGradient(wx - rx, wy - ry, wx + rx, wy + ry);
  rimGrad.addColorStop(0, '#f3e5c7'); // chalky rosin highlight top
  rimGrad.addColorStop(0.28, '#d9b27a');
  rimGrad.addColorStop(0.6, '#b37a42');
  rimGrad.addColorStop(1, '#71441f');
  c.fillStyle = rimGrad;
  c.beginPath();
  c.ellipse(wx + 8, wy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();

  // Front face of pearwood wheel
  const faceGrad = c.createLinearGradient(wx - rx, wy - ry, wx + rx, wy + ry);
  faceGrad.addColorStop(0, '#ead8b6');
  faceGrad.addColorStop(0.45, '#be8c54');
  faceGrad.addColorStop(1, '#6c421e');
  c.fillStyle = faceGrad;
  c.beginPath();
  c.ellipse(wx - 4, wy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#f8ecd0';
  c.lineWidth = 2.6;
  c.stroke();

  // Rotating rosin texture streaks & wood spokes along rim circumference
  c.save();
  c.beginPath();
  c.ellipse(wx - 4, wy, rx - 3, ry - 4, 0, 0, Math.PI * 2);
  c.clip();
  for (let i = 0; i < 16; i++) {
    const a = crankAngle * 2.2 + (i / 16) * Math.PI * 2;
    const sy = wy + Math.sin(a) * (ry - 4);
    const depth = Math.cos(a);
    if (depth > -0.15) {
      c.strokeStyle = `rgba(255, 244, 212, ${0.14 + depth * 0.42})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(wx - rx, sy);
      c.lineTo(wx + rx, sy + 2);
      c.stroke();
    }
  }
  // Rosin chalk dust coating band
  c.fillStyle = `rgba(250, 240, 214, ${0.26 + frictionAmt * 0.2})`;
  c.fillRect(wx - rx, wy - ry, 16, ry * 2);
  c.restore();

  // Center axle cap on wheel
  c.fillStyle = '#3b2412';
  c.beginPath();
  c.ellipse(wx - 4, wy, 7, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e5bd73';
  c.lineWidth = 1.4;
  c.stroke();
  c.restore();
}

function drawStringsAndBuzzBridge(c, p, pressAmt, buzzAmt) {
  const wheelX = 690;
  const g4X = 342; // G4 active tangent x
  const nutX = 122;
  const tailX = 1038;

  // 1 & 2. Chanterelle melody strings
  [408, 424].forEach((sy, idx) => {
    const isStopped = pressAmt > 0.4;
    // Dead segment left of tangent
    c.strokeStyle = isStopped ? 'rgba(218, 200, 166, 0.45)' : 'rgba(246, 232, 200, 0.9)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(nutX, sy);
    c.lineTo(isStopped ? g4X : tailX, sy);
    c.stroke();

    // Active vibrating stopped segment between G4 tangent and wheel
    if (isStopped) {
      c.strokeStyle = '#fff5d8';
      c.lineWidth = 2.1;
      const amp = 4.2 * pressAmt + 2.5 * buzzAmt;
      for (let g = -2; g <= 2; g++) {
        c.globalAlpha = g === 0 ? 0.95 : 0.28;
        c.beginPath();
        for (let x = g4X; x <= wheelX; x += 6) {
          const u = (x - g4X) / (wheelX - g4X);
          const wave = Math.sin(u * Math.PI) * amp * (g === 0 ? 0.4 : g * 0.48) * Math.sin(u * Math.PI * 3 + p * 22);
          if (x === g4X) c.moveTo(x, sy + wave);
          else c.lineTo(x, sy + wave);
        }
        c.stroke();
      }
      c.globalAlpha = 1;
      // Quiet continuation to tailpiece
      c.strokeStyle = 'rgba(245, 228, 190, 0.85)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(wheelX, sy);
      c.lineTo(tailX, sy);
      c.stroke();
    }
    // Rosin bow spark at wheel kiss point
    if (idx === 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.28 + buzzAmt * 0.55;
      c.drawImage(glowIvory, wheelX - 24, sy - 24, 48, 48);
      c.restore();
    }
  });

  // 3. Bourdon drone string
  const bourdonY = 456;
  c.strokeStyle = '#e0b774';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(nutX, bourdonY);
  c.lineTo(tailX, bourdonY);
  c.stroke();

  // 4. Hero Trompette drone string passing over the loose CHIEN buzz bridge
  const trompY = 492;
  const chienX = 876;

  // Small mortise shelf / foot pad for the loose bridge on soundboard
  c.fillStyle = '#3d2210';
  c.beginPath();
  c.roundRect(chienX - 24, trompY + 12, 48, 11, 3);
  c.fill();
  c.strokeStyle = '#b98948';
  c.lineWidth = 1;
  c.stroke();

  // Multi-ghost vibrating string blur envelope (explodes in Stop 2!)
  if (buzzAmt > 0.04) {
    const peakAmp = CONFIG.buzzAmplitude * buzzAmt;

    // Warm golden ambient glow hugging the buzzing string
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = buzzAmt * 0.55;
    c.drawImage(glowEmber, chienX - 180, trompY - 96, 360, 192);
    c.restore();

    // Soft envelope fill between upper and lower standing wave arcs
    const envGrad = c.createLinearGradient(wheelX, trompY, tailX, trompY);
    envGrad.addColorStop(0, `rgba(255, 200, 108, ${0.06 * buzzAmt})`);
    envGrad.addColorStop(0.55, `rgba(255, 224, 148, ${0.26 * buzzAmt})`);
    envGrad.addColorStop(1, `rgba(255, 166, 72, ${0.05 * buzzAmt})`);
    c.fillStyle = envGrad;
    c.beginPath();
    for (let x = wheelX; x <= tailX; x += 8) {
      const u = (x - wheelX) / (tailX - wheelX);
      const env = Math.pow(Math.sin(u * Math.PI), 0.78) * peakAmp;
      if (x === wheelX) c.moveTo(x, trompY - env);
      else c.lineTo(x, trompY - env);
    }
    for (let x = tailX; x >= wheelX; x -= 8) {
      const u = (x - wheelX) / (tailX - wheelX);
      const env = Math.pow(Math.sin(u * Math.PI), 0.78) * peakAmp;
      c.lineTo(x, trompY + env);
    }
    c.closePath();
    c.fill();

    // Crisp layered motion-blur ghost strings
    c.save();
    c.lineCap = 'round';
    buzzGhosts.forEach((g) => {
      c.strokeStyle = g.t > 0
        ? `rgba(255, 240, 196, ${g.alpha * buzzAmt})`
        : `rgba(244, 162, 68, ${g.alpha * buzzAmt})`;
      c.lineWidth = g.width;
      c.beginPath();
      for (let x = wheelX; x <= tailX; x += 6) {
        const u = (x - wheelX) / (tailX - wheelX);
        const yOff =
          Math.pow(Math.sin(u * Math.PI), 0.8) *
          peakAmp *
          g.t *
          (0.68 + 0.32 * Math.sin(u * Math.PI * g.freq + p * 38));
        if (x === wheelX) c.moveTo(x, trompY + yOff);
        else c.lineTo(x, trompY + yOff);
      }
      c.stroke();
    });
    c.restore();
  }

  // Core solid wound bronze trompette string
  c.strokeStyle = buzzAmt > 0.3 ? '#fff3cf' : '#e6bd78';
  c.lineWidth = 3.0;
  c.beginPath();
  c.moveTo(nutX, trompY);
  c.lineTo(wheelX, trompY);
  if (buzzAmt > 0.15) {
    for (let x = wheelX; x <= tailX; x += 8) {
      const u = (x - wheelX) / (tailX - wheelX);
      const w = Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 5 + p * 40) * 5.2 * buzzAmt;
      c.lineTo(x, trompY + w);
    }
  } else {
    c.lineTo(tailX, trompY);
  }
  c.stroke();

  // Loose CHIEN (dog) wedge bridge — rattles with double-exposure ghosting!
  const drawChienShape = (tx, ty, rot, alpha, isGhost) => {
    c.save();
    c.translate(tx, ty);
    c.rotate(rot);
    c.globalAlpha = alpha;
    // Triangular maple/brass wedge standing up under trompette string
    const wg = c.createLinearGradient(-16, -24, 16, 16);
    wg.addColorStop(0, isGhost ? '#ffda92' : '#f2d396');
    wg.addColorStop(0.55, isGhost ? '#e69b42' : '#c99344');
    wg.addColorStop(1, '#6f4318');
    c.fillStyle = wg;
    c.beginPath();
    c.moveTo(-18, 12);
    c.lineTo(-9, -18);
    c.lineTo(13, -10);
    c.lineTo(18, 12);
    c.closePath();
    c.fill();
    c.strokeStyle = isGhost ? 'rgba(255,244,210,0.7)' : '#3d220c';
    c.lineWidth = isGhost ? 1 : 1.5;
    c.stroke();
    // Brass notch saddle holding string
    if (!isGhost) {
      c.fillStyle = '#f5dd9d';
      c.fillRect(-10, -20, 22, 4);
    }
    c.restore();
  };

  if (buzzAmt > 0.1) {
    // 5 high-speed chatter ghost exposures showing bridge bouncing off spruce belly
    const ghosts = [
      { dy: -11, dx: -5, rot: -0.26, a: 0.28 },
      { dy: -7, dx: 6, rot: 0.22, a: 0.34 },
      { dy: -15, dx: 2, rot: -0.14, a: 0.22 },
      { dy: -4, dx: -7, rot: -0.18, a: 0.32 },
      { dy: -9, dx: 4, rot: 0.14, a: 0.26 },
    ];
    ghosts.forEach((g) => {
      drawChienShape(chienX + g.dx * buzzAmt, trompY + g.dy * buzzAmt, g.rot * buzzAmt, g.a * buzzAmt, true);
    });
    // Slap impact flash under the vibrating foot
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.65 * buzzAmt;
    c.drawImage(glowIvory, chienX - 38, trompY + 12 - 14, 76, 28);
    c.restore();
  }

  // Primary sharp chien wedge
  const activeTilt = buzzAmt > 0.1 ? -0.11 * buzzAmt : 0;
  const activeLift = buzzAmt > 0.1 ? -4.5 * buzzAmt : 0;
  drawChienShape(chienX, trompY + activeLift, activeTilt, 1, false);
}

function drawCrankAssembly(c, p, crankAngle, buzzAmt) {
  const ax = 1094;
  const ay = 442;
  const armLen = 78;
  const hx = ax + Math.cos(crankAngle) * armLen;
  const hy = ay + Math.sin(crankAngle) * armLen;

  // Sweep torque arc behind crank handle
  const arcSpan = lerp(0.85, 2.35, p);
  c.save();
  c.strokeStyle = buzzAmt > 0.35 ? 'rgba(255, 206, 108, 0.72)' : 'rgba(223, 168, 88, 0.42)';
  c.lineWidth = lerp(2.2, 5.5, buzzAmt);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(ax, ay, armLen, crankAngle - arcSpan, crankAngle);
  c.stroke();

  // Secondary crisp speed streaks during wrist snap (Stop 2)
  if (buzzAmt > 0.15) {
    c.strokeStyle = `rgba(255, 240, 198, ${0.55 * buzzAmt})`;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(ax, ay, armLen + 14, crankAngle - 1.45, crankAngle - 0.1);
    c.stroke();
    c.beginPath();
    c.arc(ax, ay, armLen - 12, crankAngle - 1.05, crankAngle - 0.05);
    c.stroke();
  }
  c.restore();

  // Crank axle housing collar
  c.fillStyle = '#2d1c11';
  c.beginPath();
  c.arc(ax, ay, 18, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#dfae60';
  c.lineWidth = 2.4;
  c.stroke();

  // S-curved forged brass crank arm
  const midX = (ax + hx) * 0.5 - Math.sin(crankAngle) * 14;
  const midY = (ay + hy) * 0.5 + Math.cos(crankAngle) * 14;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.lineWidth = 14;
  c.beginPath();
  c.moveTo(ax + 4, ay + 6);
  c.quadraticCurveTo(midX + 4, midY + 6, hx + 4, hy + 6);
  c.stroke();

  const armGrad = c.createLinearGradient(ax, ay, hx, hy);
  armGrad.addColorStop(0, '#a87834');
  armGrad.addColorStop(0.5, '#f2cc7c');
  armGrad.addColorStop(1, '#b88439');
  c.strokeStyle = armGrad;
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(ax, ay);
  c.quadraticCurveTo(midX, midY, hx, hy);
  c.stroke();
  c.restore();

  // Turned ivory/boxwood crank handle knob
  c.save();
  if (buzzAmt > 0.3) {
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.45 * buzzAmt;
    c.drawImage(glowAmber, hx - 42, hy - 42, 84, 84);
  }
  c.restore();

  c.fillStyle = '#f2e6cf';
  c.beginPath();
  c.arc(hx, hy, 15, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#75532a';
  c.lineWidth = 2.2;
  c.stroke();
  c.fillStyle = '#b98d4b';
  c.beginPath();
  c.arc(hx, hy, 5.5, 0, Math.PI * 2);
  c.fill();
}

function drawRosinDust(c, p, buzzAmt) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const count = Math.floor(lerp(42, rosinMotes.length, clamp(p * 1.15)));
  for (let i = 0; i < count; i++) {
    const m = rosinMotes[i];
    const originX = m.bridge ? 876 : 692;
    const originY = m.bridge ? 492 : 420;
    const travel = ((m.phase + p * (m.bridge ? 2.4 : 1.7)) % 1);
    const dist = m.speed * travel * (0.45 + 0.85 * buzzAmt + (m.bridge ? 0.3 : 0));
    const px = originX + Math.cos(m.angle) * dist * 1.15;
    const py = originY + Math.sin(m.angle) * dist * 0.55 + m.lift * travel * 0.55;
    const fade = Math.sin(travel * Math.PI);
    const alpha = fade * (m.bridge ? 0.65 * buzzAmt : 0.25 + p * 0.45);
    if (alpha <= 0.02) continue;
    c.fillStyle = m.warm > 0.45
      ? `rgba(255, 232, 174, ${alpha})`
      : `rgba(244, 174, 86, ${alpha})`;
    c.beginPath();
    c.arc(px, py, m.size * (0.7 + travel * 0.5), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function render(progress) {
  const p = clamp(progress, 0, 1);

  // Clear full-bleed viewport & paint workshop background
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#110c09';
  ctx.fillRect(0, 0, viewW, viewH);

  // Uniform fit virtual 1280x720 composition inside viewport
  const scale = Math.min(viewW / VW, viewH / VH);
  const ox = (viewW - VW * scale) * 0.5;
  const oy = (viewH - VH * scale) * 0.5;

  // Ambient bench texture across full screen
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.drawImage(benchTex, 0, 0, viewW, viewH);
  ctx.restore();

  // Compute state envelopes for crisp 3-still story
  const pressAmt = smoothstep(0.14, 0.5, p);
  const buzzAmt = smoothstep(0.55, 0.96, p);
  const crankAngle = -0.35 + p * Math.PI * 2 * CONFIG.crankTurns;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Dramatic stage spotlight shifting from wheel -> keybox -> glowing buzz bridge
  const spotX = p < 0.5 ? lerp(690, 420, p * 2) : lerp(420, 880, (p - 0.5) * 2);
  const spotY = p < 0.5 ? lerp(430, 450, p * 2) : lerp(450, 470, (p - 0.5) * 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = lerp(0.32, 0.62, buzzAmt);
  ctx.drawImage(buzzAmt > 0.35 ? glowEmber : glowAmber, spotX - 460, spotY - 340, 920, 680);
  ctx.restore();

  // Draw instrument layers
  drawBodyAndSoundboard(ctx, p, buzzAmt);
  drawKeyboxAndKeys(ctx, pressAmt);
  drawRosinedWheel(ctx, crankAngle, clamp(0.25 + p * 0.85));
  drawStringsAndBuzzBridge(ctx, p, pressAmt, buzzAmt);
  drawCrankAssembly(ctx, p, crankAngle, buzzAmt);
  drawRosinDust(ctx, p, buzzAmt);

  // Clean editorial diagram callouts (well clear of top-left copy, top-right chip & instrument body)
  const c0Alpha = 1 - smoothstep(0.24, 0.42, p);
  const c1Alpha = smoothstep(0.32, 0.48, p) * (1 - smoothstep(0.68, 0.84, p));
  const c2Alpha = smoothstep(0.7, 0.9, p);

  drawCallout(ctx, 690, 336, 690, 250, 'ROSINED PEARWOOD WHEEL', 'Continuous bow rim · open strings', c0Alpha, 'left', '#e8c484');
  drawCallout(ctx, 1110, 366, 1110, 262, 'CRANK ARM', 'Steady rotation', c0Alpha, 'center', '#e8c484');

  drawCallout(ctx, 342, 408, 342, 256, 'TANGENT BLADE ENGAGED', 'Chanterelle stopped at G4', c1Alpha, 'center', '#ffe4a8');
  drawCallout(ctx, 342, 492, 342, 576, 'TROMPETTE & BOURDON', 'Clear below melody keys', c1Alpha, 'left', '#f0c678');

  drawCallout(ctx, 876, 472, 876, 258, 'LOOSE CHIEN BRIDGE', 'Rattles against spruce belly · 220 Hz buzz', c2Alpha, 'center', '#ffe5a3');
  drawCallout(ctx, 830, 520, 830, 622, 'TROMPETTE BLUR ENVELOPE', 'Wrist snap spikes torque into chatter', c2Alpha, 'center', '#f5a956');

  ctx.restore();
}

function updateHUD(progress) {
  const p = clamp(progress, 0, 1);
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.3) {
    phaseLabel.textContent = '01 / Rosined Wheel';
    rpmVal.textContent = `${Math.round(lerp(28, 38, p / 0.3))} RPM`;
    noteVal.textContent = 'D4 open';
    buzzVal.textContent = 'Seated';
    stateCaption.textContent = 'Continuous rosin bow · keys retracted';
  } else if (p < 0.72) {
    phaseLabel.textContent = '02 / Tangents Engaged';
    rpmVal.textContent = `${Math.round(lerp(38, 52, (p - 0.3) / 0.42))} RPM`;
    noteVal.textContent = 'G4 stopped';
    buzzVal.textContent = 'Primed';
    stateCaption.textContent = 'Boxwood keys depressed · tangent pinches chanterelle';
  } else {
    phaseLabel.textContent = '03 / Chien Buzzing';
    rpmVal.textContent = `${Math.round(lerp(52, 86, (p - 0.72) / 0.28))} RPM`;
    noteVal.textContent = 'G4 + D3';
    buzzVal.textContent = '220 Hz';
    stateCaption.textContent = 'Wrist snap torque · loose bridge rattles into blur';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
}

const proxy = { p: 0 };
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

resize();
render(0);
updateHUD(0);

document.fonts?.load('600 11px "Inter Var"').then(() => {
  render(proxy.p);
});

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? true : CONFIG.scrub,
  },
  onUpdate: () => {
    render(proxy.p);
    updateHUD(proxy.p);
  },
});

window.addEventListener('resize', () => {
  resize();
  ScrollTrigger.refresh();
  render(proxy.p);
});
