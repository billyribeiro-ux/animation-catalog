import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const climberTag = document.getElementById('climberTag');
const altNum = document.getElementById('altNum');
const tagZone = document.getElementById('tagZone');
const tagSpeed = document.getElementById('tagSpeed');
const tagTemp = document.getElementById('tagTemp');
const phaseLabel = document.getElementById('phaseLabel');
const scaleFill = document.getElementById('scaleFill');
const scalePct = document.getElementById('scalePct');

const LW = 1280;
const LH = 720;
const TETHER_X = 768;

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Deterministic rich starfield (zero per-frame allocations)
const STARS = Array.from({ length: 240 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 18.3) * 24634.6345;
  const s3 = Math.sin(i * 419.2 + 91.1) * 19283.1234;
  const x = (s1 - Math.floor(s1)) * LW;
  const y = (s2 - Math.floor(s2)) * LH;
  const mag = s3 - Math.floor(s3);
  return {
    x,
    y,
    r: mag > 0.94 ? 2.1 : mag > 0.72 ? 1.35 : 0.85,
    alpha: 0.35 + mag * 0.65,
    tint: i % 9 === 0 ? '#ffdca0' : i % 7 === 0 ? '#a8d6ff' : '#ffffff',
  };
});

// Cloud wisps along the curved Earth globe
const CLOUDS = [
  { a: -0.34, rOff: 26, len: 0.14, w: 6 },
  { a: -0.18, rOff: 52, len: 0.16, w: 7 },
  { a: -0.05, rOff: 38, len: 0.12, w: 5 },
  { a: 0.09, rOff: 64, len: 0.18, w: 6.5 },
  { a: 0.24, rOff: 32, len: 0.15, w: 5.5 },
  { a: -0.26, rOff: 88, len: 0.13, w: 5 },
  { a: 0.16, rOff: 96, len: 0.11, w: 4.5 },
];

let currentProgress = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  render(currentProgress);
}

