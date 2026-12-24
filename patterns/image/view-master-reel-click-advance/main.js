/**
 * View-Master Reel Click Advance.
 *
 * A cream and red stereoscopic View-Master occupying two thirds of the viewport width.
 * Pulling the white side lever indexes the circular turquoise reel by one picture with
 * a crisp ratchet click: mid-pull the reel turns a third of its step while the stereo
 * shutter goes dark; on release the lever snaps upright, the next Kodachrome stereo pair
 * brightens behind the twin lenses, and the printed reel caption advances.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULL_DURATION = 0.36; // seconds for lever pull down and shutter blackout
const HOLD_DURATION = 0.56; // seconds held mid-index so the dark ratchet state reads clearly
const SNAP_DURATION = 0.34; // seconds for ratchet click, lever return, and lens brighten
const LEVER_MAX_DEG = 40; // downward travel angle of the white advance lever
const STEREO_PARALLAX = 7; // horizontal pixel offset between left and right stereo eyes
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const leverBtn = document.querySelector('[data-lever]');
const frameNumEl = document.querySelector('[data-frame-num]');
const frameCaptionEl = document.querySelector('[data-frame-caption]');
const footerTitleEl = document.querySelector('[data-footer-title]');
const footerSubEl = document.querySelector('[data-footer-sub]');

const SLIDES = [
  {
    num: '01',
    short: 'GRAND CANYON',
    title: 'Grand Canyon Rim',
    sub: 'South Rim sunlit mesas, Arizona · Stereo Pair',
    type: 'canyon',
  },
  {
    num: '02',
    short: 'BIG SUR COAST',
    title: 'Big Sur Coastline',
    sub: 'Bixby arch & turquoise Pacific cove, California · Stereo Pair',
    type: 'bigsur',
  },
  {
    num: '03',
    short: 'GOLDEN GATE',
    title: 'Golden Gate Towers',
    sub: 'Vermilion span rising through coastal fog · Stereo Pair',
    type: 'bridge',
  },
  {
    num: '04',
    short: 'YOSEMITE FALLS',
    title: 'Yosemite Valley',
    sub: 'Granite monolith and alpine pine meadow · Stereo Pair',
    type: 'yosemite',
  },
  {
    num: '05',
    short: 'MONUMENT VALLEY',
    title: 'Monument Valley',
    sub: 'Twin red-rock mittens under high desert blue · Stereo Pair',
    type: 'monument',
  },
  {
    num: '06',
    short: 'CRATER LAKE',
    title: 'Crater Lake',
    sub: 'Deep cobalt caldera and Wizard Island · Stereo Pair',
    type: 'crater',
  },
  {
    num: '07',
    short: 'REDWOOD GROVE',
    title: 'Redwood Sunbeams',
    sub: 'Cathedral trunks in golden morning mist · Stereo Pair',
    type: 'redwood',
  },
];

const STEP_ANGLE = (Math.PI * 2) / SLIDES.length;

const rig = {
  index: 0, // current slide index (0..6)
  reelAngle: 0, // current reel rotation in radians
  leverPull: 0, // 0 = upright at rest, 1 = pulled fully down
  shutterBright: 1, // 1 = bright Kodachrome backlight, 0.08 = dark shutter mid-advance
  displayedSlide: 0, // which slide is behind the lenses
};

let width = 1280;
let height = 720;
let dpr = 1;
let clickTl = null;

function syncReadout(idx) {
  const s = SLIDES[idx];
  frameNumEl.textContent = `${s.num} / 07`;
  frameCaptionEl.textContent = s.title;
  footerTitleEl.textContent = `${s.num} · ${s.title}`;
  footerSubEl.textContent = s.sub;
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw();
}

/**
 * Draw a rich Kodachrome scenic transparency inside a circular stereo lens.
 * eyeOffset (-1 left, +1 right) shifts foreground vs background for genuine stereo depth.
 */
