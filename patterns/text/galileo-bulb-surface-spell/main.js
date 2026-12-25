import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WORD = 'KELVIN';
const START_TEMP = 32.0;
const END_TEMP = 18.0;
const SCRUB = 0.65;

const LOGICAL_W = 1120;
const LOGICAL_H = 420;
const CYL_X = 112;
const CYL_W = 960;
const CYL_TOP = 38;
const CYL_H = 342;
const CYL_BOT = CYL_TOP + CYL_H;
const WATER_Y = 104;
const FLOOR_Y = 304;

const canvas = document.getElementById('vesselCanvas');
const ctx = canvas.getContext('2d');
const tempValEl = document.getElementById('tempVal');
const floatValEl = document.getElementById('floatVal');
const tempFillEl = document.getElementById('tempFill');
const stateNoteEl = document.getElementById('stateNote');
const spelledRailEl = document.getElementById('spelledRail');

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = Math.round(LOGICAL_W * dpr);
canvas.height = Math.round(LOGICAL_H * dpr);

// Build bottom spelled indicator rail
const railSpans = [...WORD].map(() => {
  const s = document.createElement('span');
  s.className = 'dim';
  s.textContent = '_';
  spelledRailEl.appendChild(s);
  return s;
});

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgba(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

// Deterministic 14 bulbs: 6 surfaced headline bulbs (11°–16°), 8 sinking warm bulbs (19.5°–30°)
const bulbs = [
  // Surfaced headline bulbs (KE L V I N)
  {
    char: 'K', tag: 16, keep: true, r: 34, hue: '#74d1c2', inner: [42, 148, 138],
    cx: 312, cy: 162, tx: 248, ty: 158, tilt0: -0.18, depth: 0.9,
  },
  {
    char: 'E', tag: 15, keep: true, r: 34, hue: '#e5be6d', inner: [176, 132, 52],
    cx: 486, cy: 150, tx: 386, ty: 158, tilt0: 0.14, depth: 0.95,
  },
  {
    char: 'L', tag: 14, keep: true, r: 34, hue: '#7dc3df', inner: [48, 118, 152],
    cx: 604, cy: 170, tx: 524, ty: 158, tilt0: -0.12, depth: 0.88,
  },
  {
    char: 'V', tag: 13, keep: true, r: 34, hue: '#9bd19b', inner: [68, 134, 82],
    cx: 696, cy: 148, tx: 662, ty: 158, tilt0: 0.2, depth: 0.92,
  },
  {
    char: 'I', tag: 12, keep: true, r: 34, hue: '#c5d6e8', inner: [108, 128, 158],
    cx: 794, cy: 172, tx: 800, ty: 158, tilt0: -0.16, depth: 0.86,
  },
  {
    char: 'N', tag: 11, keep: true, r: 34, hue: '#e6b29a', inner: [168, 102, 78],
    cx: 882, cy: 156, tx: 938, ty: 158, tilt0: 0.15, depth: 0.94,
  },

  // Sinking warm-tagged distractor bulbs (drop in order from 30° down to 19.5°)
  {
    char: 'A', tag: 30.0, keep: false, r: 27, hue: '#df7850', inner: [176, 74, 42],
    cx: 396, cy: 146, fx: 202, fy: FLOOR_Y, tilt0: 0.1, sinkTilt: 0.24, depth: 0.65,
  },
  {
    char: 'R', tag: 28.5, keep: false, r: 27, hue: '#c95c68', inner: [152, 54, 68],
    cx: 544, cy: 196, fx: 312, fy: FLOOR_Y + 2, tilt0: -0.15, sinkTilt: -0.22, depth: 0.6,
  },
  {
    char: 'S', tag: 27.0, keep: false, r: 26, hue: '#d8914f', inner: [162, 92, 38],
    cx: 452, cy: 204, fx: 422, fy: FLOOR_Y + 1, tilt0: 0.22, sinkTilt: 0.2, depth: 0.72,
  },
  {
    char: 'O', tag: 25.5, keep: false, r: 27, hue: '#b56e8c', inner: [128, 62, 92],
    cx: 650, cy: 202, fx: 532, fy: FLOOR_Y + 2, tilt0: -0.11, sinkTilt: -0.18, depth: 0.68,
  },
  {
    char: 'M', tag: 24.0, keep: false, r: 26, hue: '#c87e5a', inner: [150, 76, 48],
    cx: 744, cy: 198, fx: 642, fy: FLOOR_Y + 1, tilt0: 0.16, sinkTilt: 0.22, depth: 0.62,
  },
  {
    char: 'T', tag: 22.5, keep: false, r: 27, hue: '#a66b52', inner: [124, 68, 46],
    cx: 356, cy: 194, fx: 752, fy: FLOOR_Y + 2, tilt0: -0.2, sinkTilt: -0.2, depth: 0.58,
  },
  {
    char: 'D', tag: 21.0, keep: false, r: 26, hue: '#be894e', inner: [142, 90, 42],
    cx: 836, cy: 198, fx: 862, fy: FLOOR_Y + 1, tilt0: 0.12, sinkTilt: 0.18, depth: 0.66,
  },
  {
    char: 'U', tag: 19.5, keep: false, r: 26, hue: '#9d6a75', inner: [118, 64, 76],
    cx: 266, cy: 184, fx: 972, fy: FLOOR_Y + 2, tilt0: -0.14, sinkTilt: -0.2, depth: 0.64,
  },
];

// Ambient seeded micro-bubbles
const ambientBubbles = Array.from({ length: 34 }, (_, i) => ({
  x: CYL_X + 36 + ((i * 197) % (CYL_W - 72)),
  baseY: WATER_Y + 18 + ((i * 83) % (CYL_BOT - WATER_Y - 38)),
  r: 1.4 + (i % 4) * 0.75,
  speed: 0.6 + (i % 5) * 0.22,
}));

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBrassCap(x, w, isLeft) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  if (isLeft) {
    g.addColorStop(0, '#5a4220');
    g.addColorStop(0.28, '#cba55c');
    g.addColorStop(0.58, '#e6cb8c');
    g.addColorStop(0.84, '#8b6830');
    g.addColorStop(1, '#3d2c14');
  } else {
    g.addColorStop(0, '#3d2c14');
    g.addColorStop(0.18, '#967238');
    g.addColorStop(0.52, '#e6cb8c');
    g.addColorStop(0.78, '#b8924e');
    g.addColorStop(1, '#4c371a');
  }
  ctx.save();
  drawRoundedRect(x, CYL_TOP - 8, w, CYL_H + 16, 6);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(24, 16, 6, 0.75)';
  ctx.stroke();

  // Machined brass rivets
  const rx = x + w / 2;
  for (let i = 0; i < 6; i++) {
    const ry = CYL_TOP + 24 + i * 58;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#3f2e16';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx - 0.8, ry - 0.8, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#f2deb0';
    ctx.fill();
  }
  ctx.restore();
}

