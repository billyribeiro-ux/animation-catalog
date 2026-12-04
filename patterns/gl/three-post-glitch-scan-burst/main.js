/**
 * A glyph-etched monolith subject to periodic digital glitch bursts.
 *
 * The composer renders the scene, then a GlitchPass corrupts the image with scanline tears,
 * RGB channel shift, block displacement and noise. The pass's random trigger is bypassed:
 * the loop writes its uniforms directly on a fixed clock, so the corruption arrives as a
 * readable burst every CYCLE seconds and the frame knits back together between bursts. A
 * thin scan plane sweeps the monolith face so the subject keeps moving when the frame is
 * clean.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GlitchPass } from 'three/addons/postprocessing/GlitchPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const BURST_LEN = 0.8; // seconds the corruption holds each burst
const CYCLE = 2.6; // seconds between burst starts
const BURST_AMOUNT = 0.01; // RGB channel shift of a burst; the noise snow scales with it
const SCAN_SPEED = 1.1; // sweeps per second of the scan plane, radians per second
const SPIN = 0.16; // monolith spin speed, radians per second
const CAMERA_DRIFT = 0.06; // camera orbit speed, radians per second
const PIXEL_RATIO = 1.25; // the glitch pass is cheap; a little extra sharpness is affordable
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

// Draw the glyph etching to a canvas and use it as the monolith's emissive map.
function glyphTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b0e13';
  ctx.fillRect(0, 0, 256, 1024);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < 1024; y += 8) ctx.fillRect(0, y, 256, 1);
  const hues = ['#59f2d6', '#ffd166', '#4fc3ff'];
  for (let col = 0; col < 7; col++) {
    const x = 24 + col * 32;
    ctx.fillStyle = hues[col % hues.length];
    let y = 24;
    while (y < 980) {
      if (Math.random() < 0.62) {
        const mark = 6 + Math.random() * 22;
        ctx.globalAlpha = 0.35 + Math.random() * 0.65;
        ctx.fillRect(x, y, 16 - Math.random() * 8, mark);
        y += mark + 6;
      } else {
        y += 10;
      }
    }
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setSize(width(), height());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0c10');
scene.fog = new THREE.Fog('#0a0c10', 12, 34);

const camera = new THREE.PerspectiveCamera(44, width() / height(), 0.1, 80);

// The monolith and its sweeping scan planes.
const monolith = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 7, 1.4),
  new THREE.MeshStandardMaterial({
    color: '#141920',
    emissive: '#ffffff',
    emissiveMap: glyphTexture(),
    emissiveIntensity: 1.1,
    roughness: 0.55,
    metalness: 0.2,
  })
);
monolith.position.y = 3.5;
scene.add(monolith);

const scanMaterial = new THREE.MeshBasicMaterial({
  color: '#7dfce4',
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const scans = [0.72, -0.72].map((z) => {
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.07), scanMaterial);
  scan.position.z = z;
  monolith.add(scan);
  return scan;
});

// A dark plinth and floor keep the subject grounded.
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.5, 2.6),
  new THREE.MeshStandardMaterial({ color: '#12151b', roughness: 0.85 })
);
plinth.position.y = 0.25;
scene.add(plinth);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: '#0c0f13', roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.HemisphereLight(0x8fa3b8, 0x0a0c10, 0.55));
const key = new THREE.DirectionalLight(0xd7e6f2, 1.1);
key.position.set(6, 9, 7);
scene.add(key);
const rim = new THREE.PointLight(0x59f2d6, 24, 26, 2);
rim.position.set(-5, 4, -4);
scene.add(rim);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const glitchPass = new GlitchPass();
composer.addPass(glitchPass);
composer.addPass(new OutputPass());

function update(t) {
  monolith.rotation.y = t * SPIN;
  const sweep = (Math.sin(t * SCAN_SPEED) * 0.5 + 0.5) * 6.2 - 3.1;
  scans.forEach((scan) => {
    scan.position.y = sweep;
  });
  camera.position.set(Math.sin(t * CAMERA_DRIFT) * 1.4, 4.6 + Math.sin(t * 0.09) * 0.4, 11.5);
  camera.lookAt(0, 3.4, 0);
  // Drive the glitch uniforms directly on a fixed clock. `byp` 1 bypasses the effect, so
  // the frame is clean between bursts; during a burst the scanline tears, channel shift,
  // block displacement and noise stay moderate enough for the monolith to read through.
  if (t % CYCLE < BURST_LEN) {
    glitchPass.uniforms['byp'].value = 0;
    glitchPass.uniforms['amount'].value = BURST_AMOUNT * (0.75 + Math.random() * 0.5);
    glitchPass.uniforms['angle'].value = Math.random() * Math.PI * 2;
    glitchPass.uniforms['seed'].value = 0.35 + Math.random() * 0.45;
    glitchPass.uniforms['seed_x'].value = Math.random() * 1.6 - 0.8;
    glitchPass.uniforms['seed_y'].value = Math.random() * 1.6 - 0.8;
    glitchPass.uniforms['distortion_x'].value = Math.random();
    glitchPass.uniforms['distortion_y'].value = Math.random();
  } else {
    glitchPass.uniforms['byp'].value = 1;
  }
}

// Render one frame synchronously so the first capture never lands on a blank compile.
update(0);
composer.render();

renderer.setAnimationLoop((ms) => {
  update(ms / 1000);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = width() / height();
  camera.updateProjectionMatrix();
  renderer.setSize(width(), height());
  composer.setSize(width(), height());
});
