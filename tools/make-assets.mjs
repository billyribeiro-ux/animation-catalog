#!/usr/bin/env node
// Generates every image, frame sequence and video the catalog uses, so nothing depends on
// third-party assets. Artwork is drawn on a canvas in headless Chrome; the frame sequence is
// rendered with the vendored three.js and encoded with ffmpeg when it is on PATH.
//
//   node tools/make-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BROWSER_ARGS, ROOT, launchChromium, load, startServer } from './lib.mjs';

const out = path.join(ROOT, 'assets');
fs.mkdirSync(path.join(out, 'sequence'), { recursive: true });
const save = (file, dataUrl) => {
  fs.writeFileSync(path.join(out, file), Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
};

// --- Abstract artwork -------------------------------------------------------------------------
const PALETTES = [
  ['#0b1026', '#24408e', '#5b7cff', '#9ad7ff', '#ff7a59'],
  ['#f3ead9', '#e2532a', '#f0a04b', '#1b1b1b', '#8c2f1b'],
  ['#efe6d5', '#c1440e', '#1a1a1a'],
  ['#0a0a0a', '#f4f1ea', '#ff5a1f'],
  ['#f6d7b0', '#e28b6a', '#b6553a', '#6f2c1e', '#2a1113'],
  ['#101418', '#00e5ff', '#ff2bd6', '#f4f1ea'],
  ['#f4efe4', '#2f5d50', '#e07a2f', '#1f3a93'],
  ['#111015', '#f4f1ea', '#ffb347', '#6cd4ff'],
];

const artwork = ({ index, seed, palettes }) => {
  const W = 1600;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  const palette = palettes[index];
  let state = seed;
  const rnd = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const fill = (color) => {
    x.fillStyle = color;
    x.fillRect(0, 0, W, H);
  };
  const grain = (alpha) => {
    const image = x.getImageData(0, 0, W, H);
    for (let i = 0; i < image.data.length; i += 4) {
      const n = (rnd() - 0.5) * alpha * 255;
      image.data[i] += n;
      image.data[i + 1] += n;
      image.data[i + 2] += n;
    }
    x.putImageData(image, 0, 0);
  };
  if (index === 0) {
    fill(palette[0]);
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 12; i++) {
      const cx = rnd() * W;
      const cy = rnd() * H;
      const radius = 220 + rnd() * 520;
      const gradient = x.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, palette[1 + Math.floor(rnd() * 4)]);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gradient;
      x.fillRect(0, 0, W, H);
    }
  } else if (index === 1) {
    fill(palette[0]);
    x.lineWidth = 26;
    for (let r = 1800; r > 0; r -= 78) {
      x.strokeStyle = palette[1 + Math.floor(rnd() * 4)];
      x.beginPath();
      x.arc(W * 0.72, H * 1.05, r, Math.PI, Math.PI * 2);
      x.stroke();
    }
  } else if (index === 2) {
    fill(palette[0]);
    x.fillStyle = palette[1];
    for (let i = -40; i < 70; i++) {
      x.beginPath();
      const offset = i * 44;
      for (let y = 0; y <= H; y += 20) x.lineTo(offset + y * 0.55 + Math.sin(y / 150 + i / 9) * 18, y);
      for (let y = H; y >= 0; y -= 20) x.lineTo(offset + y * 0.55 + 22 + Math.sin(y / 150 + i / 9) * 18, y);
      x.fill();
    }
  } else if (index === 3) {
    fill(palette[0]);
    x.fillStyle = palette[2];
    for (let gy = 0; gy < 26; gy++) {
      for (let gx = 0; gx < 42; gx++) {
        const px = gx * 40 + 20;
        const py = gy * 40 + 20;
        const radius = 3 + 13 * (0.5 + 0.5 * Math.sin(gx / 3.2 + gy / 5.5));
        x.beginPath();
        x.arc(px, py + Math.sin(gx / 7) * 18, radius, 0, Math.PI * 2);
        x.fill();
      }
    }
  } else if (index === 4) {
    fill(palette[0]);
    for (let layer = 0; layer < 7; layer++) {
      x.fillStyle = palette[Math.min(4, 1 + Math.floor(layer / 1.6))];
      x.beginPath();
      x.moveTo(0, H);
      const base = 220 + layer * 115;
      for (let px = 0; px <= W; px += 40) x.lineTo(px, base + Math.sin(px / 210 + layer * 1.7) * 70 + Math.sin(px / 67 + layer) * 22);
      x.lineTo(W, H);
      x.fill();
    }
  } else if (index === 5) {
    const gradient = x.createLinearGradient(0, 0, W, H);
    gradient.addColorStop(0, palette[0]);
    gradient.addColorStop(1, '#1c2733');
    fill(gradient);
    for (let i = 0; i < 190; i++) {
      const y = rnd() * H;
      const height = 4 + rnd() * 46;
      const shift = (rnd() - 0.5) * 260;
      x.globalCompositeOperation = rnd() < 0.16 ? 'screen' : 'source-over';
      x.fillStyle = rnd() < 0.22 ? palette[2 + Math.floor(rnd() * 2)] : `rgba(244,241,234,${0.25 + rnd() * 0.7})`;
      x.fillRect(shift, y, 120 + rnd() * 900, height);
    }
    x.globalCompositeOperation = 'source-over';
  } else if (index === 6) {
    fill(palette[0]);
    x.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 9; i++) {
      x.fillStyle = palette[1 + (i % 3)];
      x.beginPath();
      x.arc(rnd() * W, rnd() * H, 160 + rnd() * 300, 0, Math.PI * 2);
      x.fill();
    }
    x.globalCompositeOperation = 'source-over';
  } else {
    fill(palette[0]);
    for (let gy = 0; gy < 10; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        const hue = (gx / 16 + gy / 10) * 360 + seed;
        x.fillStyle = `hsl(${hue} 62% ${46 + Math.sin(gx / 2 + gy / 3) * 20}%)`;
        x.save();
        x.translate(gx * 100 + 50, gy * 100 + 50);
        x.rotate(((gx + gy) % 4) * Math.PI / 4);
        x.fillRect(-34, -34, 68 + Math.sin(gx * gy) * 18, 68 + Math.cos(gx * gy) * 18);
        x.restore();
      }
    }
  }
  grain(0.07);
  return canvas.toDataURL('image/jpeg', 0.82);
};

