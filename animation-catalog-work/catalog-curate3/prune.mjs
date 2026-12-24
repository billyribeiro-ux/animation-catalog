// Reorders and prunes the naming files of the curation round after the cross-category check.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/prune.mjs            check only
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/prune.mjs --apply
// Each category keeps its accepted ideas in the given order; rejected ones leave the file and are
// listed with the reason in rejected-names.md, so no reserve pick can bring them back.
import fs from 'node:fs';

const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const apply = process.argv.includes('--apply');
// id: reason (rejected) | 0 (accepted, original order kept)
const PLAN = {
  transition: {
    'transition.tablecloth-yank-under-reveal': 'same idea as scroll.tablecloth-pull-trick',
    'transition.geneva-drive-index-swap': 'same idea as canvas.geneva-drive-index-dwell',
    'transition.condensation-hand-wipe': 'the catalog already has pointer.draw-foggy-window-wipe and scroll.squeegee-wipe-foam-reveal',
    'transition.wheatpaste-poster-smooth-on': 'same idea as text.pasteup-poster-smooth',
    'transition.wrinkle-iron-glide-smooth': 'cousin of the existing gl.gpgpu-heat-diffusion-iron',
    'transition.glassblow-gather-inflate': 'the catalog already has gl.molten-glass-blowing-expand',
    'transition.strandbeest-linkage-walk': 'same idea as scroll.strandbeest-linkage-stride',
    'transition.skywriting-smoke-headline': 'the catalog already has canvas.skywriter-plane-smoke-letters',
    'transition.marble-run-gate-drop': 'the catalog already has canvas.rube-goldberg-marble-run',
    'transition.foosball-rod-slide-kick': 'same idea as pointer.foosball-rod-row-block',
    'transition.letraset-burnish-transfer': 'a rub-where-the-tool-passes reveal; the catalog already has pointer.draw-scratch-card-reveal',
    'transition.dutch-angle-cant-slide': 'the same idea as transition.gravity-tilt-slide-off in this file',
    'transition.dovetail-joint-mesh-seam': 'cousin of canvas.joinery-timber-assembly-snap (canvas reserve); one joinery pattern',
  },
  image: {
    'image.kirigami-popup-scene-rise': 'same idea as transition.popup-book-vfold-scene (a paper scene rising on V-folds)',
    'image.dandy-roll-watermark-reveal': 'cousin of transition.papermaking-vat-couch-swap; one papermaking pattern',
  },
  image_old: {
    'image.camera-obscura-inversion': 'same idea as canvas.camera-obscura-inverted-room',
    'image.shadow-sculpture-lamp-projection': 'same idea as gl.shadow-art-magic-angle',
    'image.polarizer-ring-glare-rotate': 'cousin of pointer.polarizer-cross-extinction (one polarizer in the catalog)',
    'image.decal-transfer-rub-backing': 'a rub-where-the-pointer-passes reveal; the catalog already has pointer.draw-scratch-card-reveal',
    'image.impasto-knife-stroke-build': 'the catalog already has canvas.oil-paint-image and gl.shader-oil-paint',
    'image.star-trails-night-loop': 'same idea as gl.star-trails-polar-clock',
    'image.eink-capsule-refresh-flip': 'same idea as gl.eink-microcapsule-refresh (gl reserve)',
    'image.nipkow-disc-spiral-scan': 'another scanned-line picture; the category is thick in CRT and scanline patterns',
    'image.drawbridge-deck-lower-plate': 'a photograph rotating on a 3D hinge; the category is thick in 3D folds and flips',
    'image.crate-crowbar-straw-reveal': 'same idea as pointer.crate-pry-lid-nails',
    'image.wallpaper-smooth-bubble-drag': 'same mechanism as text.pasteup-poster-smooth (paste bubbles flattened)',
  },
  gl: {
    'gl.strandbeest-linkage-walk': 'same idea as scroll.strandbeest-linkage-stride',
    'gl.telescope-dome-night-reveal': 'same idea as canvas.observatory-dome-star-slew',
    'gl.pneumatic-tube-capsule-dispatch': 'same idea as canvas.pneumatic-tube-mail-network',
    'gl.superconductor-maglev-quantum-lock': 'cousin of canvas.maglev-track-levitation-gap (reserve); use at most one of the two',
  },
  text: {
    'text.skywriting-smoke-letters': 'the catalog already has canvas.skywriter-plane-smoke-letters',
    'text.fingerprint-ridge-whorl': 'same idea as ui.fingerprint-ridge-scan (ui may use it)',
  },
  scroll: {
    'scroll.foundry-pour-cooling-ingot': 'same idea as text.hot-metal-type-cast (molten pour, then cooling)',
    'scroll.cloud-chamber-particle-tracks': 'same idea as gl.bubble-chamber-magnetic-tracks',
    'scroll.calder-mobile-counterweights': 'the catalog already has pointer.physics-hanging-mobile-sway',
    'scroll.double-slit-fringe-build': 'the catalog already has canvas.wave-interference-two-slit and canvas.ripple-tank-slits',
    'scroll.canal-lock-gate-cycle': 'same idea as canvas.canal-lock-water-cycle',
    'scroll.vending-machine-coil-dispense': 'same mechanism as ui.gacha-capsule-twist-pop (knob, coil, prize drops)',
  },
  canvas: {
    'canvas.etch-a-sketch-shake': 'the catalog already has pointer.draw-etch-sketch-shake',
    'canvas.cloud-chamber-cosmic-tracks': 'same idea as gl.bubble-chamber-magnetic-tracks',
    'canvas.star-trails-polaris-timelapse': 'same idea as gl.star-trails-polar-clock',
    'canvas.hydraulic-press-crush-cycle': 'same idea as text.hydraulic-press-cycle',
    'canvas.guilloche-banknote-engine': 'same idea as text.banknote-guilloche-engraving',
    'canvas.strandbeest-linkage-shore-walk': 'same idea as scroll.strandbeest-linkage-stride',
  },
  pointer: {
    'pointer.magic-8ball-shake-triangle': 'same idea as ui.magic-eight-ball-answer',
    'pointer.gumball-machine-dispense': 'same mechanism as ui.gacha-capsule-twist-pop',
    'pointer.juggling-fountain-catch': 'the catalog already has canvas.juggling-clubs-cascade',
    'pointer.hydraulic-press-crush': 'same idea as text.hydraulic-press-cycle',
    'pointer.shredder-feed-strips': 'cousin of the existing transition.shredder-strip-fall-out',
    'pointer.lockpick-pin-tumbler-set': 'same idea as canvas.lockpick-pins-set-turn',
    'pointer.ouija-planchette-spell': 'same idea as ui.ouija-planchette-spell (neither is used)',
    'pointer.pneumatic-tube-capsule-send': 'same idea as canvas.pneumatic-tube-mail-network',
  },
  ui: {
    'ui.matryoshka-nesting-reveal': 'same idea as canvas.matryoshka-nesting-reveal',
    'ui.ouija-planchette-spell': 'same idea as pointer.ouija-planchette-spell (neither is used)',
    'ui.vending-coil-dispense': 'same mechanism as ui.gacha-capsule-twist-pop',
    'ui.jack-in-box-crank-pop': 'same idea as scroll.crank-toy-spring-pop',
    'ui.pneumatic-tube-capsule-send': 'same idea as canvas.pneumatic-tube-mail-network',
    'ui.contextual-action-bar': 'a routine selection toolbar, the kind the strength judge marks filler',
    'ui.transfer-list-arc-swap': 'a routine dual-column chooser, the kind the strength judge marks filler',
  },
};
const log = [];
const only = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
for (const [category, plan] of Object.entries(PLAN).filter(([category]) => !only.length || only.includes(category))) {
  const file = `${DIR}/names-${category}.json`;
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const backlog = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/backlog.json', 'utf8'));
  const inBacklog = new Set(Object.values(backlog).flat().map((row) => row.id));
  const known = new Set(rows.map((row) => row.id));
  for (const id of Object.keys(plan)) if (!known.has(id)) throw new Error(`${id} is not in ${file}`);
  const kept = [];
  const rejected = [];
  for (const row of rows) {
    if (plan[row.id]) {
      if (inBacklog.has(row.id)) throw new Error(`${row.id} is already in backlog.json and cannot be rejected here`);
      rejected.push(`- ${row.id}: ${plan[row.id]}`);
    } else kept.push(row);
  }
  log.push(`${category}: ${kept.length} kept, ${rejected.length} rejected`);
  if (apply) {
    fs.writeFileSync(file, JSON.stringify(kept, null, 2) + '\n');
    const out = `${DIR}/rejected-names.md`;
    let text = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '# Naming ideas rejected after the cross-category check (2026-12-05)\n\nOne idea, one slot. Do not bring these back as reserve picks.\n\n';
    text += `\n## ${category}\n${rejected.join('\n')}\n`;
    fs.writeFileSync(out, text);
  }
}
console.log(log.join('\n'));
if (!apply) console.log('(check only; pass --apply to rewrite the files and write rejected-names.md)');