function drawKodachromeSlide(slideType, cx, cy, r, eyeOffset, brightness) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Warm Kodachrome base fill
  const pxFar = eyeOffset * STEREO_PARALLAX * 0.25;
  const pxMid = eyeOffset * STEREO_PARALLAX * 0.65;
  const pxNear = eyeOffset * STEREO_PARALLAX * 1.1;

  if (slideType === 'canyon') {
    // Rich Kodachrome cobalt sky -> golden horizon
    const sky = ctx.createLinearGradient(0, cy - r, 0, cy + r * 0.25);
    sky.addColorStop(0, '#1c5ea8');
    sky.addColorStop(0.55, '#4b95cf');
    sky.addColorStop(1, '#f4c77b');
    ctx.fillStyle = sky;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Warm sun glow
    ctx.beginPath();
    ctx.arc(cx - r * 0.32 + pxFar, cy - r * 0.34, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#fff0be';
    ctx.fill();

    // Far purple-ochre mesa
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.2 + pxFar, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.55 + pxFar, cy - r * 0.12);
    ctx.lineTo(cx - r * 0.1 + pxFar, cy - r * 0.12);
    ctx.lineTo(cx + r * 0.18 + pxFar, cy + r * 0.04);
    ctx.lineTo(cx + r * 0.52 + pxFar, cy - r * 0.18);
    ctx.lineTo(cx + r * 0.92 + pxFar, cy - r * 0.16);
    ctx.lineTo(cx + r * 1.2 + pxFar, cy + r * 0.2);
    ctx.lineTo(cx + r * 1.2 + pxFar, cy + r);
    ctx.lineTo(cx - r * 1.2 + pxFar, cy + r);
    ctx.closePath();
    ctx.fillStyle = '#c45b33';
    ctx.fill();

    // Mid terracotta canyon rim & sunlit strata
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.2 + pxMid, cy + r * 0.28);
    ctx.lineTo(cx - r * 0.4 + pxMid, cy + r * 0.05);
    ctx.lineTo(cx + r * 0.08 + pxMid, cy + r * 0.32);
    ctx.lineTo(cx + r * 0.55 + pxMid, cy + r * 0.12);
    ctx.lineTo(cx + r * 1.2 + pxMid, cy + r * 0.34);
    ctx.lineTo(cx + r * 1.2 + pxMid, cy + r);
    ctx.lineTo(cx - r * 1.2 + pxMid, cy + r);
    ctx.closePath();
    ctx.fillStyle = '#d9692b';
    ctx.fill();

    // Foreground deep burnt-sienna rim & pine silhouette
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.2 + pxNear, cy + r * 0.48);
    ctx.lineTo(cx - r * 0.2 + pxNear, cy + r * 0.62);
    ctx.lineTo(cx + r * 0.45 + pxNear, cy + r * 0.44);
    ctx.lineTo(cx + r * 1.2 + pxNear, cy + r * 0.56);
    ctx.lineTo(cx + r * 1.2 + pxNear, cy + r);
    ctx.lineTo(cx - r * 1.2 + pxNear, cy + r);
    ctx.closePath();
    ctx.fillStyle = '#6c2414';
    ctx.fill();
  } else if (slideType === 'bigsur') {
    // Crisp Pacific Kodachrome sky
    const sky = ctx.createLinearGradient(0, cy - r, 0, cy + r * 0.1);
    sky.addColorStop(0, '#1e69a8');
    sky.addColorStop(0.65, '#6cb7db');
    sky.addColorStop(1, '#e8e2c5');
    ctx.fillStyle = sky;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Turquoise ocean bay
    const sea = ctx.createLinearGradient(0, cy - r * 0.05, 0, cy + r);
    sea.addColorStop(0, '#1b6d85');
    sea.addColorStop(0.45, '#2aa3a6');
    sea.addColorStop(1, '#124c63');
    ctx.fillStyle = sea;
    ctx.fillRect(cx - r, cy - r * 0.04, r * 2, r * 1.1);

    // Foam surf curve
    ctx.beginPath();
    ctx.arc(cx - r * 0.25 + pxMid, cy + r * 0.58, r * 0.65, -0.8, 0.2);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.78)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Left & right coastal headlands
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.2 + pxMid, cy - r * 0.24);
    ctx.lineTo(cx - r * 0.34 + pxMid, cy - r * 0.14);
    ctx.lineTo(cx - r * 0.16 + pxMid, cy + r);
    ctx.lineTo(cx - r * 1.2 + pxMid, cy + r);
    ctx.closePath();
    ctx.fillStyle = '#4f6d3a';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + r * 1.2 + pxNear, cy - r * 0.2);
    ctx.lineTo(cx + r * 0.32 + pxNear, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.12 + pxNear, cy + r);
    ctx.lineTo(cx + r * 1.2 + pxNear, cy + r);
    ctx.closePath();
    ctx.fillStyle = '#365229';
    ctx.fill();

    // Iconic cream concrete Bixby bridge arch spanning the cove
    ctx.strokeStyle = '#f4ebd9';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7 + pxMid, cy - r * 0.06);
    ctx.lineTo(cx + r * 0.7 + pxMid, cy - r * 0.06);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx + pxMid, cy + r * 0.36, r * 0.44, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
  } else if (slideType === 'bridge') {
    const sky = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    sky.addColorStop(0, '#2c689e');
    sky.addColorStop(0.58, '#e3c08d');
    sky.addColorStop(1, '#265378');
    ctx.fillStyle = sky;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Vermilion Art Deco tower
    ctx.fillStyle = '#c8351f';
    ctx.fillRect(cx - 18 + pxMid, cy - r * 0.72, 10, r * 1.4);
    ctx.fillRect(cx + 8 + pxMid, cy - r * 0.72, 10, r * 1.4);
    ctx.fillRect(cx - 18 + pxMid, cy - r * 0.56, 36, 9);
    ctx.fillRect(cx - 18 + pxMid, cy - r * 0.24, 36, 9);
    ctx.fillRect(cx - r, cy + r * 0.14, r * 2, 10);

    // Suspension cables
    ctx.strokeStyle = '#d9482b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy + r * 0.12);
    ctx.quadraticCurveTo(cx - r * 0.35 + pxMid, cy - r * 0.05, cx - 12 + pxMid, cy - r * 0.68);
    ctx.moveTo(cx + 12 + pxMid, cy - r * 0.68);
    ctx.quadraticCurveTo(cx + r * 0.45 + pxMid, cy + r * 0.05, cx + r, cy + r * 0.12);
    ctx.stroke();
  } else {
    // Rich Kodachrome alpine / desert scenic fallback for slides 4-7
    const palettes = {
      yosemite: ['#266bb3', '#8ec2e6', '#8d9399', '#2b5936'],
      monument: ['#1a569e', '#f2b86d', '#c74f28', '#7a2a14'],
      crater: ['#1a4f96', '#6faad9', '#143f7d', '#243c2e'],
      redwood: ['#244d34', '#d9b56c', '#5e321e', '#29140c'],
    };
    const [c0, c1, c2, c3] = palettes[slideType] || palettes.yosemite;
    const sky = ctx.createLinearGradient(0, cy - r, 0, cy + r * 0.4);
    sky.addColorStop(0, c0);
    sky.addColorStop(1, c1);
    ctx.fillStyle = sky;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.beginPath();
    ctx.moveTo(cx - r * 1.1 + pxMid, cy + r * 0.35);
    ctx.lineTo(cx - r * 0.3 + pxMid, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.28 + pxMid, cy - r * 0.22);
    ctx.lineTo(cx + r * 1.1 + pxMid, cy + r * 0.4);
    ctx.lineTo(cx + r * 1.1 + pxMid, cy + r);
    ctx.lineTo(cx - r * 1.1 + pxMid, cy + r);
    ctx.closePath();
    ctx.fillStyle = c2;
    ctx.fill();

    ctx.fillStyle = c3;
    ctx.fillRect(cx - r, cy + r * 0.38, r * 2, r * 0.7);
  }

  // Kodachrome warm slide vignette & shutter blackout veil
  const vig = ctx.createRadialGradient(cx, cy, r * 0.42, cx, cy, r);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(18, 12, 10, 0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Shutter darkening when lever is pulled mid-index
  const darkAlpha = Math.max(0, Math.min(0.92, 1 - brightness));
  if (darkAlpha > 0.01) {
    ctx.fillStyle = `rgba(14, 12, 16, ${darkAlpha})`;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Curved glass eyepiece reflection
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.3, cy - r * 0.34, r * 0.28, r * 0.14, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + 0.14 * brightness})`;
  ctx.fill();

  ctx.restore();
}

function drawRoundedRect(x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);

  // Warm cream studio tabletop backdrop
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.45, 80, width * 0.5, height * 0.5, width * 0.75);
  bg.addColorStop(0, '#faf5eb');
  bg.addColorStop(1, '#e8dfd0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Size viewer to ~2/3 of viewport width (about 840px at 1280px wide)
  const viewerW = Math.min(width * 0.64, 830);
  const viewerH = viewerW * 0.46;
  const cx = width * 0.485;
  const cy = height * 0.56;

  // --- 1. Circular Turquoise Reel peeking above the viewer ---
  const reelR = viewerW * 0.33;
  const reelCy = cy - viewerH * 0.2;

  ctx.save();
  ctx.translate(cx, reelCy);
  ctx.rotate(rig.reelAngle);

  // Reel shadow
  ctx.save();
  ctx.shadowColor = 'rgba(32, 24, 18, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(0, 0, reelR, 0, Math.PI * 2);
  ctx.fillStyle = '#2c9b9a';
  ctx.fill();
  ctx.restore();

  // Outer turquoise cardboard disc with subtle concentric print rings
  const reelGrad = ctx.createRadialGradient(0, -reelR * 0.2, reelR * 0.2, 0, 0, reelR);
  reelGrad.addColorStop(0, '#36b0ae');
  reelGrad.addColorStop(0.75, '#289493');
  reelGrad.addColorStop(1, '#1e7877');
  ctx.beginPath();
  ctx.arc(0, 0, reelR, 0, Math.PI * 2);
  ctx.fillStyle = reelGrad;
  ctx.fill();
  ctx.strokeStyle = '#196161';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner white ring accent on reel
  ctx.beginPath();
  ctx.arc(0, 0, reelR * 0.79, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(245, 242, 234, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Ratchet notches, tiny Kodachrome film windows, and printed captions around the circular reel
  for (let i = 0; i < SLIDES.length; i++) {
    const a = -Math.PI * 0.5 - i * STEP_ANGLE;
    ctx.save();
    ctx.rotate(a + Math.PI * 0.5);

    // Outer ratchet tooth notch
    ctx.fillStyle = '#f3ece0';
    ctx.beginPath();
    ctx.arc(0, -reelR + 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Small Kodachrome film transparency chip embedded in the reel
    drawRoundedRect(-20, -reelR + 22, 40, 22, 3);
    ctx.fillStyle = '#1b1d20';
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#d9692b' : i === 1 ? '#2aa3a6' : '#c8351f';
    ctx.fillRect(-16, -reelR + 25, 32, 16);

    // Printed white caption banner directly on the turquoise reel
    ctx.fillStyle = '#f7f4ec';
    ctx.font = '700 12px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${SLIDES[i].num} · ${SLIDES[i].short}`, 0, -reelR + 58);

    ctx.restore();
  }

  ctx.restore(); // end reel rotation

  // --- 2. White Advance Lever on the Right Side ---
  const pivotX = cx + viewerW * 0.42;
  const pivotY = cy - viewerH * 0.16;
  const leverAngle = ((rig.leverPull * LEVER_MAX_DEG) - 10) * (Math.PI / 180);

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(leverAngle);

  // Metal pivot arm + sculptural white ribbed thumb lever
  ctx.shadowColor = 'rgba(32, 24, 18, 0.22)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Stem
  ctx.fillStyle = '#d9d3c7';
  drawRoundedRect(0, -11, 86, 22, 10);
  ctx.fill();

  // White ergonomic thumb pad
  const leverGrad = ctx.createLinearGradient(0, -20, 0, 22);
  leverGrad.addColorStop(0, '#ffffff');
  leverGrad.addColorStop(0.55, '#f4efe6');
  leverGrad.addColorStop(1, '#dcd4c6');
  ctx.fillStyle = leverGrad;
  drawRoundedRect(46, -18, 66, 36, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 72, 62, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Tactile grip ribs on white lever
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(130, 118, 106, 0.45)';
  ctx.lineWidth = 2;
  for (let rx = 64; rx <= 96; rx += 8) {
    ctx.beginPath();
    ctx.moveTo(rx, -10);
    ctx.lineTo(rx, 10);
    ctx.stroke();
  }
  ctx.restore();

  // --- 3. Sculpted Cream & Red View-Master Body ---
  const bodyLeft = cx - viewerW * 0.47;
  const bodyTop = cy - viewerH * 0.5;
  const bodyW = viewerW * 0.94;
  const bodyH = viewerH;

  // Studio drop shadow under viewer
  ctx.save();
  ctx.shadowColor = 'rgba(38, 22, 16, 0.24)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(bodyLeft, bodyTop, bodyW, bodyH, 54);
  ctx.fillStyle = '#c42721';
  ctx.fill();
  ctx.restore();

  // Iconic signal-red outer shell
  const redGrad = ctx.createLinearGradient(bodyLeft, bodyTop, bodyLeft, bodyTop + bodyH);
  redGrad.addColorStop(0, '#dc352d');
  redGrad.addColorStop(0.45, '#c4251e');
  redGrad.addColorStop(1, '#8f1712');
  drawRoundedRect(bodyLeft, bodyTop, bodyW, bodyH, 54);
  ctx.fillStyle = redGrad;
  ctx.fill();

  // Top gloss highlight along red shell
  drawRoundedRect(bodyLeft + 18, bodyTop + 8, bodyW - 36, 20, 10);
  ctx.fillStyle = 'rgba(255, 220, 210, 0.24)';
  ctx.fill();

  // Cream front sculpted faceplate (classic two-tone View-Master aesthetic)
  const faceMargin = 22;
  const faceLeft = bodyLeft + faceMargin;
  const faceTop = bodyTop + 34;
  const faceW = bodyW - faceMargin * 2;
  const faceH = bodyH - 54;

  const creamGrad = ctx.createLinearGradient(faceLeft, faceTop, faceLeft, faceTop + faceH);
  creamGrad.addColorStop(0, '#fbf7ee');
  creamGrad.addColorStop(0.6, '#f1e9da');
  creamGrad.addColorStop(1, '#dfd4c1');
  drawRoundedRect(faceLeft, faceTop, faceW, faceH, 40);
  ctx.fillStyle = creamGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 24, 18, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Center top index notch pointing directly to the active caption on the turquoise reel
  ctx.beginPath();
  ctx.moveTo(cx - 14, bodyTop + 2);
  ctx.lineTo(cx, bodyTop - 11);
  ctx.lineTo(cx + 14, bodyTop + 2);
  ctx.closePath();
  ctx.fillStyle = '#c4251e';
  ctx.fill();

  // Vintage center crest & nose-bridge contour
  ctx.fillStyle = '#b5221b';
  drawRoundedRect(cx - 56, faceTop + 14, 112, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#faf5eb';
  ctx.font = '700 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIEW-MASTER', cx, faceTop + 26);

  // Subtle recessed nose-bridge arch at bottom center
  ctx.beginPath();
  ctx.arc(cx, faceTop + faceH + 14, 48, Math.PI * 1.15, Math.PI * 1.85);
  ctx.fillStyle = '#a81c16';
  ctx.fill();

  // --- 4. Twin Circular Stereo Eyepieces with Bright Kodachrome Pictures ---
  const lensOffset = viewerW * 0.22;
  const lensY = cy + 14;
  const lensOuterR = viewerH * 0.35;
  const lensInnerR = lensOuterR * 0.8;
  const activeSlide = SLIDES[rig.displayedSlide];

  [-1, 1].forEach((eye) => {
    const lx = cx + eye * lensOffset;

    // Sculpted red outer bezel
    ctx.beginPath();
    ctx.arc(lx, lensY, lensOuterR + 8, 0, Math.PI * 2);
    ctx.fillStyle = '#b9221b';
    ctx.fill();

    // Recessed dark Bakelite eyepiece barrel
    const barrelGrad = ctx.createLinearGradient(lx - lensOuterR, lensY - lensOuterR, lx + lensOuterR, lensY + lensOuterR);
    barrelGrad.addColorStop(0, '#3a3430');
    barrelGrad.addColorStop(1, '#191614');
    ctx.beginPath();
    ctx.arc(lx, lensY, lensOuterR, 0, Math.PI * 2);
    ctx.fillStyle = barrelGrad;
    ctx.fill();

    // Thin chrome optical ring
    ctx.beginPath();
    ctx.arc(lx, lensY, lensInnerR + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#d4cec2';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Illuminated Kodachrome stereo transparency inside the lens
    drawKodachromeSlide(activeSlide.type, lx, lensY, lensInnerR, eye, rig.shutterBright);
  });

  // --- 5. Ratchet Click Indicator Badge (visible during pull/index) ---
  if (rig.leverPull > 0.25) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (rig.leverPull - 0.25) * 1.6);
    ctx.fillStyle = '#241d19';
    drawRoundedRect(cx - 72, cy + viewerH * 0.5 + 16, 144, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#f6efe4';
    ctx.font = '600 11px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RATCHET INDEXING…', cx, cy + viewerH * 0.5 + 30);
    ctx.restore();
  }

  ctx.restore();
}

