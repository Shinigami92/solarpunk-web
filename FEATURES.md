# AAA feature checklist

Triage of the list from [r/aigamedev](https://www.reddit.com/r/aigamedev/comments/1ym641u/ask_ai_to_consider_all_these_features_to_make/). An item counts as done only when it is visible or measurable in the running game. Where the list names several techniques for one job, one is chosen.

Status: `[ ]` planned, `[x]` done and checked, `[-]` dropped with a reason.

## Core, on all or most presets

**Light and shadow** (step 4)

- [ ] Physical sun and sky in one exposure, colour temperature by time of day, sky light and IBL from the generated sky
- [ ] Baked irradiance probes with spherical harmonics, multi-bounce colour bleeding, no light leaks
- [ ] Clustered local lights: lamps, windows, stalls. Every light has a visible source.
- [ ] Cascaded shadow maps with blended cascades, soft filtering and tuned bias
- [ ] GTAO, contact shadows, specular occlusion, cloud shadows

**Materials** (step 4)

- [ ] GGX metallic/roughness PBR with energy compensation, procedural tileable sets, mipmaps
- [ ] Detail normals, triplanar mapping, anti-tiling, height-based blending
- [ ] Edge wear, dirt, moss and age layers, wet surfaces near water, decals
- [ ] Clear coat for solar glass, sheen for cloth, leaf translucency
- [ ] Specular antialiasing

**Geometry and world** (steps 2, 4, 5)

- [ ] Chunk streaming, LOD, HLOD, instancing, meshlets or indirect draws, frustum and distance culling
- [ ] Bevels with weighted normals, modular kits, trim elements, silhouette detail
- [ ] Rule-based scattering, clutter, set dressing, leading lines, scale references, readable landmarks
- [x] Road generation from splines and a direction field

**Vegetation and water** (step 6)

- [ ] Layered wind, instanced grass that reacts to the player, tree impostors, dithered LOD transitions, biome rules, rocks
- [ ] Water with refraction, depth colour, flow, waves, foam, ripples, caustics

**Atmosphere** (steps 4, 6)

- [ ] Rayleigh and Mie scattering, aerial perspective, height fog, light shafts, generated clouds, first stars at dusk
- [ ] One wind system that drives plants, cloth, particles, water and sound

**Image** (step 4)

- [ ] HDR, filmic tone mapping (AgX or ACES, compared side by side), LUT grading, slow eye adaptation, restrained bloom
- [ ] Temporal antialiasing or upscaling with jitter and motion vectors, light sharpening, dynamic resolution

**Characters** (step 7)

- [ ] Skeletal animation with state machine, blending, foot placement, look-at, secondary motion of clothes
- [ ] Skin and eye shading, shape variation through morph targets

**Feel** (steps 2, 3)

- [ ] Camera smoothing, coyote time, input buffering, easing, anticipation and follow-through on every interaction, gamepad rumble

**Audio** (step 7)

- [ ] Spatial HRTF sound, occlusion behind buildings, reverb zones with generated impulse responses, Doppler for tram and bicycle
- [ ] Footsteps by surface, ambience per district, adaptive music, dynamic mixing

**Performance** (all steps)

- [ ] Frame budget, GPU timing, shader precompilation behind the loading screen, overdraw control, bounded memory

## High preset only

- [ ] SSGI, screen-space reflections with denoising, planar reflection for calm water nearby
- [ ] Froxel or raymarched volumetric fog
- [ ] Parallax occlusion on cobbles and rough walls near the camera
- [ ] Depth of field on the start screen and in the finale, faint motion blur, vignette and grain

## Dropped

- [-] Hardware ray tracing, ray queries, RT reflections, shadows and GI, DLSS, XeSS, frame generation, variable rate shading, bindless, async compute: WebGPU doesn't offer them
- [-] ReSTIR, path tracing, surfel GI, virtual shadow maps, virtual texturing: too expensive or too large a project for this budget
- [-] FFT ocean: there is only a river, canals and a calm lake
- [-] Ragdoll, destruction, fracture, impact effects, smoke and fire simulation, hit stop, screen shake: the game is calm and has no combat
- [-] Rain, snow, night with moonlight: the game plays from golden hour to dusk
- [-] Strand hair, motion matching, facial capture: hats, short hair shapes and procedural animation fit generated residents better
- [-] Chromatic aberration, lens distortion, anamorphic flares: they look like filters and hide detail