function drawSkyAndStars(p) {
  // Background shifts from rich twilight-cobalt near Earth to pure orbital night blue
  const sky = ctx.createLinearGradient(0, 0, 0, LH);
  const topR = Math.round(lerp(6, 2, p));
  const topG = Math.round(lerp(18, 6, p));
  const topB = Math.round(lerp(42, 16, p));
  const botR = Math.round(lerp(22, 6, p));
  const botG = Math.round(lerp(56, 15, p));
  const botB = Math.round(lerp(102, 34, p));
  sky.addColorStop(0, `rgb(${topR},${topG},${topB})`);
  sky.addColorStop(0.68, `rgb(${Math.round(lerp(12, 4, p))},${Math.round(lerp(32, 10, p))},${Math.round(lerp(64, 24, p))})`);
  sky.addColorStop(1, `rgb(${botR},${botG},${botB})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LW, LH);

  // Subtle milky-way dust band softly feathered in both axes (zero rectangular edge)
  const mwAlpha = smoothstep(0.32, 0.92, p) * 0.16;
  if (mwAlpha > 0.005) {
    ctx.save();
    ctx.translate(520, 260);
    ctx.rotate(-0.34);
    ctx.scale(2.8, 0.72);
    const mw = ctx.createRadialGradient(0, 0, 12, 0, 0, 280);
    mw.addColorStop(0, `rgba(175, 206, 255, ${mwAlpha.toFixed(3)})`);
    mw.addColorStop(0.45, `rgba(130, 168, 232, ${(mwAlpha * 0.55).toFixed(3)})`);
    mw.addColorStop(1, 'rgba(90, 130, 210, 0)');
    ctx.fillStyle = mw;
    ctx.beginPath();
    ctx.arc(0, 0, 280, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Stars brighten strongly as climber leaves atmosphere
  const starVis = lerp(0.18, 1.0, smoothstep(0.08, 0.65, p));
  for (const s of STARS) {
    // Low stars fade behind lower atmospheric haze at p = 0
    const yFade = p < 0.25 ? smoothstep(560, 180, s.y) : 1;
    const yShift = (s.y + p * 68) % LH;
    ctx.globalAlpha = s.alpha * starVis * yFade;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(s.x, yShift, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSunGlare(p) {
  // Warm sunlit limb glow pinned directly onto the curving upper-right Earth rim
  const tCurve = smoothstep(0, 1, p);
  const R = lerp(4200, 960, Math.pow(tCurve, 0.72));
  const peakY = lerp(552, 624, smoothstep(0.35, 1, p));
  const cx = 690;
  const cy = peakY + R;
  const sunAng = lerp(-Math.PI * 0.455, -Math.PI * 0.34, p);
  const sx = cx + Math.cos(sunAng) * R;
  const sy = cy + Math.sin(sunAng) * R;
  const glowR = lerp(220, 165, p);
  const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, glowR);
  g.addColorStop(0, `rgba(255, 246, 210, ${(lerp(0.6, 0.85, p)).toFixed(2)})`);
  g.addColorStop(0.24, `rgba(116, 204, 255, ${(lerp(0.34, 0.42, p)).toFixed(2)})`);
  g.addColorStop(1, 'rgba(40, 110, 240, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
  ctx.fill();
}

function drawEarth(p) {
  // Earth's visual radius pulls back dramatically from flat equatorial sea to grand orbital curve
  const tCurve = smoothstep(0, 1, p);
  const R = lerp(4200, 960, Math.pow(tCurve, 0.72));
  const peakY = lerp(552, 624, smoothstep(0.35, 1, p));
  const cx = 690;
  const cy = peakY + R;

  // Thin blue atmospheric scattering halo hugging the sunlit Earth rim
  const airThick = lerp(74, 24, smoothstep(0, 0.85, p));
  const atmo = ctx.createRadialGradient(cx, cy, R - 4, cx, cy, R + airThick);
  atmo.addColorStop(0, 'rgba(130, 218, 255, 0.92)');
  atmo.addColorStop(0.18, 'rgba(64, 174, 255, 0.72)');
  atmo.addColorStop(0.45, 'rgba(24, 108, 224, 0.30)');
  atmo.addColorStop(1, 'rgba(10, 42, 110, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(cx, cy, R + airThick, 0, Math.PI * 2);
  ctx.fill();

  // Solid Earth disk clip
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // Deep ocean gradient across the globe
  const ocean = ctx.createRadialGradient(cx + 260, peakY + 40, 40, cx, peakY + 260, 1100);
  ocean.addColorStop(0, '#1e5f9c');
  ocean.addColorStop(0.28, '#103b6b');
  ocean.addColorStop(0.7, '#091f3d');
  ocean.addColorStop(1, '#040e1f');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, peakY - 20, LW, LH - peakY + 60);

  // Organic coastal headlands visible only near liftoff (cleanly gone by p = 0.34)
  const coastAlpha = 1 - smoothstep(0.14, 0.34, p);
  if (coastAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = coastAlpha;
    // Left gentle sloping coastal peninsula (no hard vertical cliff cut)
    ctx.fillStyle = '#14242b';
    ctx.beginPath();
    ctx.moveTo(0, peakY + 46);
    ctx.quadraticCurveTo(160, peakY + 18, 330, peakY + 52);
    ctx.quadraticCurveTo(445, peakY + 76, 560, LH + 12);
    ctx.lineTo(0, LH + 12);
    ctx.closePath();
    ctx.fill();

    // Soft coastal rim highlight
    ctx.strokeStyle = 'rgba(182, 214, 202, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, peakY + 46);
    ctx.quadraticCurveTo(160, peakY + 18, 330, peakY + 52);
    ctx.quadraticCurveTo(445, peakY + 76, 560, LH + 12);
    ctx.stroke();

    // Right low headland gently sloping into ocean
    ctx.fillStyle = '#122128';
    ctx.beginPath();
    ctx.moveTo(920, LH + 12);
    ctx.quadraticCurveTo(1040, peakY + 66, 1140, peakY + 38);
    ctx.quadraticCurveTo(1215, peakY + 20, 1280, peakY + 32);
    ctx.lineTo(1280, LH + 12);
    ctx.closePath();
    ctx.fill();

    // Warm port & coastal light clusters along left shore
    ctx.fillStyle = 'rgba(255, 224, 150, 0.72)';
    for (let i = 0; i < 18; i++) {
      const lx = 44 + i * 18 + (i % 3) * 4;
      const ly = peakY + 52 + i * 2.1 + Math.sin(i * 1.4) * 7;
      ctx.fillRect(lx, ly, 2, 2);
    }

    // Soft feathered sunlight shimmer path across Pacific ocean water
    const glint = ctx.createRadialGradient(1040, peakY + 40, 12, 1020, peakY + 110, 210);
    glint.addColorStop(0, 'rgba(255, 232, 174, 0.26)');
    glint.addColorStop(0.5, 'rgba(110, 186, 255, 0.08)');
    glint.addColorStop(1, 'rgba(20, 60, 120, 0)');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.ellipse(1020, peakY + 86, 210, 110, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sweeping soft orbital cloud wisps curving gently with the planet
  const cloudAlpha = smoothstep(0.18, 0.65, p) * 0.28;
  if (cloudAlpha > 0.01) {
    ctx.lineCap = 'round';
    for (const c of CLOUDS) {
      const cr = R - c.rOff;
      ctx.strokeStyle = `rgba(218, 238, 255, ${cloudAlpha.toFixed(2)})`;
      ctx.lineWidth = c.w * 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, -Math.PI * 0.5 + c.a, -Math.PI * 0.5 + c.a + c.len);
      ctx.stroke();
    }
  }

  ctx.restore(); // end Earth clip

  // Razor-thin luminous sunlit rim & crisp blue air line
  ctx.strokeStyle = 'rgba(128, 214, 255, 0.92)';
  ctx.lineWidth = lerp(4.2, 2.6, p);
  ctx.beginPath();
  ctx.arc(cx, cy, R + 2, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 245, 208, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, R, -Math.PI * 0.54, -Math.PI * 0.30);
  ctx.stroke();
}

function drawSeaPlatform(p) {
  // Equatorial floating anchor platform drops out of frame as climber rises past low altitude
  const alpha = 1 - smoothstep(0.18, 0.46, p);
  if (alpha <= 0.01) return;

  const py = 562 + p * 680;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Reflections on ocean surface
  ctx.fillStyle = 'rgba(255, 214, 130, 0.14)';
  ctx.fillRect(TETHER_X - 88, py + 22, 176, 36);

  // Twin submerged buoyancy pontoons
  ctx.fillStyle = '#202b38';
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 108, py + 12, 72, 18, 4);
  ctx.roundRect(TETHER_X + 36, py + 12, 72, 18, 4);
  ctx.fill();

  // Truss columns
  ctx.strokeStyle = '#6f7e90';
  ctx.lineWidth = 3;
  [-74, -44, 44, 74].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(TETHER_X + ox, py + 14);
    ctx.lineTo(TETHER_X + ox * 0.85, py - 8);
    ctx.stroke();
  });

  // Main deck slab
  const deckG = ctx.createLinearGradient(TETHER_X - 118, py - 12, TETHER_X + 118, py + 4);
  deckG.addColorStop(0, '#3a4656');
  deckG.addColorStop(0.5, '#c4ceda');
  deckG.addColorStop(1, '#2b3544');
  ctx.fillStyle = deckG;
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 118, py - 12, 236, 16, 3);
  ctx.fill();

  // Anchor gantry tower cradling the base of the tether
  ctx.strokeStyle = '#d4dce6';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(TETHER_X - 42, py - 12);
  ctx.lineTo(TETHER_X - 12, py - 74);
  ctx.lineTo(TETHER_X + 12, py - 74);
  ctx.lineTo(TETHER_X + 42, py - 12);
  ctx.stroke();

  // Cross-bracing
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(212, 220, 230, 0.55)';
  ctx.beginPath();
  ctx.moveTo(TETHER_X - 30, py - 36);
  ctx.lineTo(TETHER_X + 22, py - 54);
  ctx.moveTo(TETHER_X + 30, py - 36);
  ctx.lineTo(TETHER_X - 22, py - 54);
  ctx.stroke();

  // Warm deck beacon lamps
  [-98, -60, 60, 98].forEach((ox) => {
    ctx.fillStyle = '#ffd978';
    ctx.beginPath();
    ctx.arc(TETHER_X + ox, py - 14, 2.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Upward laser power beam shimmering gently behind climber at liftoff
  const beam = ctx.createLinearGradient(TETHER_X, py - 12, TETHER_X, py - 240);
  beam.addColorStop(0, 'rgba(130, 220, 255, 0.42)');
  beam.addColorStop(1, 'rgba(130, 220, 255, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(TETHER_X - 22, py - 12);
  ctx.lineTo(TETHER_X + 22, py - 12);
  ctx.lineTo(TETHER_X + 6, py - 240);
  ctx.lineTo(TETHER_X - 6, py - 240);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawTether(p) {
  // Gold tether runs cleanly from the very bottom edge (LH) to the very top edge (0) in EVERY frame!
  const glow = ctx.createLinearGradient(TETHER_X - 18, 0, TETHER_X + 18, 0);
  glow.addColorStop(0, 'rgba(239, 199, 102, 0)');
  glow.addColorStop(0.5, 'rgba(239, 199, 102, 0.28)');
  glow.addColorStop(1, 'rgba(239, 199, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(TETHER_X - 18, 0, 36, LH);

  // Braided metallic gold ribbon core
  const rib = ctx.createLinearGradient(TETHER_X - 3.5, 0, TETHER_X + 3.5, 0);
  rib.addColorStop(0, '#9c6e18');
  rib.addColorStop(0.38, '#ffe28e');
  rib.addColorStop(0.7, '#d89d28');
  rib.addColorStop(1, '#7a5210');
  ctx.fillStyle = rib;
  ctx.fillRect(TETHER_X - 3.2, 0, 6.4, LH);

  // Subtle traveling tick markers along tether to amplify vertical speed sensation
  const offset = (p * 1800) % 44;
  ctx.fillStyle = 'rgba(255, 245, 200, 0.55)';
  for (let y = offset - 44; y < LH + 44; y += 44) {
    ctx.fillRect(TETHER_X - 3.5, y, 7, 1.5);
  }
}

function drawOrbitalStation(p) {
  // Station descends cleanly into upper center frame as climber approaches GEO dock
  const enter = smoothstep(0.62, 1.0, p);
  if (enter <= 0.01) {
    // At mid-tether, render a subtle distant beacon star high on the tether
    if (p > 0.35) {
      const bAlpha = smoothstep(0.35, 0.62, p) * 0.9;
      ctx.save();
      ctx.globalAlpha = bAlpha;
      const g = ctx.createRadialGradient(TETHER_X, 34, 1, TETHER_X, 34, 18);
      g.addColorStop(0, '#fff4cf');
      g.addColorStop(0.4, 'rgba(239, 199, 102, 0.6)');
      g.addColorStop(1, 'rgba(239, 199, 102, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(TETHER_X, 34, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  const sy = lerp(-180, 178, smoothstep(0, 1, enter));
  ctx.save();

  // Horizontal solar array wings
  const drawWing = (side) => {
    const startX = TETHER_X + side * 66;
    const len = 166;
    const x0 = side === -1 ? startX - len : startX;

    // Boom arm
    ctx.fillStyle = '#aeb8c6';
    ctx.fillRect(side === -1 ? startX - len - 8 : startX - 10, sy - 4, len + 18, 8);

    // Dual photovoltaic panels (deep cobalt-indigo with gold busbars)
    const pGrad = ctx.createLinearGradient(x0, sy - 42, x0, sy + 42);
    pGrad.addColorStop(0, '#10294d');
    pGrad.addColorStop(0.45, '#1d4d88');
    pGrad.addColorStop(1, '#0c1f3c');
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = 'rgba(180, 210, 245, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(x0, sy - 46, len, 36);
    ctx.strokeRect(x0, sy - 46, len, 36);
    ctx.fillRect(x0, sy + 10, len, 36);
    ctx.strokeRect(x0, sy + 10, len, 36);

    // Cell grid lines
    ctx.strokeStyle = 'rgba(239, 199, 102, 0.25)';
    ctx.lineWidth = 0.8;
    for (let i = 1; i < 6; i++) {
      const gx = x0 + (len * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, sy - 46);
      ctx.lineTo(gx, sy - 10);
      ctx.moveTo(gx, sy + 10);
      ctx.lineTo(gx, sy + 46);
      ctx.stroke();
    }
  };
  drawWing(-1);
  drawWing(1);

  // Upper counterweight spine collar
  const spineG = ctx.createLinearGradient(TETHER_X - 24, 0, TETHER_X + 24, 0);
  spineG.addColorStop(0, '#6a7688');
  spineG.addColorStop(0.45, '#f2f5f8');
  spineG.addColorStop(1, '#4c5664');
  ctx.fillStyle = spineG;
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 18, sy - 92, 36, 56, 6);
  ctx.fill();

  // Pressurized geostationary habitat ring / central truss hub
  const hubG = ctx.createLinearGradient(TETHER_X - 78, sy - 34, TETHER_X + 78, sy + 34);
  hubG.addColorStop(0, '#8d99a8');
  hubG.addColorStop(0.4, '#f8fafc');
  hubG.addColorStop(0.7, '#d3dce6');
  hubG.addColorStop(1, '#586475');
  ctx.fillStyle = hubG;
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 74, sy - 34, 148, 68, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 32, 48, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Observation window strip on habitat
  ctx.fillStyle = '#12263f';
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 54, sy - 10, 108, 16, 4);
  ctx.fill();

  // Warm illuminated station cabin bays
  ctx.fillStyle = '#ffd978';
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    ctx.fillRect(TETHER_X + i * 11 - 2.5, sy - 5, 5, 6);
  }

  // Lower docking collar & glowing alignment lamps
  ctx.fillStyle = '#2f3a48';
  ctx.beginPath();
  ctx.roundRect(TETHER_X - 32, sy + 30, 64, 22, 4);
  ctx.fill();
  ctx.fillStyle = enter > 0.92 ? '#6ee7b7' : '#ffbe40';
  ctx.beginPath();
  ctx.arc(TETHER_X - 24, sy + 44, 3, 0, Math.PI * 2);
  ctx.arc(TETHER_X + 24, sy + 44, 3, 0, Math.PI * 2);
  ctx.fill();

  // Station nameplate placed neatly to the right of the tether (never struck by ribbon)
  ctx.fillStyle = 'rgba(243, 246, 251, 0.78)';
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.letterSpacing = '1.8px';
  ctx.textAlign = 'left';
  ctx.fillText('GEO STATION · ANCHOR 01', TETHER_X + 66, sy - 60);

  ctx.restore();
}

function drawClimber(p, cy) {
  ctx.save();
  ctx.translate(TETHER_X, cy);

  // Subtle thruster / laser-collector glow underneath while climbing
  const thrust = p < 0.96 ? lerp(0.7, 0.35, p) : 0.08;
  if (thrust > 0.05) {
    const tg = ctx.createRadialGradient(0, 42, 2, 0, 46, 36);
    tg.addColorStop(0, `rgba(122, 220, 255, ${(thrust * 0.75).toFixed(2)})`);
    tg.addColorStop(1, 'rgba(60, 160, 255, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(0, 46, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower photovoltaic laser-receiver dish wings
  ctx.fillStyle = '#d8e4f2';
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.lineTo(-42, 34);
  ctx.lineTo(-34, 41);
  ctx.lineTo(-8, 30);
  ctx.closePath();
  ctx.moveTo(14, 24);
  ctx.lineTo(42, 34);
  ctx.lineTo(34, 41);
  ctx.lineTo(8, 30);
  ctx.closePath();
  ctx.fill();

  // Top & bottom gold clamp bogies gripping the tether
  ctx.fillStyle = '#c89526';
  ctx.fillRect(-10, -42, 20, 12);
  ctx.fillRect(-10, 26, 20, 11);

  // Crisp architectural matte-white climber capsule
  const bodyG = ctx.createLinearGradient(-28, -32, 28, 26);
  bodyG.addColorStop(0, '#c2ccd8');
  bodyG.addColorStop(0.32, '#ffffff');
  bodyG.addColorStop(0.72, '#e6ecf3');
  bodyG.addColorStop(1, '#8c99ab');
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(-14, -34);
  ctx.lineTo(14, -34);
  ctx.lineTo(28, -14);
  ctx.lineTo(28, 16);
  ctx.lineTo(16, 30);
  ctx.lineTo(-16, 30);
  ctx.lineTo(-28, 16);
  ctx.lineTo(-28, -14);
  ctx.closePath();
  ctx.fill();

  // Subtle metallic panel seam line
  ctx.strokeStyle = 'rgba(20, 34, 52, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Central golden tether channel guide across hull
  ctx.fillStyle = '#efc766';
  ctx.fillRect(-2.4, -34, 4.8, 64);

  // Dark panoramic cabin viewport band with warm glow windows
  ctx.fillStyle = '#0e1d30';
  ctx.beginPath();
  ctx.roundRect(-22, -12, 44, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe59c';
  ctx.fillRect(-17, -8, 10, 6);
  ctx.fillRect(7, -8, 10, 6);

  // Navigation tip lights
  ctx.fillStyle = '#ff6b4a';
  ctx.beginPath();
  ctx.arc(-28, 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6ee7b7';
  ctx.beginPath();
  ctx.arc(28, 2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Fine gold leader line extending right toward the altitude tag
  ctx.strokeStyle = 'rgba(239, 199, 102, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(116, 0);
  ctx.stroke();

  ctx.fillStyle = '#efc766';
  ctx.beginPath();
  ctx.arc(32, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateHUD(p, climberLogicalY, scale, ox, oy) {
  // Exponential-like altitude scale: liftoff 0.4 km -> mid-tether 12,480 km -> GEO dock 35,786 km
  const altKm = 0.4 + Math.pow(p, 1.52) * 35785.6;
  if (altKm < 10) {
    altNum.textContent = altKm.toFixed(1);
  } else {
    altNum.textContent = Math.round(altKm).toLocaleString('en-US');
  }

  if (p < 0.25) {
    phaseLabel.textContent = 'Departure · Sea Anchor';
    tagZone.textContent = 'TROPOSPHERE';
    tagSpeed.textContent = `${Math.round(lerp(120, 420, p / 0.25))} km/h`;
    tagTemp.textContent = `${Math.round(lerp(24, -48, p / 0.25))} °C`;
  } else if (p < 0.85) {
    phaseLabel.textContent = 'Ascent · Mid-Tether';
    tagZone.textContent = 'EXOSPHERE';
    tagSpeed.textContent = `${Math.round(lerp(420, 1280, smoothstep(0.25, 0.65, p)))} km/h`;
    tagTemp.textContent = `${Math.round(lerp(-48, -112, (p - 0.25) / 0.6))} °C`;
  } else {
    phaseLabel.textContent = 'Docked · GEO Station';
    tagZone.textContent = p > 0.97 ? 'DOCK LOCKED' : 'APPROACH';
    tagSpeed.textContent = p > 0.97 ? '0 km/h' : `${Math.round(lerp(320, 0, (p - 0.85) / 0.12))} km/h`;
    tagTemp.textContent = '-121 °C';
  }

  const pct = Math.round(p * 100);
  scaleFill.style.width = `${pct}%`;
  scalePct.textContent = `${pct}%`;

  // Map climber logical Y to screen CSS pixels so readout ALWAYS travels accurately with climber
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const cssScale = scale / dpr;
  const cssOx = ox / dpr;
  const cssOy = oy / dpr;
  const tagX = cssOx + (TETHER_X + 118) * cssScale;
  const tagY = cssOy + climberLogicalY * cssScale - climberTag.offsetHeight * 0.5;
  climberTag.style.transform = `translate3d(${tagX.toFixed(1)}px, ${tagY.toFixed(1)}px, 0)`;
}

function render(p) {
  currentProgress = clamp(p);
  const cw = canvas.width;
  const ch = canvas.height;
  if (!cw || !ch) return;

  // Use cover-like transform so deep sky fills the entire viewport while keeping logical framing centered
  const scale = Math.max(cw / LW, ch / LH);
  const ox = (cw - LW * scale) * 0.5;
  const oy = (ch - LH * scale) * 0.5;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);

  // Climber glides vertically from above the sea platform (y=466) to mid-tether (y=356) to docked inside station collar (y=264)
  const climberY = lerp(466, 264, smoothstep(0, 1, currentProgress));

  drawSkyAndStars(currentProgress);
  drawSunGlare(currentProgress);
  drawEarth(currentProgress);
  drawSeaPlatform(currentProgress);
  drawTether(currentProgress);
  drawOrbitalStation(currentProgress);
  drawClimber(currentProgress, climberY);

  // Position altitude readout using actual viewport pixels matching `scale`/`ox`/`oy`
  const containScale = Math.min(cw / LW, ch / LH);
  void containScale;
  updateHUD(currentProgress, climberY, scale, ox, oy);
}

window.addEventListener('resize', resize);
resize();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { progress: 0 };

gsap.to(proxy, {
  progress: 1,
  ease: 'none',
  onUpdate: () => render(proxy.progress),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? false : 0.65,
  },
});
