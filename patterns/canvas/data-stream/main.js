/**
 * Data Stream.
 *
 * Renders multi-tiered horizontal data lanes carrying glowing packet streaks, binary dashes,
 * priority amber interrupts, and monospace packet headers across the viewport as a pure
 * function of wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LANE_COUNT = 38; // number of parallel horizontal data tracks
const PACKETS_PER_LANE = 4; // streaming bursts per track
const BASE_SPEED = 240; // minimum packet velocity in px/sec
const SPEED_VARIANCE = 340; // extra velocity spread across lanes in px/sec
const WARMUP = 4.2; // seconds pre-advanced so streams span the screen on frame 0
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const COLORS = {
  rail: 'rgba(92, 130, 180, 0.14)',
  grid: 'rgba(92, 130, 180, 0.08)',
  cyan: '#38e8ff',
  blue: '#4d8dff',
  amber: '#ffb84d',
  label: 'rgba(182, 222, 255, 0.62)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let lanes = [];

let seed = 9187;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Pre-render horizontal glowing streak sprites once to avoid per-frame gradient allocations.
function makeStreakSprite(colorHex, headHex) {
  const off = document.createElement('canvas');
  off.width = 160;
  off.height = 12;
  const sctx = off.getContext('2d');

  // Outer soft bloom band.
  const glow = sctx.createLinearGradient(0, 0, 156, 0);
  glow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  glow.addColorStop(0.55, `${colorHex}26`);
  glow.addColorStop(0.95, `${colorHex}66`);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
  sctx.fillStyle = glow;
  sctx.fillRect(0, 1, 156, 10);

  // Crisp core line.
  const core = sctx.createLinearGradient(0, 0, 156, 0);
  core.addColorStop(0, 'rgba(0, 0, 0, 0)');
  core.addColorStop(0.45, `${colorHex}88`);
  core.addColorStop(0.92, colorHex);
  core.addColorStop(1, headHex);
  sctx.fillStyle = core;
  sctx.fillRect(0, 4.5, 156, 3);

  // Bright leading packet head.
  sctx.fillStyle = headHex;
  sctx.fillRect(153, 3.5, 5, 5);
  return off;
}

const STREAKS = [
  makeStreakSprite(COLORS.cyan, '#e8fcff'),
  makeStreakSprite(COLORS.blue, '#d6e6ff'),
  makeStreakSprite(COLORS.amber, '#fff3d1'),
];

const TAGS = [
  'PKT:0x4F2A', 'SYN:99.4%', 'BUS:08→FRA', 'ACK:14.2G',
  'CRC:VALID', 'MUX:0xA19C', 'SEQ:80412', 'TX:0.38ms',
];

function buildLanes() {
  seed = 9187;
  lanes = [];
  const marginY = height * 0.08;
  const spanY = height - marginY * 2;

  for (let i = 0; i < LANE_COUNT; i++) {
    const depth = rand(); // 0 = far/subtle, 1 = foreground/bright
    const y = marginY + (i / Math.max(1, LANE_COUNT - 1)) * spanY;
    const speed = (BASE_SPEED + depth * SPEED_VARIANCE) * (0.85 + rand() * 0.35);
    const dir = i % 7 === 0 ? -1 : 1; // occasional reverse ACK channel
    const packets = [];
    for (let j = 0; j < PACKETS_PER_LANE; j++) {
      const kind = rand() < 0.16 ? 2 : rand() < 0.55 ? 0 : 1;
      packets.push({
        offset: rand() * (width + 600),
        length: 90 + rand() * 240 * (0.65 + depth * 0.65),
        thickness: kind === 2 ? 9 : 4 + depth * 6,
        kind,
        dashed: rand() < 0.38,
        tag: rand() < 0.24 && depth > 0.55 ? TAGS[(i * 3 + j) % TAGS.length] : null,
      });
    }
    lanes.push({ y, depth, speed, dir, packets, tickPhase: rand() * 80 });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildLanes();
}

function render(now) {
  const t = now + WARMUP;
  ctx.clearRect(0, 0, width, height);

  // Subtle vertical clock buses and sweeping telemetry scanner.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const colStep = Math.max(110, Math.round(width / 10));
  ctx.beginPath();
  for (let x = colStep; x < width; x += colStep) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  ctx.stroke();

  const scanX = ((t * 170) % (width + 260)) - 130;
  ctx.fillStyle = 'rgba(56, 232, 255, 0.045)';
  ctx.fillRect(scanX - 48, 0, 96, height);
  ctx.fillStyle = 'rgba(56, 232, 255, 0.18)';
  ctx.fillRect(scanX, 0, 1.5, height);

  // Base horizontal tracks.
  ctx.strokeStyle = COLORS.rail;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < lanes.length; i++) {
    const y = Math.round(lanes[i].y) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Streaming packets, segmented binary bursts, and telemetry labels.
  ctx.font = `500 10px ${MONO}`;
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  const wrapSpan = width + 520;

  for (let i = 0; i < lanes.length; i++) {
    const lane = lanes[i];
    const alpha = 0.28 + lane.depth * 0.72;

    for (let j = 0; j < lane.packets.length; j++) {
      const pkt = lane.packets[j];
      const raw = (pkt.offset + t * lane.speed * lane.dir) % wrapSpan;
      const headX = (raw < 0 ? raw + wrapSpan : raw) - 220;
      const sprite = STREAKS[pkt.kind];

      ctx.globalAlpha = alpha;
      if (lane.dir > 0) {
        ctx.drawImage(sprite, headX - pkt.length, lane.y - pkt.thickness * 0.5, pkt.length, pkt.thickness);
      } else {
        ctx.save();
        ctx.translate(headX, lane.y);
        ctx.scale(-1, 1);
        ctx.drawImage(sprite, -pkt.length, -pkt.thickness * 0.5, pkt.length, pkt.thickness);
        ctx.restore();
      }

      // Optional trailing bit-blocks behind the main streak.
      if (pkt.dashed) {
        ctx.fillStyle = pkt.kind === 2 ? COLORS.amber : pkt.kind === 0 ? COLORS.cyan : COLORS.blue;
        const stepDir = -lane.dir;
        for (let b = 0; b < 5; b++) {
          const bx = headX + stepDir * (pkt.length + 10 + b * 14);
          const bw = b % 2 === 0 ? 7 : 3;
          ctx.globalAlpha = alpha * (0.65 - b * 0.11);
          ctx.fillRect(bx, lane.y - 1.2, bw, 2.4);
        }
      }

      // Highlight node pulse when a foreground packet crosses a vertical clock bus.
      const colDist = Math.abs((headX % colStep) - colStep * 0.5);
      if (lane.depth > 0.62 && colDist > colStep * 0.44) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = pkt.kind === 2 ? COLORS.amber : COLORS.cyan;
        ctx.beginPath();
        ctx.arc(headX, lane.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (pkt.tag && headX > width * 0.34 && headX < width - 24) {
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = pkt.kind === 2 ? COLORS.amber : COLORS.label;
        ctx.fillText(pkt.tag, headX - 6, lane.y - 5);
      }
    }
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
