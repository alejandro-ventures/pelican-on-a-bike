# Module contract — Pelican fine-voxel rebuild

Read `FINE-VOXEL-PLAN.md`, `ASTRA-GUIDANCE.md`, look at `poster.png` and `run4/t0.png,t8.png,t14.png,t30.png,t36.png`.

## Build model
- `src/rig.js` + `src/voxlib.js` load first; then all module files; then `src/core.js`; `build.py` concatenates them in fixed order inside ONE IIFE `<script>` of `pelican.html`. Never edit `pelican.html` or other owners' files.
- Your module file must contain ONLY function declarations and `PV.<name> = {...}` / `const` assignments with names prefixed by your module (e.g. `headX`). No top-level side effects, no DOM access, no network, no private clocks/RNG/global writes. Do not call `rnd()` at top level — only inside build functions (deterministic order).
- Available globals at call time: `THREE`, `scene`, `camera`, `renderer`, `P` (legacy palette), `VP` (fine palette), `RIG` (anchors), `V`, `PV`, `mat(color,o)`, `mk(w,h,d,color,o)`, `add(parent,w,h,d,color,x,y,z,o)`, `glow(parent,x,y,z,size,color,opacity)`, `glowTex`, `boxGeo`, `rnd` (seeded), `roadR(th)`, `roadPoint(th)`, `roadDist(x,z)`, `rawHeight(x,z)`, `heightAt(x,z)`, `groundY(x,z)`, `HOUSE_SPEC`, `LH_POS`, and voxlib: `Vox(cell)`, `voxMat(o)`, `voxAdd(parent,vox,x,y,z,o)`, `vhash3`.
- Builders run once at load; returned `pose/update` run every frame and must be pure functions of absolute time `t` (seconds, already wrapped 0..48) and factors `F`.

## Voxel API (use this for all fine grain)
- `const g = new Vox(cell)` — sparse grid in LOCAL units (same units as the parent group). Cell centers are at integer multiples of `cell`.
- `g.box(x0,x1,y0,y1,z0,z1,color,o)` — inclusive box in local units.
- `g.ell(cx,cy,cz,rx,ry,rz,color,o)` — ellipsoid.
- `g.cap(ax,ay,az,bx,by,bz,r0,r1,color,o)` — tapered capsule (tube, limb, finger).
- `g.beam(aVec,bVec,w,h,color,o)` — oriented rectangular beam.
- `o = {sym:true}` mirrors across X=0; `o.f=(x,y,z)=>bool` filters cells; `color` may be a function `(x,y,z)=>hex|null` for clustered stripes/shading.
- `g.recolor((x,y,z,old)=>newHex|null)`, `g.mirrorX()`, `g.count()`.
- `const mesh = g.mesh({r:roughness, m:metalness, e:emissiveHex, ei:intensity, cs:bool, rs:bool})` — face-culled, vertex-coloured, baked AO. Add it with `parent.add(mesh)`. Materials are cached; reuse `{r,m}` combos.
- Cell sizes: 1/32 (0.03125) for skull, bill, eyes, scarf folds, feather edges, feet, frame, wicker; 1/16 (0.0625) for torso/neck/wing cores; 1/64 (0.015625) for eye glints/metal accents; 0.125–0.1875 for clustered feather mark patches. Keep a rigid part on ONE grid/cell size so grain is stable in motion.
- Budget: each hero module ≤ ~25k voxels total, ≤ ~60k triangles. Profile by keeping grids tight (bounding boxes limited to the shape).

