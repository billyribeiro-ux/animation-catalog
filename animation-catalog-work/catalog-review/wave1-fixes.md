# Wave 1 fixer reports (canvas + gl)

## gl F (agent_8f3fb019): 5 fixed, all gate-pass, none left
- gl.shader-halftone-cmyk-screen: paper label panel behind .lede (index.html)
- gl.shader-heat-haze-mirage: HAZE_STRENGTH 0.022->0.05, RISE_SPEED 0.72->1.0, shimmer amplitude 0.28->0.45 (change 0.8%->2.0%)
- gl.shader-prismatic-caustic-prism: prism tilt on two incommensurate sines, dust 3x faster (the single sine round-tripped between stops)
- gl.three-points-audio-sphere: RADIUS 1.5->1.1, cloud parked at x=1.45 right of the copy
- gl.three-mesh-terrain-wireframe: left-column scrim added to the vignette layer (index.html)

## canvas F (agent_64e2c0ef): 4 fixed, all gate-pass, none left
- canvas.nature-starfield-warp-speed: warp ramp starts at phase 0.02 instead of 0.14
- canvas.nature-rain-puddle-ripples: crest alpha/width and stroke colour raised (0.5% -> 2.2% change)
- canvas.optical-prism-ray-refract: beam aim held inside the mid-face band so the fan never collapses; prism outline raised
- canvas.optical-metaball-lava-lamp: blob spawn band moved right of the copy; scrim strengthened to 0.88

## canvas E (agent_3913c8c7): 5 fixed, all gate-pass, none left
- canvas.generative-mondrian-subdivide: composition parked right of the copy column
- canvas.grid-kinetic-arrows-field: arrows skipped inside quiet zones measured from .copy and .readout
- canvas.generative-opart-vasarely: scrim strengthened and widened (index.html)
- canvas.generative-islamic-star-tile: text card raised to near-opaque navy (index.html)
- canvas.nature-cherry-blossom-drift: deeper petal tints, 110 -> 150 petals, larger

## gl G (agent_0833b383): 4 fixed, all gate-pass, none left
- gl.three-mesh-origami-tessellation: navy scrim pool behind .copy (index.html)
- gl.three-post-bloom-neon-rings: near-black scrim behind .headline, text shadows, lighter body copy (index.html)
- gl.three-post-afterimage-trails: bodies 1.6x larger, TRAIL_PERSIST 0.92 -> 0.96 (copy synced)
- gl.three-env-velvet-sheen-drape: pointer swing 2.4 rad, follow lerp 0.26, key light brightens on hover, tighter sheen lobe (4.2% change)

## gl A (agent_e0943550): 5 fixed, all gate-pass, none left (CSS only)
- gl.post-bloom: dark scrim extended over the chapter block; radial behind the meter; text shadows
- gl.scroll-fov-breath: parchment plaque behind the centre caption; parchment text halos
- gl.shatter: same-colour panels behind brand, phase captions, kicker and rail
- gl.hex-columns: feathered parchment panel behind .copy
- gl.raymarch-basic: parchment halo on .chapter em; pill chips behind the cue and dial

## gl C (agent_ce1083de): 5 fixed, all gate-pass, none left
- gl.material-water-pool: frosted pale-aqua panel behind the copy; pill behind the hint (index.html)
- gl.post-lens-dirt: lights, exposure, lamp pools, bloom threshold 0.5->0.22, strength 1.5->3.4, dirt alphas raised (3 rounds)
- gl.particles-image-sampler: ASSET SWAP abstract-01.jpg -> depth-color.jpg; plane 17 -> 11.5; rotation calmed; point scale up
- gl.raymarch-kaleidoscopic: camera orbit 2.35 -> 1.85, projection 1.05 -> 1.2, recentred
- gl.raymarch-stairs-repeat: frosted scrim behind the copy (index.html)

## canvas A (agent_2a9a3791): 5 fixed, all gate-pass, none left
- canvas.boids-flocking-swarm: filled-cloud launch, roost spring CENTER_PULL 0.55, larger boids, slower trail fade
- canvas.sand-dune-wind-ripples: DRIFT_SPEED 52->120, WIND_SPEED 360->420, streaks thicker/brighter
- canvas.sonic-boom-shockwave-cone: jet path raised to 0.2H; dusk-tinted scrim card behind the copy
- canvas.bouncing-dvd-polygon: RADIUS 74->112, speeds down, centred launch, longer trails
- canvas.elementary-ca-rule-30-110: ROWS_PER_SEC 24->10, WARMUP_ROWS 26->34 (reset no longer lands in the capture window)

## My own follow-ups after reading the fixed frames
- gl.scroll-fov-breath: parchment plaque on all three captions and pills behind both kicker spans (the mid-stop caption still crossed the pillars; the halos washed small text on light ground)
- gl.three-env-velvet-sheen-drape: dark scrim behind .lede and a lighter lede colour (the brighter hover light washed the paragraph)
- gl.three-portal-stencil-window: paragraph narrowed to 20rem (it ran under the portal ring)
- gl.shader-vertex-flag-wave: lede lighter with a dark text shadow (it sat light-on-light over the fog band)

