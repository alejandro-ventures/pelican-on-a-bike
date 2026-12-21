// ===== rig.js — shared rig constants, palette, module namespace (coordinator-owned) =====
const PV = {};
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const VP = {
  ivory:0xFFF1D6, ivoryHi:0xFFFAF0, ivorySh:0xE6D6BC, lav:0xB7BDD3, lav2:0x99A1BC, ink:0x20232C, ink2:0x2E3440,
  saffron:0xFFB342, saffron2:0xF2A030, saffronHi:0xFFC866, pouch:0xE86B42, pouch2:0xCC5230, pouchHi:0xF58A5C,
  scarf:0xD93D30, scarf2:0xB82F27, scarfHi:0xEE5646,
  petrol:0x117B80, petrol2:0x0B5C62, petrolHi:0x24989E,
  cream:0xF2E3C2, cream2:0xDCCBA8,
  wicker:0xA66832, wicker2:0x7C4A22, wickerHi:0xC98D50,
  gold:0xE8B84A, leather:0x6B3F22, leather2:0x8A5630, brass:0xD9A441, chrome:0xC9CED6, steel:0x8A8F98,
  tire:0x23262E, tread:0x2E323C, rubber:0x1B1E24,
  road:0x414859, butter:0xFFE3A0, sage:0x91AE62, pine:0x306451,
  leaf1:0x5C8F4A, leaf2:0x3E7A52, leaf3:0x7FA855, leaf4:0x6E9B54, leafDark:0x27523F, bark:0x6B4A32, bark2:0x4E3524,
  sand:0xE8C98A, sand2:0xD4B070, dirt:0x7A5A3A, dirt2:0x5E452C,
  stone:0x8A8F98, stone2:0x6F7680, stone3:0xA7A9A6, rock:0x7C7F86, rockDark:0x5A5E68,
  seaShallow:0x238E99, seaDeep:0x173E60, foam:0xF4FBF6, peach:0xFFB783, white:0xFFFFFF,
  window:0xFFE3A0, amber:0xFFB347, wall:0xF3E2C7, wall2:0xEAD1A8,
  roof:0xC85A3C, roof2:0xB34A3A, roof3:0xA94A3C, dark:0x2E3440,
  pink:0xE86B9A, yellow:0xFFD75E, purple:0xB79BE8,
  daisy:0xFFF6E0, daisySh:0xEADFC8, stem:0x4E8A4A
};
// Bike space: +Y up, +Z forward, X axle. Do not move these anchors.
const RIG = {
  A:V(0,1.55,-2.05), B:V(0,1.55,2.05), C:V(0,1.42,-0.25), S:V(0,3.42,-0.85), H:V(0,3.32,1.32), G:V(0,3.92,1.42),
  PEL:V(0,3.62,-0.55), HEAD:V(0,2.72,0.9),
  HIPS:[V(-0.36,3.28,-0.55), V(0.36,3.28,-0.55)],
  GRIPS:[V(-0.72,3.92,1.42), V(0.72,3.92,1.42)],
  wheelR:1.55, wheelZ:2.05, crankR:0.5, pedalX:0.46, LOOP:48
};
RIG.PEL_GRIPS = [RIG.GRIPS[0].clone().sub(RIG.PEL), RIG.GRIPS[1].clone().sub(RIG.PEL)];
RIG.PEL_HIPS = [RIG.HIPS[0].clone().sub(RIG.PEL), RIG.HIPS[1].clone().sub(RIG.PEL)];
const HOUSE_SPEC = [
  [0.72,17.6,1.02,VP.cream,VP.roof],[0.98,14.8,1.10,0xF0D9B5,VP.roof2],[1.24,16.3,0.95,0xEAD1A8,0xC96A4A],[1.50,14.6,1.08,VP.cream,0xA94A3C],
  [1.76,16.3,1.02,0xF3E2C7,VP.roof],[2.02,14.9,1.06,0xF0D9B5,VP.roof2],[2.28,17.4,0.96,VP.cream,0xC96A4A],[3.25,16.6,0.98,0xEAD1A8,VP.roof],
  [3.62,17.6,1.04,VP.cream,0xA94A3C],[4.05,15.8,0.96,0xF0D9B5,VP.roof2],[4.55,17.2,1.0,0xF3E2C7,VP.roof]
];
const LH_POS = { x:Math.cos(0.7)*40, z:Math.sin(0.7)*40 };
// Loop-locked base angular frequency: every idle oscillator must use an INTEGER multiple of W0 so t=48 == t=0 exactly
const W0 = Math.PI*2/48;