## Module exports (exact)
1. `PV.head.build(ctx)` ctx `{pel}` (pel group = pelican origin in bike space). Adds neck/head/bill/pouch/eyes/crest/scarf to `ctx.pel`. Returns `{head, pose(t)}`. `head` is a Group at `RIG.HEAD` (0,2.72,0.9) in pel space. `pose(t)` sets `head.rotation.x = 0.055*sin(6.1*t+1.1)`, `head.rotation.y = 0.03*sin(2.1*t)` and scarf flutter.
2. `PV.body.build(ctx)` ctx `{pel}`. Adds torso/feather rows/wings/tail to `ctx.pel`. Wing tips must end at `RIG.PEL_GRIPS` (pel-space grip points). Returns `{pose(t)}`.
3. `PV.bike.build(ctx)` ctx `{bike}`. Adds frame, saddle, bars, bell, basket+daisies, and wheel groups at `RIG.A`/`RIG.B` (`rearWheel`, `frontWheel`) plus a `crank` Group at `RIG.C`. Returns `{rearWheel, frontWheel, crank, pose(t, wheelA, crankA)}` where pose sets `rearWheel.rotation.x = wheelA; frontWheel.rotation.x = wheelA`.
4. `PV.drive.build(ctx)` ctx `{bike, crank}`. Adds chainring/chain (to `bike`), crank arms (to `crank`), pedals/legs/feet (to `bike`). Returns `{pose(t, crankA)}` that sets `crank.rotation.x = crankA` and places pedals/feet/legs for opposing contacts (same math as original `updateRider`).
5. `PV.island.build(ctx)` ctx `{scene}`. Adds terrain, ocean/foam/glint, boats, planting. Returns `{pose(t), update(t,F)}`. Terrain top surfaces MUST match `groundY(x,z)` heights (top face at that Y). `F = {dayF, goldenF, nightF, dawnF, lampF, sunH, sunVis, sunDirBase, sunDir}`.
6. `PV.village.build(ctx)` ctx `{scene}`. Adds cottages, mill+sails, lighthouse+gallery+lantern+beam, lantern posts, window/lamp materials and glow sprites. Returns `{pose(t,u), update(t,F)}`. Uses `groundY(x,z)` and `HOUSE_SPEC`, `LH_POS`.
7. `PV.stage.build(ctx)` ctx `{scene, renderer, camera}`. Adds sky dome, stars, clouds, sun/moon/hemi/ambient lights, sun sprite/disc, point lights. Returns `{update(t,F)}` (tone exposure, sky colors, light intensities/colors, clouds, sun disc). Framing/camera stays in core.

## Verification
- Syntax only: `node --check <file>` (globals unresolved is fine).
- Lead runs `python verify_improved.py runN` and reviews `runN/t*.png` + `runN/contact-sheet.png`.
- Return ≤6 lines: what you built, voxel/face counts, known risks.

## Round-2 addendum (poster-smooth micro-voxel upgrade, lead-owned tools)
- `Vox.mesh(o)` new options (old calls still work): `o.shade` (0..1 face-shade contrast, 1 = old 0.70..1.00; use 0.15-0.35 on hero/world), `o.ao` (0..1 AO strength; 0.25-0.5 on hero), `o.vary`/`o.varyAmt`/`o.varyCell` (cluster tone variation, e.g. `{vary:0.4, varyAmt:0.05, varyCell:2}`), `o.smooth:true` (averaged vertex normals across voxel corners = rounded bevel-like shading). Recommended hero micro-grain call: `g.mesh({r:0.62, m:0.02, shade:0.25, ao:0.35, smooth:true, vary:0.35, varyAmt:0.04, varyCell:2})`.
- Smooth hull helpers (bake geometry into PARENT-LOCAL coordinates, vertex-colour gradient via `colFn(x,y,z,nx,ny,nz)->hex`, smooth normals, shadows on by default):
  - `hullEll(parent, cx,cy,cz, rx,ry,rz, colFn, o)` - ellipsoid (o.ws/o.hs segments).
  - `hullCap(parent, ax,ay,az, bx,by,bz, r0,r1, colFn, o)` - tapered capsule between two points (limbs, tubes, bill, handlebars).
  - `hullLathe(parent, cx,cy,cz, [[r,y],...], colFn, o)` - lathe profile around Y at (cx,cy,cz); o.segs, o.rot:[rx,ry,rz], o.scale:[sx,sy,sz].
  - `hullTube(parent, pts[[x,y,z]...], rFn(t), colFn, o)` - variable-radius tube along a smooth curve (neck, scarf, cables, stems, tails).
  - `hullGeo(parent, geo, colFn, o{scale,rot,pos})` - any THREE geometry tinted.
  - Material options go directly in `o`: `{r, m, e, ei, op, side, cs, rs}`. `colFn` receives parent-local coords and normals: use it for smooth 2-3 colour gradients (top highlight -> mid -> under-shade), never flat single colour on big hulls.
- `groundY(x,z)` in core.js is now CONTINUOUS smooth terrain (no 1.2 m slabs) with a soft embankment blend from the road shoulder (rd 4.2 -> 7.4). Terrain meshes must sample `groundY(x,z)` exactly at every vertex; embed props/foundations 0.5-1.5 m below groundY.
- Budget guidance: hero modules each <= ~150k tris; whole scene <= 2.0M tris and <= 900 draw calls. Merge/instance repeated props (InstancedMesh or merged BufferGeometry), never thousands of separate meshes.
- Build model unchanged: file contains only function declarations and `PV.<mod> = {...}` / prefixed consts; no top-level side effects; no RNG at top level.
