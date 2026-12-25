import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_SWIRL_ANGLE = 0.44;
const SWEET_SPOT_RADIUS = 0.145;
const OUTER_VORTEX_RADIUS = 0.62;
const FSTOPS = [8.0, 5.6, 4.0, 2.8, 1.9];
const EYE_CENTER = new THREE.Vector2(0.585, 0.545);

const canvas = document.getElementById('gl-canvas');
const valFstop = document.getElementById('val-fstop');
const valSwirl = document.getElementById('val-swirl');
const valState = document.getElementById('val-state');
const dialNum = document.getElementById('dial-num');
const dialSub = document.getElementById('dial-sub');
const dialRing = document.getElementById('dial-ring');
const irisBlades = document.getElementById('iris-blades');
const barFill = document.getElementById('bar-fill');

/* Build engraved SVG f-stop ring + aperture blades */
function buildDial() {
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? 58 : 63;
    const r1 = 70;
    dialRing.appendChild(
      el('line', {
        x1: (80 + Math.sin(a) * r0).toFixed(2),
        y1: (80 - Math.cos(a) * r0).toFixed(2),
        x2: (80 + Math.sin(a) * r1).toFixed(2),
        y2: (80 - Math.cos(a) * r1).toFixed(2),
        stroke: major ? '#f2cd87' : 'rgba(223,169,86,0.45)',
        'stroke-width': major ? '1.5' : '0.8',
      }),
    );
  }

  const labels = ['f/8', '5.6', '4', '2.8', '1.9'];
  labels.forEach((text, i) => {
    const deg = i * 32;
    const rad = (deg * Math.PI) / 180;
    const x = 80 + Math.sin(rad) * 46.5;
    const y = 80 - Math.cos(rad) * 46.5;
    const t = el('text', {
      x: x.toFixed(2),
      y: y.toFixed(2),
      fill: i === labels.length - 1 ? '#dfa956' : 'rgba(244,239,228,0.82)',
      'font-size': '9.5',
      'font-weight': '600',
      'font-family': 'Inter Var, sans-serif',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      transform: `rotate(${deg} ${x.toFixed(2)} ${y.toFixed(2)})`,
    });
    t.textContent = text;
    dialRing.appendChild(t);
  });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    irisBlades.appendChild(
      el('path', {
        d: 'M 80 42 Q 106 46 112 72 L 94 74 Q 90 56 80 54 Z',
        fill: 'none',
        stroke: 'rgba(223,169,86,0.4)',
        'stroke-width': '0.9',
        transform: `rotate(${(a * 180) / Math.PI} 80 80)`,
      }),
    );
  }
}

buildDial();