function advanceReel() {
  const nextIndex = (rig.index + 1) % SLIDES.length;

  if (reduced) {
    rig.index = nextIndex;
    rig.displayedSlide = nextIndex;
    rig.reelAngle = nextIndex * STEP_ANGLE;
    rig.leverPull = 0;
    rig.shutterBright = 1;
    syncReadout(nextIndex);
    draw();
    return;
  }

  if (clickTl && clickTl.isActive()) clickTl.kill();

  const startAngle = rig.index * STEP_ANGLE;
  const thirdAngle = startAngle + STEP_ANGLE * 0.36;
  const endAngle = startAngle + STEP_ANGLE;

  clickTl = gsap.timeline({ onUpdate: draw });

  // Phase 1: Pull white lever down, shutter goes dark, reel turns a third (0.00 -> 0.36s)
  clickTl
    .to(rig, {
      leverPull: 1,
      shutterBright: 0.08,
      reelAngle: thirdAngle,
      duration: PULL_DURATION,
      ease: 'power2.out',
    }, 0)

    // Phase 2: Hold lever pulled with reel turned a third and lenses dark (0.36 -> 0.92s)
    // Capture 1 (~0.75-0.85s) lands squarely inside this state!
    .to(rig, {
      reelAngle: startAngle + STEP_ANGLE * 0.42,
      duration: HOLD_DURATION,
      ease: 'none',
    }, PULL_DURATION)

    // Phase 3: Ratchet click snaps reel into next frame, lever springs back, next Kodachrome pair brightens (0.92 -> 1.26s)
    // Capture 2 (~1.50-1.60s) shows the settled bright second picture with its new caption!
    .call(() => {
      rig.index = nextIndex;
      rig.displayedSlide = nextIndex;
      syncReadout(nextIndex);
    }, null, PULL_DURATION + HOLD_DURATION)
    .to(rig, {
      reelAngle: endAngle,
      leverPull: 0,
      shutterBright: 1,
      duration: SNAP_DURATION,
      ease: 'back.out(1.4)',
    }, PULL_DURATION + HOLD_DURATION);
}

leverBtn.addEventListener('click', advanceReel);
window.addEventListener('resize', resize);

syncReadout(0);
resize();
document.fonts.ready.then(draw);