function drawThermometer(temp, coolT) {
  const tx = 44;
  const topY = CYL_TOP + 16;
  const botY = CYL_BOT - 36;
  const colH = botY - topY;
  const norm = clamp01((temp - 16) / (34 - 16));
  const fillY = botY - norm * colH;

  // Back plate
  ctx.save();
  drawRoundedRect(14, CYL_TOP - 4, 68, CYL_H + 8, 5);
  ctx.fillStyle = '#121a20';
  ctx.fill();
  ctx.strokeStyle = 'rgba(213, 178, 110, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Scale ticks 34° down to 16°
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let deg = 16; deg <= 34; deg += 2) {
    const dNorm = (deg - 16) / (34 - 16);
    const y = botY - dNorm * colH;
    const major = deg % 4 === 0 || deg === 18 || deg === 32;
    ctx.beginPath();
    ctx.moveTo(tx - (major ? 10 : 6), y);
    ctx.lineTo(tx - 2, y);
    ctx.strokeStyle = major ? 'rgba(242,234,216,0.68)' : 'rgba(242,234,216,0.28)';
    ctx.lineWidth = major ? 1.2 : 0.8;
    ctx.stroke();
    if (deg % 4 === 0 || deg === 18) {
      ctx.fillStyle = major ? '#d8c599' : '#8ea0aa';
      ctx.fillText(`${deg}°`, tx - 13, y);
    }
  }

  // Glass stem tube
  drawRoundedRect(tx, topY, 10, colH + 14, 5);
  ctx.fillStyle = 'rgba(220, 238, 245, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 238, 245, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Liquid column tint
  const colColor = lerpRGB([224, 123, 79], [104, 184, 201], coolT);
  drawRoundedRect(tx + 2, fillY, 6, botY - fillY + 14, 3);
  ctx.fillStyle = rgba(colColor, 0.94);
  ctx.fill();

  // Bottom mercury bulb
  ctx.beginPath();
  ctx.arc(tx + 5, botY + 18, 10, 0, Math.PI * 2);
  ctx.fillStyle = rgba(colColor, 0.96);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,245,220,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tx + 2, botY + 15, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.fill();

  ctx.restore();
}