// --- Depth pair: a layered landscape and its matching depth map ------------------------------
const landscape = ({ depthOnly }) => {
  const W = 1600;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  const layers = [
    { base: 430, amp: 60, freq: 260, color: '#c9a7c9', depth: 46 },
    { base: 560, amp: 90, freq: 190, color: '#8a6aa3', depth: 96 },
    { base: 690, amp: 110, freq: 150, color: '#4c3c78', depth: 150 },
    { base: 830, amp: 70, freq: 210, color: '#1d1a3a', depth: 214 },
  ];
  if (depthOnly) fillGray(30);
  else {
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ffd9a8');
    sky.addColorStop(0.55, '#ff9a76');
    sky.addColorStop(1, '#5b3f86');
    x.fillStyle = sky;
    x.fillRect(0, 0, W, H);
  }
  const sun = (cx, cy, radius) => {
    if (depthOnly) {
      x.fillStyle = 'rgb(38,38,38)';
    } else {
      const glow = x.createRadialGradient(cx, cy, 0, cx, cy, radius * 3.2);
      glow.addColorStop(0, 'rgba(255,244,214,1)');
      glow.addColorStop(0.2, 'rgba(255,214,150,0.75)');
      glow.addColorStop(1, 'rgba(255,170,120,0)');
      x.fillStyle = glow;
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff6dc';
    }
    x.beginPath();
    x.arc(cx, cy, radius, 0, Math.PI * 2);
    x.fill();
  };
  function fillGray(value) {
    x.fillStyle = `rgb(${value},${value},${value})`;
    x.fillRect(0, 0, W, H);
  }
  sun(W * 0.64, 330, 92);
  layers.forEach((layer, i) => {
    x.fillStyle = depthOnly ? `rgb(${layer.depth},${layer.depth},${layer.depth})` : layer.color;
    x.beginPath();
    x.moveTo(0, H);
    for (let px = 0; px <= W; px += 12) {
      const y = layer.base + Math.sin(px / layer.freq + i * 2.1) * layer.amp + Math.sin(px / (layer.freq / 4.2) + i) * layer.amp * 0.28;
      x.lineTo(px, y);
    }
    x.lineTo(W, H);
    x.fill();
  });
  return canvas.toDataURL('image/jpeg', 0.86);
};

