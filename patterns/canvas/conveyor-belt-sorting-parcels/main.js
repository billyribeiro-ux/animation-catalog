/**
 * Conveyor Belt Sorting Parcels.
 * An automated logistics line rendered on 2D canvas: ribbed belt slats travel past an
 * overhead optical barcode scanner while three pneumatic sorting arms extend and retract
 * to divert color-tagged cartons onto parallel roller chutes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BELT_SPEED = 148; // pixels per second along the main conveyor at 1280x720
const SPAWN_INTERVAL = 1.05; // seconds between consecutive parcels entering the belt
const PUSH_DURATION = 0.46; // seconds a pneumatic arm takes to push a parcel into its chute
const CHUTE_SPEED = 165; // pixels per second as parcels glide down a roller chute
const ZONES = [
  { label: 'BAY A', color: '#2b67e8', tint: '#dbe6fd' },
  { label: 'BAY B', color: '#1b9e6c', tint: '#d5f2e6' },
  { label: 'BAY C', color: '#de4830', tint: '#fadcd6' },
];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let line = { left: 460, right: 1220, y: 270, beltH: 94, scannerX: 540, chutes: [680, 895, 1110], chuteEndY: 640 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  const side = width >= 900;
  line.left = side ? Math.round(width * 0.35) : Math.round(width * 0.05);
  line.right = Math.round(width * 0.96);
  line.y = Math.round(height * 0.36);
  line.beltH = Math.round(92 * unit);
  const span = line.right - line.left;
  line.scannerX = Math.round(line.left + span * 0.13);
  line.chutes = [
    Math.round(line.left + span * 0.34),
    Math.round(line.left + span * 0.59),
    Math.round(line.left + span * 0.84),
  ];
  line.chuteEndY = Math.round(height * 0.88);
}

// Deterministic parcel sequence (varied order so all 3 chutes fire briskly)
const ZONE_PATTERN = [0, 2, 1, 0, 1, 2, 2, 0, 1];
function parcelZone(id) {
  const idx = ((id % ZONE_PATTERN.length) + ZONE_PATTERN.length) % ZONE_PATTERN.length;
  return ZONE_PATTERN[idx];
}

function drawParcel(x, y, w, h, zoneIndex, tilt, scanned) {
  const z = ZONES[zoneIndex];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Soft cast shadow on belt or rollers
  ctx.fillStyle = 'rgba(21, 26, 33, 0.22)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 4 * unit, -h / 2 + 6 * unit, w, h, 5 * unit);
  ctx.fill();

  // Warm kraft carton body
  ctx.fillStyle = '#d8b48a';
  ctx.strokeStyle = '#5c462e';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 5 * unit);
  ctx.fill();
  ctx.stroke();

  // Packing tape seam across center
  ctx.fillStyle = 'rgba(255, 248, 236, 0.42)';
  ctx.fillRect(-w / 2 + 2 * unit, -4 * unit, w - 4 * unit, 8 * unit);

  // Color-coded destination routing strip
  ctx.fillStyle = z.color;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6 * unit, -h / 2 + 6 * unit, w - 12 * unit, 12 * unit, 2 * unit);
  ctx.fill();

  // White shipping barcode sticker
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-w / 2 + 7 * unit, 6 * unit, 22 * unit, 13 * unit);
  ctx.fillStyle = '#151a21';
  for (let b = 0; b < 5; b++) {
    ctx.fillRect(-w / 2 + (10 + b * 3.5) * unit, 8.5 * unit, (b % 2 === 0 ? 1.8 : 1.1) * unit, 8 * unit);
  }

  // Subtle green check dot once scanned
  if (scanned) {
    ctx.beginPath();
    ctx.arc(w / 2 - 11 * unit, h / 2 - 11 * unit, 4 * unit, 0, Math.PI * 2);
    ctx.fillStyle = z.color;
    ctx.fill();
  }

  ctx.restore();
}

function render(now) {
  const speed = BELT_SPEED * unit;
  const chuteSpeed = CHUTE_SPEED * unit;
  const halfBelt = line.beltH / 2;
  const chuteW = 84 * unit;

  ctx.clearRect(0, 0, width, height);

  // Subtle factory floor drafting grid
  ctx.save();
  ctx.strokeStyle = 'rgba(21, 26, 33, 0.05)';
  ctx.lineWidth = 1;
  const grid = 40 * unit;
  for (let gx = line.left - grid; gx < width; gx += grid) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = grid; gy < height; gy += grid) {
    ctx.beginPath();
    ctx.moveTo(line.left - grid, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Three downward roller chutes + shipping bay headers
  for (let c = 0; c < 3; c++) {
    const cx = line.chutes[c];
    const z = ZONES[c];
    const topY = line.y + halfBelt;
    const h = line.chuteEndY - topY;

    // Chute side rails
    ctx.fillStyle = '#d9dfe6';
    ctx.strokeStyle = '#9aa6b5';
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    ctx.roundRect(cx - chuteW / 2, topY - 2 * unit, chuteW, h, 8 * unit);
    ctx.fill();
    ctx.stroke();

    // Moving cylindrical rollers inside the chute
    const rollerGap = 22 * unit;
    const offset = (now * chuteSpeed * 0.45) % rollerGap;
    ctx.strokeStyle = '#aeb9c7';
    ctx.lineWidth = 3.2 * unit;
    for (let ry = topY + 10 * unit + offset; ry < line.chuteEndY - 38 * unit; ry += rollerGap) {
      ctx.beginPath();
      ctx.moveTo(cx - chuteW / 2 + 8 * unit, ry);
      ctx.lineTo(cx + chuteW / 2 - 8 * unit, ry);
      ctx.stroke();
    }

    // Color-coded destination bay footer badge
    ctx.fillStyle = z.tint;
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1.8 * unit;
    ctx.beginPath();
    ctx.roundRect(cx - chuteW / 2 - 4 * unit, line.chuteEndY - 36 * unit, chuteW + 8 * unit, 36 * unit, 6 * unit);
    ctx.fill();
    ctx.stroke();

    ctx.font = `600 ${Math.round(11 * unit)}px ${MONO}`;
    ctx.fillStyle = z.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(z.label, cx, line.chuteEndY - 18 * unit);
  }

  // Main horizontal conveyor frame & moving slatted rubber belt
  ctx.save();
  ctx.fillStyle = '#1d232c';
  ctx.strokeStyle = '#485466';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.roundRect(line.left, line.y - halfBelt - 6 * unit, line.right - line.left, line.beltH + 12 * unit, 10 * unit);
  ctx.fill();
  ctx.stroke();

  // Clipped belt surface with moving ribs and directional chevrons
  ctx.beginPath();
  ctx.roundRect(line.left + 4 * unit, line.y - halfBelt, line.right - line.left - 8 * unit, line.beltH, 6 * unit);
  ctx.fillStyle = '#28303c';
  ctx.fill();
  ctx.clip();

  const slatGap = 28 * unit;
  const slatShift = (now * speed) % slatGap;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2 * unit;
  for (let sx = line.left - slatGap + slatShift; sx < line.right + slatGap; sx += slatGap) {
    ctx.beginPath();
    ctx.moveTo(sx, line.y - halfBelt);
    ctx.lineTo(sx, line.y + halfBelt);
    ctx.stroke();
  }
  ctx.restore();

  // Track pneumatic arm extension per chute and active scanner color
  const armPush = [0, 0, 0];
  let scannerActiveColor = null;

  // Evaluate all parcels currently visible on the belt or in the chutes
  const latestId = Math.floor(now / SPAWN_INTERVAL);
  const parcelsToDraw = [];
  for (let id = latestId - 9; id <= latestId + 1; id++) {
    const age = now - id * SPAWN_INTERVAL;
    if (age < 0) continue;
    const zone = parcelZone(id);
    const targetX = line.chutes[zone];
    const startX = line.left - 34 * unit;
    const travelToChute = (targetX - startX) / speed;
    const w = (54 + (Math.abs(id * 7) % 3) * 6) * unit;
    const h = (44 + (Math.abs(id * 5) % 2) * 5) * unit;

    let px = startX + age * speed;
    let py = line.y;
    let tilt = 0;
    const scanned = px > line.scannerX;

    if (Math.abs(px - line.scannerX) < 28 * unit) {
      scannerActiveColor = ZONES[zone].color;
    }

    if (age < travelToChute) {
      // Riding main conveyor rightward
      if (px > line.left - 40 * unit && px < line.right + 40 * unit) {
        parcelsToDraw.push({ px, py, w, h, zone, tilt, scanned });
      }
    } else {
      const pushAge = age - travelToChute;
      if (pushAge < PUSH_DURATION) {
        // Being diverted smoothly off the belt into its chute
        const p = pushAge / PUSH_DURATION;
        const smooth = p * p * (3 - 2 * p);
        px = targetX + Math.sin(p * Math.PI) * 10 * unit;
        py = line.y + smooth * (halfBelt + 36 * unit);
        tilt = Math.sin(p * Math.PI) * 0.14;
        // Arm extends during push and retracts cleanly
        const ext = p < 0.62 ? Math.sin((p / 0.62) * (Math.PI / 2)) : Math.cos(((p - 0.62) / 0.38) * (Math.PI / 2));
        armPush[zone] = Math.max(armPush[zone], ext);
        parcelsToDraw.push({ px, py, w, h, zone, tilt, scanned: true });
      } else {
        // Gliding smoothly down the roller chute into its bay
        const chuteAge = pushAge - PUSH_DURATION;
        px = targetX;
        py = line.y + halfBelt + 36 * unit + chuteAge * chuteSpeed;
        if (py < line.chuteEndY - 36 * unit) {
          parcelsToDraw.push({ px, py, w, h, zone, tilt: 0, scanned: true });
        }
      }
    }
  }

  // Draw pneumatic sorting actuators on the top rail opposite each chute
  for (let c = 0; c < 3; c++) {
    const cx = line.chutes[c];
    const z = ZONES[c];
    const baseTop = line.y - halfBelt - 64 * unit;
    const extPx = armPush[c] * (line.beltH * 0.88);

    // Cylinder housing
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#6f7c8e';
    ctx.lineWidth = 1.8 * unit;
    ctx.beginPath();
    ctx.roundRect(cx - 24 * unit, baseTop, 48 * unit, 56 * unit, 6 * unit);
    ctx.fill();
    ctx.stroke();

    // Status LED on actuator housing
    ctx.beginPath();
    ctx.arc(cx, baseTop + 16 * unit, 5 * unit, 0, Math.PI * 2);
    ctx.fillStyle = armPush[c] > 0.05 ? z.color : '#cbd3dd';
    ctx.fill();

    // Chrome piston rod + amber pusher paddle
    const rodStart = baseTop + 56 * unit;
    const paddleY = rodStart + extPx;
    ctx.fillStyle = '#9aa6b5';
    ctx.fillRect(cx - 5 * unit, rodStart, 10 * unit, extPx + 6 * unit);

    ctx.fillStyle = '#eb9418';
    ctx.strokeStyle = '#151a21';
    ctx.lineWidth = 1.5 * unit;
    ctx.beginPath();
    ctx.roundRect(cx - 26 * unit, paddleY, 52 * unit, 12 * unit, 3 * unit);
    ctx.fill();
    ctx.stroke();
  }

  // Draw parcels
  for (const p of parcelsToDraw) {
    drawParcel(p.px, p.py, p.w, p.h, p.zone, p.tilt, p.scanned);
  }

  // Overhead optical barcode scanner bridge drawn above parcels
  const sx = line.scannerX;
  ctx.save();
  // Active laser scan curtain across belt
  ctx.strokeStyle = scannerActiveColor || 'rgba(235, 148, 24, 0.35)';
  ctx.lineWidth = (scannerActiveColor ? 3.5 : 1.5) * unit;
  ctx.beginPath();
  ctx.moveTo(sx, line.y - halfBelt);
  ctx.lineTo(sx, line.y + halfBelt);
  ctx.stroke();

  // Gantry arch
  ctx.fillStyle = '#151a21';
  ctx.beginPath();
  ctx.roundRect(sx - 12 * unit, line.y - halfBelt - 22 * unit, 24 * unit, line.beltH + 44 * unit, 6 * unit);
  ctx.fill();
  ctx.fillStyle = scannerActiveColor || '#eb9418';
  ctx.beginPath();
  ctx.roundRect(sx - 4 * unit, line.y - 16 * unit, 8 * unit, 32 * unit, 3 * unit);
  ctx.fill();

  ctx.font = `600 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = '#637081';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN', sx, line.y - halfBelt - 32 * unit);
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