function drawBulb(b, x, y, tilt, alpha, highlight, settledT) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = alpha;

  const r = b.r;

  // Top brass bail ring & glass neck
  ctx.strokeStyle = '#d5b26e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -r - 6, 4.2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#c59d54';
  drawRoundedRect(-6, -r - 3, 12, 6, 2);
  ctx.fill();

  // Fine chain wire to temperature medallion tag
  ctx.strokeStyle = 'rgba(213,178,110,0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.lineTo(0, r + 10);
  ctx.stroke();

  // Brass temperature medallion tag
  const tagY = r + 21;
  ctx.beginPath();
  ctx.arc(0, tagY, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = b.keep
    ? (settledT > 0.5 ? '#c9a660' : '#967b44')
    : '#5b4430';
  ctx.fill();
  ctx.strokeStyle = b.keep ? '#f2e0ad' : 'rgba(235,190,150,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = b.keep ? '#18130a' : '#ecd4c2';
  ctx.font = '700 8.8px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Number.isInteger(b.tag) ? b.tag : b.tag.toFixed(0)}°`, 0, tagY + 0.5);

  // Drop halo for surfaced headline lenses
  if (highlight > 0.02) {
    const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.65);
    glow.addColorStop(0, rgba(b.inner, 0.34 * highlight));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
  }

  // Spherical glass lens body
  const sphereGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
  sphereGrad.addColorStop(0, `rgba(255,255,255,${b.keep ? 0.48 : 0.28})`);
  sphereGrad.addColorStop(0.45, rgba(b.inner, b.keep ? 0.46 : 0.42));
  sphereGrad.addColorStop(0.84, rgba(b.inner, b.keep ? 0.8 : 0.72));
  sphereGrad.addColorStop(1, 'rgba(8, 16, 22, 0.86)');

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = sphereGrad;
  ctx.fill();

  // Internal tinted meniscus crescent inside bulb
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
  ctx.clip();

  ctx.beginPath();
  ctx.ellipse(0, r * 0.58, r * 1.05, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(b.inner, b.keep ? 0.52 : 0.58);
  ctx.fill();

  // Subtle curved meniscus bright line inside the little lens
  ctx.beginPath();
  ctx.ellipse(0, r * 0.08, r * 0.9, r * 0.14, 0, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Diagonal lens sheen (drawn subtly behind glyph for sharp legibility)
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.38, r * 0.34, r * 0.15, -0.62, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-r * 0.54, -r * 0.04, r * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fill();

  // Magnified headline glyph inside lens
  ctx.fillStyle = b.keep ? '#fff9ee' : 'rgba(245, 228, 212, 0.78)';
  const fontSize = b.keep ? Math.round(r * 1.04) : Math.round(r * 0.82);
  ctx.font = `800 ${fontSize}px "Mona Sans Var", "Inter Var", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.char, 0, 1);
  ctx.restore();

  // Outer glass rim highlight
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = b.keep && settledT > 0.4 ? 1.8 : 1.2;
  ctx.strokeStyle = b.keep ? `rgba(248,242,226,${0.48 + 0.36 * settledT})` : 'rgba(245,222,200,0.3)';
  ctx.stroke();

  ctx.restore();
}

function render(p) {
  const progress = clamp01(p);
  const temp = lerp(START_TEMP, END_TEMP, progress);
  const coolT = smoothstep(0, 1, progress);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Outer vessel shadow
  ctx.save();
  drawRoundedRect(CYL_X - 8, CYL_TOP + 22, CYL_W + 16, CYL_H, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fill();
  ctx.restore();

  // Interior glass cylinder clip
  ctx.save();
  drawRoundedRect(CYL_X, CYL_TOP, CYL_W, CYL_H, 14);
  ctx.clip();

  // Upper dry air headspace inside cylinder
  const airGrad = ctx.createLinearGradient(0, CYL_TOP, 0, WATER_Y);
  airGrad.addColorStop(0, '#10181f');
  airGrad.addColorStop(1, '#19262f');
  ctx.fillStyle = airGrad;
  ctx.fillRect(CYL_X, CYL_TOP, CYL_W, WATER_Y - CYL_TOP + 4);

  // Fluid bath shifts warm amber-teal -> luminous sapphire-verdigris as it cools
  const topFluid = lerpRGB([56, 78, 86], [28, 92, 114], coolT);
  const midFluid = lerpRGB([34, 52, 62], [18, 62, 82], coolT);
  const botFluid = lerpRGB([18, 28, 34], [10, 34, 46], coolT);
  const fluidGrad = ctx.createLinearGradient(0, WATER_Y, 0, CYL_BOT);
  fluidGrad.addColorStop(0, rgba(topFluid, 0.96));
  fluidGrad.addColorStop(0.56, rgba(midFluid, 0.98));
  fluidGrad.addColorStop(1, rgba(botFluid, 1));
  ctx.fillStyle = fluidGrad;
  ctx.fillRect(CYL_X, WATER_Y, CYL_W, CYL_BOT - WATER_Y);

  // Subtle floor caustics
  for (let i = 0; i < 6; i++) {
    const cx = CYL_X + 120 + i * 145 + Math.sin(progress * 4.5 + i) * 18;
    const cg = ctx.createRadialGradient(cx, CYL_BOT - 8, 8, cx, CYL_BOT - 8, 96);
    cg.addColorStop(0, rgba(lerpRGB([205, 165, 108], [116, 206, 224], coolT), 0.14));
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - 100, CYL_BOT - 100, 200, 100);
  }

  // Subtle vertical cylinder measurement hairlines
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const gx = CYL_X + (CYL_W / 6) * i;
    ctx.beginPath();
    ctx.moveTo(gx, WATER_Y + 6);
    ctx.lineTo(gx, CYL_BOT - 10);
    ctx.stroke();
  }

  // Ambient micro-bubbles gently drifting upward
  ambientBubbles.forEach((mb, idx) => {
    const rise = ((progress * 110 * mb.speed) + idx * 9) % (CYL_BOT - WATER_Y - 22);
    const by = CYL_BOT - 14 - rise;
    const bx = mb.x + Math.sin(progress * 8 + idx) * 4;
    ctx.beginPath();
    ctx.arc(bx, by, mb.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(215, 240, 248, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });

  // Compute current position/sink state of every bulb
  let floatingCount = 0;
  const sinkList = [];
  const surfaceList = [];

  bulbs.forEach((b, idx) => {
    if (b.keep) {
      floatingCount += 1;
      const spreadT = smoothstep(0.14, 0.9, progress);
      const bob = Math.sin(progress * 10 + idx * 1.1) * (1 - spreadT * 0.55) * 4;
      const x = lerp(b.cx, b.tx, spreadT);
      const y = lerp(b.cy, b.ty, spreadT) + bob;
      const tilt = lerp(b.tilt0, 0, smoothstep(0.45, 0.94, progress));
      surfaceList.push({ b, x, y, tilt, alpha: 1, highlight: smoothstep(0.32, 0.9, progress) });
    } else {
      // Sinks cleanly when bath temperature cools past its tag threshold
      const sinkT = smoothstep(b.tag + 1.0, b.tag - 1.3, temp);
      if (sinkT < 0.72) floatingCount += 1;
      const easeSink = sinkT * sinkT * (3 - 2 * sinkT);
      const x = lerp(b.cx, b.fx, easeSink);
      const y = lerp(b.cy, b.fy, easeSink);
      const tilt = lerp(b.tilt0, b.sinkTilt, easeSink);
      const alpha = lerp(0.95, 0.42, smoothstep(0.5, 1, sinkT));
      sinkList.push({ b, x, y, tilt, alpha, sinkT });
    }
  });

  // Trailing bubble wakes for bulbs currently mid-descent
  sinkList.forEach(({ b, x, y, sinkT }) => {
    if (sinkT > 0.08 && sinkT < 0.92) {
      for (let k = 1; k <= 5; k++) {
        const by = y - b.r - k * 14 - Math.sin(sinkT * 8 + k) * 3;
        if (by > WATER_Y + 4) {
          const bx = x + Math.sin(k * 2.1 + sinkT * 6) * 8;
          ctx.beginPath();
          ctx.arc(bx, by, 1.8 + (5 - k) * 0.45, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(220, 245, 250, ${(0.58 - k * 0.08).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  });

  // Draw sinking / floor bulbs behind surfaced headline lenses
  sinkList.forEach((item) => {
    drawBulb(item.b, item.x, item.y, item.tilt, item.alpha, 0, 0);
  });

  // Wavy glowing meniscus line across the water surface
  ctx.beginPath();
  ctx.moveTo(CYL_X, WATER_Y);
  for (let x = CYL_X; x <= CYL_X + CYL_W; x += 24) {
    const wave = Math.sin((x - CYL_X) * 0.018 + progress * 6.2) * (2.6 - coolT * 1.1);
    ctx.lineTo(x, WATER_Y + wave);
  }
  ctx.strokeStyle = rgba(lerpRGB([236, 200, 146], [164, 232, 244], coolT), 0.72);
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Draw surfaced headline lens-bulbs in front
  const settledT = smoothstep(0.62, 0.96, progress);
  surfaceList.forEach((item) => {
    drawBulb(item.b, item.x, item.y, item.tilt, item.alpha, item.highlight, settledT);
  });

  // Subtle horizontal alignment hair-rule at final settle
  if (settledT > 0.05) {
    ctx.save();
    ctx.globalAlpha = settledT * 0.42;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(CYL_X + 56, 158);
    ctx.lineTo(CYL_X + CYL_W - 56, 158);
    ctx.strokeStyle = '#d5b26e';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Curved glass wall specular reflections
  const topGlare = ctx.createLinearGradient(0, CYL_TOP, 0, CYL_TOP + 54);
  topGlare.addColorStop(0, 'rgba(255,255,255,0.16)');
  topGlare.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = topGlare;
  ctx.fillRect(CYL_X, CYL_TOP + 12, CYL_W, 42);

  const botGlare = ctx.createLinearGradient(0, CYL_BOT - 38, 0, CYL_BOT);
  botGlare.addColorStop(0, 'rgba(255,255,255,0)');
  botGlare.addColorStop(1, 'rgba(205,235,245,0.16)');
  ctx.fillStyle = botGlare;
  ctx.fillRect(CYL_X, CYL_BOT - 38, CYL_W, 38);

  ctx.restore();

  // Outer borosilicate border rim
  drawRoundedRect(CYL_X, CYL_TOP, CYL_W, CYL_H, 14);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(220, 238, 245, 0.36)';
  ctx.stroke();

  // Left & right brass end-cap collars
  drawBrassCap(CYL_X - 16, 26, true);
  drawBrassCap(CYL_X + CYL_W - 10, 26, false);

  // Left thermometer assembly
  drawThermometer(temp, coolT);

  ctx.restore();

  // DOM readouts
  tempValEl.textContent = `${temp.toFixed(1)} °C`;
  const tempPct = clamp01((temp - 16) / (34 - 16));
  tempFillEl.style.transform = `scaleX(${tempPct.toFixed(3)})`;
  floatValEl.textContent = `${String(floatingCount).padStart(2, '0')} ${progress > 0.88 ? 'Surfaced' : 'Floating'}`;

  if (progress < 0.14) {
    stateNoteEl.textContent = 'Warm cluster suspended near meniscus · Scroll to cool';
  } else if (progress < 0.84) {
    stateNoteEl.textContent = 'Warm-tagged bulbs losing buoyancy and sinking to the base';
  } else {
    stateNoteEl.textContent = 'Surfaced lenses aligned at 18.0 °C · Headline isolated';
  }

  railSpans.forEach((span, i) => {
    const on = progress >= 0.62 + i * 0.045;
    span.textContent = on ? WORD[i] : '_';
    span.classList.toggle('dim', !on);
  });
}

(async () => {
  try {
    await Promise.all([
      document.fonts.load('800 34px "Mona Sans Var"'),
      document.fonts.load('700 10px "Inter Var"'),
    ]);
  } catch {
    // Fallback fonts still render cleanly
  }
  render(0);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    render(1);
  } else {
    const proxy = { p: 0 };
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
      },
      onUpdate: () => render(proxy.p),
    });
  }
})();
