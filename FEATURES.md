# AAA feature checklist

Triage of the list from [r/aigamedev](https://www.reddit.com/r/aigamedev/comments/1ym641u/ask_ai_to_consider_all_these_features_to_make/). An item counts as done only when it is visible or measurable in the running game. Where the list names several techniques for one job, one is chosen.

Status: `[x]` done and seen or measured in the running game, `[~]` partly done, `[ ]` not done, `[-]` dropped with a reason. Checked against the code on 27 December 2026.

## Core, on all or most presets

**Light and shadow**

- [x] Sun and sky in one exposure, colour temperature by time of day, sky light and IBL from the generated sky
- [ ] Baked irradiance probes with spherical harmonics. The light from below is one colour for the whole city, so walls don't tint each other.
- [~] Local lights: all street lamps, garlands and lit windows are baked into one light map of the ground. They don't cast shadows.
- [x] Two shadow cascades with soft filtering, and one map for the long shadows of the skyline
- [~] GTAO and cloud shadows. No contact shadows, no specular occlusion.

**Materials**

- [x] GGX metallic/roughness PBR, 33 generated surfaces with mipmaps
- [x] Anti-tiling, height-based blending, side projection for rock on slopes (not full triplanar mapping)
- [~] Edge wear, dirt, moss and wet banks. No decals.
- [~] Light shines through leaves, petals and cloth. No clear coat, no sheen.
- [x] Roughness is filtered with distance against sparkling edges

**Geometry and world**

- [x] Chunk streaming in workers, four levels of detail, instancing, GPU culling with indirect draws for plants and grass, frustum and distance culling
- [x] Bevels, modular kits, furniture and garlands, landmark, skyline, space elevator
- [x] Rule-based scattering for plants, furniture, residents and collectable drops
- [x] Road generation from splines and a direction field

**Vegetation and water**

- [x] Layered wind, instanced grass that reacts to the player, tree impostors, dithered transitions, rules per biome. No single rocks.
- [~] Water with depth colour, waves, wakes behind boats, reflections of the screen, and light nets on walls and canal beds. No refraction, foam only behind boats.

**Atmosphere**

- [x] Rayleigh and Mie scattering, aerial perspective, height fog, light shafts, generated clouds. No stars.
- [x] One wind for plants, cloth, particles and water

**Image**

- [x] HDR, AgX, grading in the shader, bloom. No eye adaptation.
- [x] Temporal antialiasing with motion vectors, light sharpening, dynamic resolution that reacts to late frames

**Characters**

- [x] Skeletal animation on the GPU with blended clips and gestures
- [x] Heads that follow the player
- [ ] Foot placement on uneven ground, cloth simulation
- [~] Different sizes, clothes, hair and skin colours. No morph targets.

**Feel**

- [x] Camera smoothing, coyote time, jump buffer, eased interactions
- [~] Gamepad input exists but nobody has tested it. No rumble.

**Audio**

- [x] HRTF, reverb with generated impulse responses, Doppler for trams
- [ ] Sound occluded by buildings
- [x] Footsteps by surface, ambience per district, adaptive music, dynamic mixing. Nobody has listened to it yet.

**Performance**

- [x] Frame budget, GPU timing, shader compilation behind the loading screen, bounded memory

## High preset only

- [x] Reflections in screen space for water
- [ ] SSGI, planar reflections
- [x] Light shafts marched through the shadow maps
- [ ] Parallax occlusion on cobbles. Rooms behind windows have real parallax.
- [~] Vignette and grain. No depth of field, no motion blur.

## Dropped

- [-] Hardware ray tracing, ray queries, RT reflections, shadows and GI, DLSS, XeSS, frame generation, variable rate shading, bindless, async compute: WebGPU doesn't offer them
- [-] ReSTIR, path tracing, surfel GI, virtual shadow maps, virtual texturing: too expensive or too large a project for this budget
- [-] FFT ocean: there is only a river, canals and a calm lake
- [-] Ragdoll, destruction, fracture, impact effects, smoke and fire simulation, hit stop, screen shake: the game is calm and has no combat
- [-] Rain, snow, night with moonlight: the game plays from golden hour to dusk
- [-] Strand hair, motion matching, facial capture: hats, short hair shapes and procedural animation fit generated residents better
- [-] Chromatic aberration, lens distortion, anamorphic flares: they look like filters and hide detail