/* Compose rich background backdrop from local /assets/abstract-08.jpg + specular bokeh practical lights */
function createBackgroundCanvas(img) {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 720;
  const ctx = c.getContext('2d');

  // Cover-fit /assets/abstract-08.jpg
  const scale = Math.max(c.width / img.width, c.height / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (c.width - w) * 0.5, (c.height - h) * 0.5, w, h);

  // Subtle dark studio grade so bright highlights pop dramatically as Petzval bokeh discs
  ctx.fillStyle = 'rgba(10, 8, 14, 0.34)';
  ctx.fillRect(0, 0, c.width, c.height);

  // Curated warm tungsten / teal / gold specular practical bulbs around the outer gallery ring
  const lights = [
    [0.34, 0.16, 26, '#ffe5a6', 0.95],
    [0.44, 0.12, 18, '#ffd480', 0.9],
    [0.72, 0.14, 24, '#ffe9b8', 0.95],
    [0.83, 0.22, 30, '#ffbf69', 0.92],
    [0.91, 0.34, 22, '#9ce8e0', 0.88],
    [0.89, 0.52, 28, '#ffd791', 0.94],
    [0.84, 0.72, 24, '#ff9c6e', 0.92],
    [0.94, 0.84, 20, '#8fe3ff', 0.86],
    [0.76, 0.86, 26, '#ffe8b5', 0.92],
    [0.41, 0.82, 22, '#9be8d8', 0.86],
    [0.30, 0.66, 26, '#ffd285', 0.92],
    [0.29, 0.38, 22, '#ffb86b', 0.9],
    [0.36, 0.28, 14, '#fff1cc', 0.95],
    [0.78, 0.33, 15, '#fff3d1', 0.95],
    [0.81, 0.59, 14, '#9be3ff', 0.92],
    [0.46, 0.23, 13, '#ffa97a', 0.9],
    [0.67, 0.22, 13, '#a4f0df', 0.88],
    [0.95, 0.14, 18, '#ffd085', 0.9],
    [0.96, 0.66, 17, '#ffb982', 0.9],
    [0.35, 0.51, 16, '#8ee0f7', 0.88],
  ];

  for (const [lx, ly, lr, col, alpha] of lights) {
    const x = lx * c.width;
    const y = ly * c.height;
    const glow = ctx.createRadialGradient(x, y, lr * 0.08, x, y, lr * 2.1);
    glow.addColorStop(0, '#fffdf5');
    glow.addColorStop(0.28, col);
    glow.addColorStop(0.55, col + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, lr * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Crisp filament core (visible at f/8 sharp plate!)
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2.8, lr * 0.26), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  return c;
}

/* Compose a fine-art studio portrait sitter with razor-sharp eyes locked on EYE_CENTER */
function createPortraitCanvas() {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 720;
  const ctx = c.getContext('2d');

  // Anchor coordinates aligned to EYE_CENTER (bottom-up 0.585, 0.545 => top-down y = 0.455)
  const cx = 0.585 * c.width;
  const eyeY = (1.0 - 0.545) * c.height; // ~327.6px

  ctx.save();

  // Warm-amber studio rim halo behind hair edges
  const hairBack = ctx.createRadialGradient(cx + 8, eyeY + 28, 70, cx, eyeY + 40, 210);
  hairBack.addColorStop(0, 'rgba(20, 14, 18, 0.98)');
  hairBack.addColorStop(0.75, 'rgba(18, 12, 16, 0.96)');
  hairBack.addColorStop(1, 'rgba(18, 12, 16, 0)');
  ctx.fillStyle = hairBack;
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 42, 152, 186, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders & sculpted dark velvet coat / turtleneck
  ctx.beginPath();
  ctx.moveTo(cx - 240, c.height + 10);
  ctx.quadraticCurveTo(cx - 220, eyeY + 225, cx - 102, eyeY + 188);
  ctx.quadraticCurveTo(cx - 56, eyeY + 174, cx - 44, eyeY + 148);
  ctx.lineTo(cx + 44, eyeY + 148);
  ctx.quadraticCurveTo(cx + 58, eyeY + 174, cx + 106, eyeY + 190);
  ctx.quadraticCurveTo(cx + 225, eyeY + 228, cx + 250, c.height + 10);
  ctx.closePath();
  const coatGrad = ctx.createLinearGradient(cx - 190, eyeY + 170, cx + 180, c.height);
  coatGrad.addColorStop(0, '#2a2220');
  coatGrad.addColorStop(0.28, '#171419');
  coatGrad.addColorStop(0.78, '#0c0b0e');
  coatGrad.addColorStop(1, '#08070a');
  ctx.fillStyle = coatGrad;
  ctx.fill();

  // Fine shoulder rim highlight
  ctx.strokeStyle = 'rgba(244, 198, 128, 0.36)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 216, eyeY + 320);
  ctx.quadraticCurveTo(cx - 198, eyeY + 224, cx - 96, eyeY + 190);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 215, 224, 0.25)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx + 98, eyeY + 191);
  ctx.quadraticCurveTo(cx + 206, eyeY + 226, cx + 228, eyeY + 332);
  ctx.stroke();

  // Back hair mass
  ctx.beginPath();
  ctx.moveTo(cx - 118, eyeY + 200);
  ctx.bezierCurveTo(cx - 156, eyeY + 100, cx - 154, eyeY - 118, cx - 8, eyeY - 158);
  ctx.bezierCurveTo(cx + 148, eyeY - 134, cx + 158, eyeY + 92, cx + 126, eyeY + 210);
  ctx.bezierCurveTo(cx + 68, eyeY + 190, cx - 64, eyeY + 190, cx - 118, eyeY + 200);
  ctx.closePath();
  const hairGrad = ctx.createLinearGradient(cx - 130, eyeY - 140, cx + 130, eyeY + 140);
  hairGrad.addColorStop(0, '#3a271c');
  hairGrad.addColorStop(0.32, '#1c1310');
  hairGrad.addColorStop(0.76, '#130e0e');
  hairGrad.addColorStop(1, '#261a18');
  ctx.fillStyle = hairGrad;
  ctx.fill();

  // Neck
  ctx.beginPath();
  ctx.moveTo(cx - 42, eyeY + 96);
  ctx.lineTo(cx - 46, eyeY + 192);
  ctx.quadraticCurveTo(cx, eyeY + 212, cx + 46, eyeY + 192);
  ctx.lineTo(cx + 42, eyeY + 96);
  ctx.closePath();
  const neckGrad = ctx.createLinearGradient(cx - 46, eyeY + 130, cx + 46, eyeY + 145);
  neckGrad.addColorStop(0, '#8d644f');
  neckGrad.addColorStop(0.35, '#cfa082');
  neckGrad.addColorStop(0.7, '#996d57');
  neckGrad.addColorStop(1, '#583b31');
  ctx.fillStyle = neckGrad;
  ctx.fill();

  // Chin cast shadow on neck
  const neckShadow = ctx.createRadialGradient(cx + 4, eyeY + 116, 12, cx + 4, eyeY + 134, 62);
  neckShadow.addColorStop(0, 'rgba(38, 22, 18, 0.72)');
  neckShadow.addColorStop(1, 'rgba(38, 22, 18, 0)');
  ctx.fillStyle = neckShadow;
  ctx.fillRect(cx - 60, eyeY + 96, 120, 90);

  // Turtleneck collar fold
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 188, 56, 22, 0, 0, Math.PI * 2);
  const collarGrad = ctx.createLinearGradient(cx - 56, eyeY + 170, cx + 56, eyeY + 206);
  collarGrad.addColorStop(0, '#2a2224');
  collarGrad.addColorStop(0.5, '#151216');
  collarGrad.addColorStop(1, '#09080b');
  ctx.fillStyle = collarGrad;
  ctx.fill();

  // Subtle brass collar brooch / pin catchlight
  ctx.fillStyle = '#e7b560';
  ctx.beginPath();
  ctx.arc(cx - 28, eyeY + 216, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d4';
  ctx.beginPath();
  ctx.arc(cx - 29.3, eyeY + 214.6, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Face oval (classic fine-art editorial portrait, soft Rembrandt lighting)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, eyeY - 122);
  ctx.bezierCurveTo(cx + 76, eyeY - 120, cx + 94, eyeY - 52, cx + 85, eyeY + 14);
  ctx.bezierCurveTo(cx + 76, eyeY + 76, cx + 44, eyeY + 124, cx, eyeY + 130);
  ctx.bezierCurveTo(cx - 44, eyeY + 124, cx - 76, eyeY + 76, cx - 85, eyeY + 14);
  ctx.bezierCurveTo(cx - 94, eyeY - 52, cx - 76, eyeY - 120, cx, eyeY - 122);
  ctx.closePath();

  const skinBase = ctx.createLinearGradient(cx - 92, eyeY - 40, cx + 92, eyeY + 55);
  skinBase.addColorStop(0, '#ecc5a8');
  skinBase.addColorStop(0.36, '#dfb090');
  skinBase.addColorStop(0.72, '#bd8c71');
  skinBase.addColorStop(1, '#7e5645');
  ctx.fillStyle = skinBase;
  ctx.fill();

  ctx.clip();

  // Soft painterly forehead & temple blending into hair
  const forehead = ctx.createRadialGradient(cx - 22, eyeY - 54, 10, cx - 14, eyeY - 46, 98);
  forehead.addColorStop(0, 'rgba(255, 236, 218, 0.45)');
  forehead.addColorStop(0.7, 'rgba(255, 224, 200, 0.12)');
  forehead.addColorStop(1, 'rgba(255, 224, 200, 0)');
  ctx.fillStyle = forehead;
  ctx.fillRect(cx - 120, eyeY - 140, 240, 300);

  // Soft upper hairline ambient shadow so face blends organically into hair
  const crownShadow = ctx.createLinearGradient(cx, eyeY - 126, cx, eyeY - 56);
  crownShadow.addColorStop(0, 'rgba(34, 22, 18, 0.72)');
  crownShadow.addColorStop(0.55, 'rgba(42, 26, 22, 0.2)');
  crownShadow.addColorStop(1, 'rgba(42, 26, 22, 0)');
  ctx.fillStyle = crownShadow;
  ctx.fillRect(cx - 120, eyeY - 140, 240, 300);

  // Soft cheekbone light (left)
  const cheekL = ctx.createRadialGradient(cx - 40, eyeY + 34, 6, cx - 40, eyeY + 34, 58);
  cheekL.addColorStop(0, 'rgba(255, 228, 206, 0.42)');
  cheekL.addColorStop(1, 'rgba(255, 228, 206, 0)');
  ctx.fillStyle = cheekL;
  ctx.fillRect(cx - 120, eyeY - 140, 240, 300);

  // Very soft sculptural shadow side (no harsh triangle or rect edge!)
  const cheekR = ctx.createRadialGradient(cx + 88, eyeY + 36, 16, cx + 68, eyeY + 42, 128);
  cheekR.addColorStop(0, 'rgba(54, 34, 32, 0.52)');
  cheekR.addColorStop(0.55, 'rgba(64, 38, 34, 0.18)');
  cheekR.addColorStop(1, 'rgba(64, 38, 34, 0)');
  ctx.fillStyle = cheekR;
  ctx.fillRect(cx - 120, eyeY - 140, 240, 300);

  // Warm soft blush on both cheeks
  for (const side of [-1, 1]) {
    const blush = ctx.createRadialGradient(cx + side * 44, eyeY + 42, 4, cx + side * 44, eyeY + 42, 34);
    blush.addColorStop(0, side < 0 ? 'rgba(202, 108, 86, 0.22)' : 'rgba(182, 92, 76, 0.18)');
    blush.addColorStop(1, 'rgba(182, 92, 76, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx + side * 44, eyeY + 42, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft painterly nose contour (no sharp stick highlight!)
  const noseShade = ctx.createRadialGradient(cx + 12, eyeY + 26, 4, cx + 10, eyeY + 28, 32);
  noseShade.addColorStop(0, 'rgba(84, 48, 38, 0.26)');
  noseShade.addColorStop(1, 'rgba(84, 48, 38, 0)');
  ctx.fillStyle = noseShade;
  ctx.beginPath();
  ctx.ellipse(cx + 11, eyeY + 24, 14, 34, -0.06, 0, Math.PI * 2);
  ctx.fill();

  const bridgeGlow = ctx.createLinearGradient(cx - 6, eyeY + 4, cx + 2, eyeY + 44);
  bridgeGlow.addColorStop(0, 'rgba(255, 234, 214, 0.26)');
  bridgeGlow.addColorStop(1, 'rgba(255, 234, 214, 0.08)');
  ctx.strokeStyle = bridgeGlow;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 1.5, eyeY - 6);
  ctx.lineTo(cx - 2.5, eyeY + 40);
  ctx.stroke();

  const noseTip = ctx.createRadialGradient(cx - 1, eyeY + 47, 1.5, cx - 1, eyeY + 47, 11);
  noseTip.addColorStop(0, 'rgba(255, 236, 218, 0.45)');
  noseTip.addColorStop(1, 'rgba(255, 236, 218, 0)');
  ctx.fillStyle = noseTip;
  ctx.beginPath();
  ctx.arc(cx - 1, eyeY + 47, 11, 0, Math.PI * 2);
  ctx.fill();

  // Subtle soft nostrils
  ctx.fillStyle = 'rgba(72, 38, 32, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx - 10, eyeY + 54, 4.5, 2.0, 0.22, 0, Math.PI * 2);
  ctx.ellipse(cx + 10, eyeY + 54, 4.5, 2.0, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Serene refined lips
  ctx.fillStyle = '#9b574f';
  ctx.beginPath();
  ctx.moveTo(cx - 26, eyeY + 83);
  ctx.quadraticCurveTo(cx - 9, eyeY + 73, cx, eyeY + 77.5);
  ctx.quadraticCurveTo(cx + 9, eyeY + 73, cx + 26, eyeY + 83);
  ctx.quadraticCurveTo(cx, eyeY + 87.5, cx - 26, eyeY + 83);
  ctx.fill();

  const lowerLip = ctx.createLinearGradient(cx, eyeY + 81, cx, eyeY + 98);
  lowerLip.addColorStop(0, '#a66056');
  lowerLip.addColorStop(0.5, '#c27e72');
  lowerLip.addColorStop(1, '#844841');
  ctx.fillStyle = lowerLip;
  ctx.beginPath();
  ctx.moveTo(cx - 24, eyeY + 83);
  ctx.quadraticCurveTo(cx, eyeY + 99, cx + 24, eyeY + 83);
  ctx.quadraticCurveTo(cx, eyeY + 87.5, cx - 24, eyeY + 83);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 26, 24, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 27, eyeY + 83);
  ctx.quadraticCurveTo(cx, eyeY + 86.2, cx + 27, eyeY + 83);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 228, 214, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx - 3, eyeY + 88.5, 8, 1.9, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Soft eye socket contour
  for (const side of [-1, 1]) {
    const ex = cx + side * 36;
    const sock = ctx.createRadialGradient(ex, eyeY - 4, 8, ex, eyeY - 2, 36);
    sock.addColorStop(0, 'rgba(68, 38, 30, 0.28)');
    sock.addColorStop(1, 'rgba(68, 38, 30, 0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.arc(ex, eyeY - 2, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft tapered natural eyebrows (no heavy comb hairs!)
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(42, 27, 22, 0.78)';
    ctx.beginPath();
    ctx.moveTo(cx + side * 12, eyeY - 21);
    ctx.quadraticCurveTo(cx + side * 36, eyeY - 32, cx + side * 66, eyeY - 19);
    ctx.quadraticCurveTo(cx + side * 40, eyeY - 24.5, cx + side * 12, eyeY - 16.5);
    ctx.closePath();
    ctx.fill();
  }

  // === RAZOR-SHARP EYES (Hero optical focal plane) ===
  function drawEye(ex, ey, side) {
    ctx.save();

    // Natural almond eye opening
    ctx.beginPath();
    ctx.moveTo(ex - side * 20, ey + 1.5);
    ctx.bezierCurveTo(ex - side * 11, ey - 13, ex + side * 11, ey - 12.5, ex + side * 22, ey + 0.5);
    ctx.bezierCurveTo(ex + side * 11, ey + 10.5, ex - side * 10, ey + 10.5, ex - side * 20, ey + 1.5);
    ctx.closePath();

    // Sclera gradient shaded under upper lid
    const sclera = ctx.createLinearGradient(ex, ey - 11, ex, ey + 10);
    sclera.addColorStop(0, '#9d908b');
    sclera.addColorStop(0.32, '#ede6df');
    sclera.addColorStop(0.75, '#e6ddd4');
    sclera.addColorStop(1, '#c4b6af');
    ctx.fillStyle = sclera;
    ctx.fill();

    ctx.clip();

    // Detailed amber-hazel iris with limbal ring and fine striations
    const ir = 10.8;
    const ix = ex - 0.5;
    const iy = ey - 0.8;

    const irisGrad = ctx.createRadialGradient(ix, iy, 2.0, ix, iy, ir);
    irisGrad.addColorStop(0, '#2a160b');
    irisGrad.addColorStop(0.34, '#b8762c');
    irisGrad.addColorStop(0.62, '#618269');
    irisGrad.addColorStop(0.86, '#2b4238');
    irisGrad.addColorStop(1, '#0e1312');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, ir, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 36; s++) {
      const ang = (s / 36) * Math.PI * 2;
      ctx.strokeStyle = s % 2 === 0 ? 'rgba(246, 200, 118, 0.38)' : 'rgba(20, 32, 28, 0.32)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(ang) * 4.0, iy + Math.sin(ang) * 4.0);
      ctx.lineTo(ix + Math.cos(ang) * (ir - 0.8), iy + Math.sin(ang) * (ir - 0.8));
      ctx.stroke();
    }

    ctx.fillStyle = '#070607';
    ctx.beginPath();
    ctx.arc(ix, iy, 4.3, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid cast shadow inside eye
    const lidShadow = ctx.createLinearGradient(ex, ey - 12, ex, ey - 2);
    lidShadow.addColorStop(0, 'rgba(18, 12, 12, 0.72)');
    lidShadow.addColorStop(1, 'rgba(18, 12, 12, 0)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(ex - 26, ey - 15, 52, 13);

    // Crisp dual Petzval catchlights
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.ellipse(ix - 3.4, iy - 3.1, 2.5, 1.85, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 210, 0.8)';
    ctx.beginPath();
    ctx.arc(ix + 3.0, iy + 2.6, 1.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Sleek tapered upper lash band (clean painterly silhouette, no spiky comb!)
    ctx.fillStyle = '#18100f';
    ctx.beginPath();
    ctx.moveTo(ex - side * 20.5, ey + 1.5);
    ctx.bezierCurveTo(ex - side * 11, ey - 14, ex + side * 12, ey - 14, ex + side * 24, ey - 1.5);
    ctx.bezierCurveTo(ex + side * 13, ey - 9.5, ex - side * 10, ey - 10, ex - side * 20.5, ey + 1.5);
    ctx.closePath();
    ctx.fill();

    // Subtle soft winged outer tip
    ctx.strokeStyle = 'rgba(24, 16, 15, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex + side * 17, ey - 5.5);
    ctx.quadraticCurveTo(ex + side * 23, ey - 7.5, ex + side * 26.5, ey - 10.5);
    ctx.stroke();

    // Subtle upper lid crease
    ctx.strokeStyle = 'rgba(72, 42, 34, 0.38)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(ex - side * 15, ey - 14);
    ctx.quadraticCurveTo(ex, ey - 20.5, ex + side * 20, ey - 12);
    ctx.stroke();

    // Subtle lower waterline
    ctx.strokeStyle = 'rgba(130, 88, 76, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ex - side * 16, ey + 4.5);
    ctx.quadraticCurveTo(ex, ey + 10, ex + side * 17, ey + 3.5);
    ctx.stroke();
  }

  drawEye(cx - 36, eyeY, -1);
  drawEye(cx + 36, eyeY, 1);

  ctx.restore();

  // Foreground hair sweep framing both sides of the face
  const sweepLeft = ctx.createLinearGradient(cx - 125, eyeY - 110, cx - 56, eyeY + 120);
  sweepLeft.addColorStop(0, '#493122');
  sweepLeft.addColorStop(0.55, '#1e1411');
  sweepLeft.addColorStop(1, '#100c0d');
  ctx.fillStyle = sweepLeft;
  ctx.beginPath();
  ctx.moveTo(cx + 12, eyeY - 132);
  ctx.bezierCurveTo(cx - 64, eyeY - 142, cx - 126, eyeY - 82, cx - 118, eyeY + 34);
  ctx.bezierCurveTo(cx - 112, eyeY + 110, cx - 96, eyeY + 160, cx - 72, eyeY + 178);
  ctx.bezierCurveTo(cx - 88, eyeY + 95, cx - 88, eyeY - 26, cx - 74, eyeY - 62);
  ctx.bezierCurveTo(cx - 56, eyeY - 102, cx - 16, eyeY - 114, cx + 12, eyeY - 132);
  ctx.fill();

  const sweepRight = ctx.createLinearGradient(cx + 42, eyeY - 130, cx + 128, eyeY + 110);
  sweepRight.addColorStop(0, '#2c1e16');
  sweepRight.addColorStop(0.5, '#150f0f');
  sweepRight.addColorStop(1, '#2d1e19');
  ctx.fillStyle = sweepRight;
  ctx.beginPath();
  ctx.moveTo(cx - 12, eyeY - 128);
  ctx.bezierCurveTo(cx + 68, eyeY - 140, cx + 132, eyeY - 76, cx + 122, eyeY + 46);
  ctx.bezierCurveTo(cx + 114, eyeY + 122, cx + 96, eyeY + 168, cx + 70, eyeY + 186);
  ctx.bezierCurveTo(cx + 88, eyeY + 92, cx + 94, eyeY - 22, cx + 76, eyeY - 64);
  ctx.bezierCurveTo(cx + 56, eyeY - 104, cx + 16, eyeY - 116, cx - 12, eyeY - 128);
  ctx.fill();

  // Warm rim light strands on left hair arc
  ctx.strokeStyle = 'rgba(244, 198, 128, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 64, eyeY - 116);
  ctx.bezierCurveTo(cx - 118, eyeY - 78, cx - 120, eyeY + 28, cx - 98, eyeY + 118);
  ctx.stroke();

  // Cool teal rim strand on right hair arc
  ctx.strokeStyle = 'rgba(130, 224, 228, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx + 76, eyeY - 104);
  ctx.bezierCurveTo(cx + 126, eyeY - 56, cx + 124, eyeY + 40, cx + 102, eyeY + 128);
  ctx.stroke();

  ctx.restore();
  return c;
}

/* Three.js setup */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const fgCanvas = createPortraitCanvas();
const fgTex = new THREE.CanvasTexture(fgCanvas);
fgTex.minFilter = THREE.LinearFilter;
fgTex.magFilter = THREE.LinearFilter;

const bgPlaceholder = new THREE.DataTexture(new Uint8Array([14, 12, 18, 255]), 1, 1);
bgPlaceholder.needsUpdate = true;

const uniforms = {
  uBg: { value: bgPlaceholder },
  uFg: { value: fgTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uSwirl: { value: 0.0 },
  uEyeCenter: { value: EYE_CENTER.clone() },
  uMaxAngle: { value: MAX_SWIRL_ANGLE },
  uSweetRadius: { value: SWEET_SPOT_RADIUS },
  uOuterRadius: { value: OUTER_VORTEX_RADIUS },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uBg;
  uniform sampler2D uFg;
  uniform vec2 uResolution;
  uniform float uSwirl;
  uniform vec2 uEyeCenter;
  uniform float uMaxAngle;
  uniform float uSweetRadius;
  uniform float uOuterRadius;

  varying vec2 vUv;

  vec2 rotAround(vec2 p, vec2 c, float a) {
    vec2 d = p - c;
    float cs = cos(a);
    float sn = sin(a);
    return c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
  }

  vec2 coverUv(vec2 uv, float texAspect, float viewAspect) {
    vec2 r = uv;
    if (viewAspect > texAspect) {
      float s = texAspect / viewAspect;
      r.y = (r.y - 0.5) * s + 0.5;
    } else {
      float s = viewAspect / texAspect;
      r.x = (r.x - 0.5) * s + 0.5;
    }
    return clamp(r, vec2(0.002), vec2(0.998));
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float texAspect = 16.0 / 9.0;

    // Aspect-corrected offset from sitter's eyes (optical axis)
    vec2 d = vUv - uEyeCenter;
    vec2 dAspect = vec2(d.x * viewAspect, d.y);
    float rDist = length(dAspect);

    // Petzval field curvature mask: razor-sharp at eyes, swirling strongly outward
    float fieldMask = smoothstep(uSweetRadius, uOuterRadius, rDist);
    float outerBoost = smoothstep(0.18, 0.78, rDist);
    float swirlAmt = uSwirl * fieldMask;

    // Signature tangential arc smear (cat's-eye Petzval swirl)
    float arcSpan = swirlAmt * uMaxAngle * (0.65 + 0.85 * outerBoost);

    // Subtle radial optical barrel warp at wide aperture
    vec2 warpedCenterUv = vUv;
    if (uSwirl > 0.001) {
      float pinch = 1.0 - 0.055 * uSwirl * smoothstep(0.16, 0.9, rDist);
      warpedCenterUv = uEyeCenter + d * pinch;
    }

    vec3 bgAccum = vec3(0.0);
    vec3 bokehPeak = vec3(0.0);
    float wSum = 0.0;

    const int TAPS = 45;
    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (2.0 / float(TAPS));
    for (int i = 0; i < TAPS; i++) {
      float t = (float(i) / float(TAPS - 1)) * 2.0 - 1.0 + dither; // -1..1 silky jittered
      float a = t * arcSpan;

      // Subtle elliptical radial spread for cat's-eye Petzval highlight stretch
      float radialScale = 1.0 + t * t * swirlAmt * 0.055;
      vec2 baseP = uEyeCenter + (warpedCenterUv - uEyeCenter) * radialScale;

      // Rotate in aspect-corrected space for smooth circular arcs
      vec2 rel = vec2((baseP.x - uEyeCenter.x) * viewAspect, baseP.y - uEyeCenter.y);
      float cs = cos(a);
      float sn = sin(a);
      vec2 rotRel = vec2(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs);
      vec2 sampleUv = uEyeCenter + vec2(rotRel.x / viewAspect, rotRel.y);
      vec2 cUv = coverUv(sampleUv, texAspect, viewAspect);

      // Slight lateral chromatic aberration at outer field
      float ca = swirlAmt * outerBoost * 0.0065;
      vec2 caShift = normalize(rel + vec2(0.0001)) * vec2(ca / viewAspect, ca);
      float colR = texture2D(uBg, clamp(cUv + caShift, 0.002, 0.998)).r;
      float colG = texture2D(uBg, cUv).g;
      float colB = texture2D(uBg, clamp(cUv - caShift, 0.002, 0.998)).b;
      vec3 cCol = vec3(colR, colG, colB);

      // Bell weight along the curved arc, brighter highlights persist longer (specular bokeh)
      float w = exp(-t * t * 1.45);
      float lum = dot(cCol, vec3(0.299, 0.587, 0.114));
      float bokehW = w * (1.0 + smoothstep(0.45, 0.92, lum) * uSwirl * 2.4);

      bgAccum += cCol * bokehW;
      wSum += bokehW;
      bokehPeak = max(bokehPeak, cCol * (0.45 + 0.55 * w));
    }

    vec3 bgCol = bgAccum / max(wSum, 0.0001);

    // Blend subtle bright Petzval crescent arcs onto background highlights
    bgCol = mix(bgCol, max(bgCol, bokehPeak * 0.96), swirlAmt * 0.42);

    // Very soft ambient swirl halo around hair perimeter
    float edgeBlur = uSwirl * smoothstep(0.18, 0.58, rDist);
    bgCol *= 1.0 + 0.12 * edgeBlur;

    // Characteristic Petzval brass-barrel optical corner vignetting
    float vig = 1.0 - smoothstep(0.46, 1.08, rDist) * (0.14 + 0.46 * uSwirl);
    bgCol *= vig;

    // Soften outer portrait shoulder edges slightly at f/1.9 while eyes remain razor-sharp!
    vec2 fgBaseUv = coverUv(vUv, texAspect, viewAspect);
    vec4 fgSharp = texture2D(uFg, fgBaseUv);

    // Compute localized sharpness on eyes and face interior (never blur inside sweet spot!)
    float fgDist = length(vec2((vUv.x - uEyeCenter.x) * viewAspect, vUv.y - uEyeCenter.y));
    float fgSoftMask = smoothstep(0.155, 0.38, fgDist) * uSwirl * 0.85;
    vec3 fgCol = fgSharp.rgb;
    if (fgSoftMask > 0.01) {
      vec2 off = vec2(fgSoftMask * 0.0065 / viewAspect, fgSoftMask * 0.0065);
      vec3 f1 = texture2D(uFg, clamp(fgBaseUv + vec2(off.x, 0.0), 0.002, 0.998)).rgb;
      vec3 f2 = texture2D(uFg, clamp(fgBaseUv - vec2(off.x, 0.0), 0.002, 0.998)).rgb;
      vec3 f3 = texture2D(uFg, clamp(fgBaseUv + vec2(0.0, off.y), 0.002, 0.998)).rgb;
      vec3 f4 = texture2D(uFg, clamp(fgBaseUv - vec2(0.0, off.y), 0.002, 0.998)).rgb;
      fgCol = mix(fgSharp.rgb, (f1 + f2 + f3 + f4) * 0.25, fgSoftMask * 0.65);
    }

    // Subtle crisp catchlight micro-punch on sitter's eyes as lens opens wide
    float eyeRing = 1.0 - smoothstep(0.04, 0.13, fgDist);
    fgCol += vec3(0.035, 0.028, 0.02) * eyeRing * uSwirl;

    // Composite sitter cleanly over the Petzval vortex
    vec3 outCol = mix(bgCol, fgCol, fgSharp.a);

    // Delicate warm brass-lens optical flare glow entering upper-right corner wide open
    float flare = exp(-length(vUv - vec2(0.84, 0.82)) * 2.6) * uSwirl * 0.12;
    outCol += vec3(0.95, 0.72, 0.38) * flare;

    // Fine darkroom film grain
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    outCol += (grain - 0.5) * 0.018;

    gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
);
scene.add(quad);

function render() {
  renderer.render(scene, camera);
}

function updateUI(p) {
  // Smooth ease for dramatic Petzval vortex blooming across 0 -> 0.5 -> 1
  const swirl = Math.pow(p, 0.88);
  uniforms.uSwirl.value = swirl;

  // Interpolate engraved f-stop readout f/8.0 -> f/4.0 -> f/1.9
  const idx = p * (FSTOPS.length - 1);
  const i0 = Math.min(FSTOPS.length - 2, Math.floor(idx));
  const f = FSTOPS[i0] + (FSTOPS[i0 + 1] - FSTOPS[i0]) * (idx - i0);
  const fStr = `f/${f.toFixed(1)}`;

  valFstop.textContent = fStr;
  dialNum.textContent = fStr;
  valSwirl.textContent = `${Math.round(swirl * 100)}%`;

  if (p < 0.22) {
    valState.textContent = 'Planar';
    dialSub.textContent = 'sharp';
  } else if (p < 0.72) {
    valState.textContent = 'Blooming';
    dialSub.textContent = 'swirl';
  } else {
    valState.textContent = 'Vortex';
    dialSub.textContent = 'wide open';
  }

  // Rotate engraved brass dial & slightly open iris blades
  dialRing.setAttribute('transform', `rotate(${(-p * 128).toFixed(2)} 80 80)`);
  const bladeScale = 0.84 + p * 0.34;
  irisBlades.setAttribute(
    'transform',
    `translate(80 80) scale(${bladeScale.toFixed(3)}) rotate(${(p * 24).toFixed(2)}) translate(-80 -80)`,
  );
  barFill.style.transform = `scaleX(${p.toFixed(3)})`;

  render();
}

/* Load local /assets/abstract-08.jpg and bake bokeh backdrop */
const bgImg = new Image();
bgImg.onload = () => {
  const bgCanvas = createBackgroundCanvas(bgImg);
  const bgTex = new THREE.CanvasTexture(bgCanvas);
  bgTex.minFilter = THREE.LinearFilter;
  bgTex.magFilter = THREE.LinearFilter;
  uniforms.uBg.value = bgTex;
  render();
};
bgImg.src = '/assets/abstract-08.jpg';

/* Initial render */
updateUI(0);

/* Scroll-driven rack focus */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  updateUI(0.75);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => updateUI(proxy.p),
  });
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  render();
});