## gl H (agent_3e87c248, 92 minutes): 4 fixed, all gate-pass, none left; three real bugs
- gl.three-light-disco-mirror-ball: real bug: facets.push(va.add(...).normalize()) pushed a reference to a reused scratch vector, so all 180 facet directions aliased one vector; now pushes a clone (0.9% -> 3.7%)
- gl.three-light-eclipse-corona: FLOW_SPEED was a dead knob (never used in the shader); wired as uFlow and raised 0.4 -> 1.2
- gl.three-portal-stencil-window: real bug: a Group's renderOrder sets the sort's groupOrder, ranking the other world ahead of the stencil punch; renderOrder now on each alt object; readout moved to bottom-centre (1.4% -> 5.3%)
- gl.three-mirror-planar-reflection: metalness 0.9 with no scene.environment rendered almost black (the trap the category notes warn about); RoomEnvironment PMREM added, Reflector tint 0x353535 -> 0x8c8c8c (0.8% -> 3.6%)

## Wave 1 total: 67 of 67 flagged patterns fixed; all 67 rows read by me; three follow-ups of mine.

## gl E (agent_3268039a): 5 fixed, all gate-pass; one noted as best-in-three-rounds
- gl.lightning-bolt-branch-3d: sky flash 0.7->0.38, light 90->55, bloom 0.9->0.55; left scrim behind the copy
- gl.sheen-anisotropic-satin-drape: real bug: Kajiya-Kay tangent fired uniformly (constant wash); lobe now on crest normals, SPEC_POW 160->36, FOLD_FREQ 1.9->2.5 (26.2% change)
- gl.sdf-gyroid-lattice-flythrough: camera was 0.2 units off one wall; walls thinned, lattice densified (LSCALE 1->2), scale 0.5->0.7, fog lightened (3 rounds); far field still soft by design
- gl.shader-navier-stokes-smoke-curl: scrim ellipse centred on the copy; text shadows (index.html)
- gl.shader-lenia-organic-glider: display samples the central 45% of the field (2.2x zoom), palette lifted, organisms re-seeded in view, left scrim

## gl B (agent_f5ab68c7): 5 fixed, all gate-pass, none left
- gl.ribbons: dark scrim behind the lede; Y_BIAS -1.35 -> -2.1 to thin the flock behind the copy
- gl.instanced-hundred-k: resting stubble height so the field is visible before the crest; text shadows
- gl.ambient-flicker-neon: sign moved right (SIGN.x 1.15 -> 1.8, scale 0.74 -> 0.6), camera reframed
- gl.scroll-weather-toggle: four lamps re-laid so no pole lands in a caption column
- gl.scroll-scene-dissolve: .caption.night gets the rail's panel treatment; paragraph brightened (index.html)

## canvas D (agent_70b1474d): 5 fixed, all gate-pass, none left
- canvas.attractor-henon-arcs: graphite scrim behind .copy; attractor nudged right and smaller
- canvas.attractor-ikeda-swirl: live plot rate 420->1300/s, fade, rotation 0.06->0.2 rad/s, reseed burst (0.05% -> 6.3% change)
- canvas.attractor-tinkerbell-ribbon: real bug: two of three orbits escaped the basin; all orbits seeded in the basin, fit to the true attractor, centred at 58% width
- canvas.math-voronoi-lloyd-relax: warm-cream card behind .copy (index.html)
- canvas.grid-wireworld-circuit: copper wire colour, glow, labels, clock 62->46 ms, board fitted to the circuit's bounding box

## canvas C (agent_09348a52): 5 fixed, all gate-pass, none left
- canvas.city-skyline-day-night-cycle: veil replaced by a diagonal lower-left wash plus a deeper bottom fade (index.html)
- canvas.cloth: feathered paper card behind .copy (index.html)
- canvas.balls-physics: difference blend kept on kicker and h1 only; lede is an opaque paper chip (a blended child's backdrop is cut off by its parent stacking context: no transform or z-index on .copy)
- canvas.petals: deeper tints, larger petals (14-26px), higher alpha floor (0.21% -> 2.7% change)
- canvas.attractor-dejong-silk: dot alpha 0.28, plot rate 2400/s, decay 0.16/s, morph cycle 20s (painted 12% -> 28%)

## canvas B (agent_8633d251): 5 fixed, all gate-pass, none left
- canvas.desert-mirage-heat-shimmer: vertical wobble per slice (the backdrop was horizontally uniform), amplitude 14->22, plumes visible
- canvas.bee-hive-waggle-dance: trail, dancer scale 1.5->2.1, followers enlarged and spread, dance-floor pool softened
- canvas.verlet-silk-drape: real bug: a variable-dt physics step zigzagged the edge columns; fixed 1/60 step on slow frames, bend constraints added, damping 0.986->0.978
- canvas.physics-magnetic-marbles: RADIUS 9->16; cycle clock starts mid-cohesion so stops land on the settled crystal
- canvas.whale-dive-tail-splash: left scrim on the vignette layer, lede lightened, whale silhouette darker

## gl D (agent_ed7bafad): 5 fixed, all gate-pass, none left
- gl.shader-twinkling-stars: deeper twinkle swing, size scintillation, larger sprites (0.09% -> 0.33%)
- gl.shader-vertex-flag-wave: HOIST moved to [2.7, 1.55, 0] so the flag clears the copy
- gl.maze-flythrough: flight stops one cell short of the exit (2.9% -> 15.7% change)
- gl.sdf-gear-mesh-rotors: DRIVE_RATE 0.55 -> 1.0 rad/s, brighter environment, camera-side softbox (0.17% -> 2.7%)
- gl.sand-ripple-heightfield-wind: CELERITY 2.6 -> 4.2, RIPPLE_AMP 2.0, lower sun; HUD text synced