// --- Smooth noise texture ----------------------------------------------------------------------
const noise = () => {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const x = canvas.getContext('2d');
  const image = x.createImageData(size, size);
  const lattice = (cells, gx, gy) => {
    const grid = [];
    let state = cells * 7919 + 13;
    for (let i = 0; i < cells * cells; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      grid.push(state / 4294967296);
    }
    const at = (ix, iy) => grid[((iy + cells) % cells) * cells + ((ix + cells) % cells)];
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(Math.floor(gx), Math.floor(gy));
    const b = at(Math.floor(gx) + 1, Math.floor(gy));
    const c = at(Math.floor(gx), Math.floor(gy) + 1);
    const d = at(Math.floor(gx) + 1, Math.floor(gy) + 1);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const v = py / size;
      let value = 0;
      let amplitude = 0.5;
      let frequency = 4;
      for (let octave = 0; octave < 5; octave++) {
        value += lattice(frequency, u * frequency, v * frequency) * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
      }
      const i = (py * size + px) * 4;
      image.data[i] = value * 255;
      image.data[i + 1] = value * 255;
      image.data[i + 2] = value * 255;
      image.data[i + 3] = 255;
    }
  }
  x.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
};

// --- Frame sequence: a chrome form turning on a studio backdrop --------------------------------
const SEQUENCE_FRAMES = 48;
const renderSequence = async ({ from, to, total }) => {
  const THREE = await import('three');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const width = 1200;
  const height = 750;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.45, 0.46, 320, 56, 2, 3),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08 }),
  );
  scene.add(knot);
  scene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateX(4).translateY(6).translateZ(5));
  const plate = document.createElement('canvas');
  plate.width = width;
  plate.height = height;
  const x = plate.getContext('2d');
  const frames = [];
  for (let index = from; index < to; index++) {
    const t = index / total;
    const glow = x.createRadialGradient(width * 0.5, height * 0.46, 40, width * 0.5, height * 0.46, width * 0.62);
    glow.addColorStop(0, '#3b3f4a');
    glow.addColorStop(1, '#0a0a0c');
    x.fillStyle = glow;
    x.fillRect(0, 0, width, height);
    knot.rotation.set(-0.42 + Math.sin(t * Math.PI * 2) * 0.22, t * Math.PI * 2, 0.12);
    camera.position.set(0, 0.25 + Math.sin(t * Math.PI * 2) * 0.35, 10.6 - Math.sin(t * Math.PI) * 1.7);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    x.drawImage(renderer.domElement, 0, 0);
    frames.push(plate.toDataURL('image/jpeg', 0.84));
  }
  knot.geometry.dispose();
  knot.material.dispose();
  pmrem.dispose();
  renderer.dispose();
  return frames;
};

const server = await startServer();
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${server.origin}/tools/workspace.html`, { waitUntil: 'load' });
  for (let index = 0; index < PALETTES.length; index++) {
    save(`abstract-0${index + 1}.jpg`, await page.evaluate(artwork, { index, seed: 11 + index * 97, palettes: PALETTES }));
  }
  save('depth-color.jpg', await page.evaluate(landscape, { depthOnly: false }));
  save('depth-map.jpg', await page.evaluate(landscape, { depthOnly: true }));
  save('noise.png', await page.evaluate(noise));
  for (let from = 0; from < SEQUENCE_FRAMES; from += 8) {
    const frames = await page.evaluate(renderSequence, { from, to: Math.min(SEQUENCE_FRAMES, from + 8), total: SEQUENCE_FRAMES });
    frames.forEach((frame, offset) => save(`sequence/frame-${String(from + offset).padStart(3, '0')}.jpg`, frame));
    console.log(`sequence ${Math.min(SEQUENCE_FRAMES, from + 8)}/${SEQUENCE_FRAMES}`);
  }
} finally {
  await browser.close();
  await server.close();
}

try {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(out, 'sequence', 'frame-%03d.jpg'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', path.join(out, 'sequence.mp4')]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(out, 'sequence', 'frame-%03d.jpg'),
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-b:v', '0', '-crf', '34', '-deadline', 'good', '-cpu-used', '5', path.join(out, 'sequence.webm')]);
  console.log('videos: sequence.mp4, sequence.webm');
} catch (error) {
  console.warn(`ffmpeg unavailable or failed (${error.message.split('\n')[0]}); skipping videos.`);
}
console.log(`assets written to ${out}`);
