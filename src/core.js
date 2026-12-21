// ===== core.js — coordinator: renderer, road, module assembly, animation, camera, loop =====
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.2, 1800);
window.addEventListener('resize', () => { camera.aspect = window.innerWidth/window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
const P = { ivory:0xFFF1D6, lav:0xB7BDD3, saffron:0xFFB342, persimmon:0xE86B42, petrol:0x117B80, coral:0xD95B45, road:0x414859, butter:0xFFE3A0, sage:0x91AE62, pine:0x306451, seaShallow:0x238E99, seaDeep:0x173E60, peach:0xFFB783, sand:0xE8C98A, dirt:0x7A5A3A, cream:0xF2E3C2, ochre:0xD9A55B, roof:0xC85A3C, roof2:0xB34A3A, dark:0x2E3440, stone:0x8A8F98, gold:0xE8B84A, white:0xFFFFFF, leaf1:0x5C8F4A, leaf2:0x3E7A52, leaf3:0x7FA855, bark:0x6B4A32 };
const boxGeo = new THREE.BoxGeometry(1,1,1);
const matCache = new Map();
function mat(color, o){ o = o||{}; const key = color+'|'+(o.r??0.82)+'|'+(o.m??0.02)+'|'+(o.e??0)+'|'+(o.ei??0)+'|'+(o.tr??0)+'|'+(o.op??1)+'|'+(o.side??0);
  let m = matCache.get(key); if(m) return m;
  m = new THREE.MeshStandardMaterial({color:color, roughness:o.r??0.82, metalness:o.m??0.02, emissive:o.e??0x000000, emissiveIntensity:o.ei??0, transparent:(o.op??1)<1, opacity:o.op??1, side:o.side??THREE.FrontSide});
  matCache.set(key,m); return m; }
function mk(w,h,d,color,o){ o=o||{}; const m = new THREE.Mesh(boxGeo, mat(color,o)); m.scale.set(w,h,d); m.castShadow=o.cs!==false; m.receiveShadow=o.rs!==false; return m; }
function add(parent, w,h,d,color,x,y,z,o){ const m = mk(w,h,d,color,o); m.position.set(x||0,y||0,z||0); parent.add(m); return m; }
const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 64;
{ const g = glowCanvas.getContext('2d'); const gr = g.createRadialGradient(32,32,2,32,32,32); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.35,'rgba(255,220,160,.65)'); gr.addColorStop(1,'rgba(255,180,90,0)'); g.fillStyle = gr; g.fillRect(0,0,64,64); }
const glowTex = new THREE.CanvasTexture(glowCanvas);
function glow(parent, x,y,z, size, color, opacity){ const m = new THREE.SpriteMaterial({map:glowTex, color:color||0xffc46b, transparent:true, opacity:opacity??0.85, blending:THREE.AdditiveBlending, depthWrite:false}); const s = new THREE.Sprite(m); s.position.set(x,y,z); s.scale.setScalar(size); parent.add(s); return s; }
const ss = (a,b,x)=>{ const k=Math.min(1,Math.max(0,(x-a)/(b-a))); return k*k*(3-2*k); };
const lerp = (a,b,k)=>a+(b-a)*k;
function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const rnd = mulberry32(20261221);
// ---------- road curve & ground sampler ----------
const ROAD = { y: 2.38, halfW: 2.35 };
function roadR(th){ return 27 + 2.2*Math.sin(3*th) + 1.2*Math.cos(2*th); }
function roadPoint(th){ const r=roadR(th); return new THREE.Vector3(Math.cos(th)*r, ROAD.y, Math.sin(th)*r); }
function roadDist(x,z){ let best=1e9; const th0=Math.atan2(z,x); for(let k=-7;k<=7;k++){ const th=th0+k*0.03; const r=roadR(th); const dx=Math.cos(th)*r-x, dz=Math.sin(th)*r-z; const d=dx*dx+dz*dz; if(d<best) best=d; } return Math.sqrt(best); }
function rawHeight(x,z){ const r=Math.hypot(x,z); let h = 1.4 + 4.2*Math.max(0, 1-Math.pow(r/42,1.5)); h += 6.2*Math.exp(-(r*r)/(2*13*13)); h += 0.9*Math.sin(5*Math.atan2(z,x)+1.3)*Math.max(0,1-r/44)*ss(2,9,r);
  const coast=1.4+Math.max(0,44-r)*0.15, kc=ss(38.0,43.2,r); h = h*(1-kc)+Math.min(h,coast)*kc; return Math.max(1.2, h); }
function heightAt(x,z){ const r=Math.hypot(x,z); if(r>44.2) return null; if(roadDist(x,z)<4.4) return 2.15; return rawHeight(x,z); }
// Round 2: continuous smooth terrain with a soft embankment blend up from the road shoulder (no 1.2 m slabs)
function baseGround(x,z){ const r=Math.hypot(x,z); if(r>44.4) return null; const rd=roadDist(x,z); const raw=Math.max(1.2, rawHeight(x,z)); if(rd<4.3) return 2.15; const k=ss(4.3, 10.3, rd); return 2.15+(raw-2.15)*k; }
// Flat building pads (terraces) under each cottage and the windmill so structures sit flush on the hillside
const HPADS = HOUSE_SPEC.map(h=>{ const x=Math.cos(h[0])*h[1], z=Math.sin(h[0])*h[1]; return {x:x, z:z, r:4.0*h[2], r2:6.8*h[2]}; });
HPADS.push({x:0, z:0, r:5.0, r2:8.6});
HPADS.forEach(p=>{ p.y = baseGround(p.x,p.z); });
function groundY(x,z){ const b=baseGround(x,z); if(b==null) return null; const rdk=ss(3.25, 4.60, roadDist(x,z)); if(rdk<=0) return b; let num=0, den=0; for(let i=0;i<HPADS.length;i++){ const p=HPADS[i]; const d=Math.hypot(x-p.x, z-p.z); if(d<p.r2){ const k=(1-ss(p.r, p.r2, d))*rdk; num+=k*p.y; den+=k; } } if(den<=0) return b; const kk=Math.min(1,den); return b*(1-kk)+(num/den)*kk; }
function tangentAt(th){ const p1=roadPoint(th), p2=roadPoint(th+0.002); const t=p2.sub(p1); t.y=0; return t.normalize(); }
function ribbon(offA, offB, y, color, rough){ const N=320, pos=[], idx=[]; const pts=[];
  for(let i=0;i<=N;i++){ const th=i/N*Math.PI*2, r=roadR(th); const px=Math.cos(th)*r, pz=Math.sin(th)*r; const th2=th+0.001, r2=roadR(th2); let tx=Math.cos(th2)*r2-px, tz=Math.sin(th2)*r2-pz; const l=Math.hypot(tx,tz)||1; tx/=l; tz/=l; const nx=-tz, nz=tx;
    pts.push([px+nx*offA, pz+nz*offA, px+nx*offB, pz+nz*offB]); }
  for(let i=0;i<=N;i++){ pos.push(pts[i][0],y,pts[i][1], pts[i][2],y,pts[i][3]); if(i<N){ const k=i*2; idx.push(k,k+1,k+2,k+1,k+3,k+2); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g, new THREE.MeshStandardMaterial({color:color, roughness:rough??0.9, metalness:0.02, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2})); m.receiveShadow=true; scene.add(m); return m; }
ribbon(-3.05, 3.05, 2.28, 0xCDB88C, 0.95);
ribbon(-ROAD.halfW, ROAD.halfW, ROAD.y, P.road, 0.92);
{ const dashGeo = boxGeo, dashMat = mat(P.butter,{r:0.8}); const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 60); const dm = new THREE.Object3D(); let di=0;
  for(let i=0;i<120;i+=2){ const th=i/120*Math.PI*2, th2=th+0.001, r=roadR(th), r2=roadR(th2); const px=Math.cos(th)*r, pz=Math.sin(th)*r; let tx=Math.cos(th2)*r2-px, tz=Math.sin(th2)*r2-pz; const l=Math.hypot(tx,tz)||1; tx/=l; tz/=l;
    dm.position.set(px, ROAD.y+0.035, pz); dm.rotation.set(0, Math.atan2(tx,tz), 0); dm.scale.set(0.24,0.06,1.25); dm.updateMatrix(); dashes.setMatrixAt(di++, dm.matrix); }
  dashes.instanceMatrix.needsUpdate = true; dashes.receiveShadow = true; dashes.frustumCulled = false; scene.add(dashes); }
// ---------- modules ----------
const sunDirBase = V(-0.55, 0, -0.83).normalize();
const sunDir = new THREE.Vector3();
const stageMod = PV.stage.build({scene:scene, renderer:renderer, camera:camera});
const islandMod = PV.island.build({scene:scene});
const villageMod = PV.village.build({scene:scene});
const rider = new THREE.Group(); scene.add(rider);
const bike = new THREE.Group(); rider.add(bike);
const bikeMod = PV.bike.build({bike:bike});
const driveMod = PV.drive.build({bike:bike, crank:bikeMod.crank});
const headlamp = new THREE.PointLight(0xffc070, 0, 15); headlamp.position.set(0, 3.55, 2.7); bike.add(headlamp);
const pel = new THREE.Group(); pel.position.copy(RIG.PEL); bike.add(pel);
const bodyMod = PV.body.build({pel:pel});
const headMod = PV.head.build({pel:pel});
// ---------- clock, world & rider animation ----------
const clockEl = document.getElementById('clock'), phaseEl = document.getElementById('phase');
const F = { t:0, hours:9, sunH:0, dayF:1, goldenF:0, nightF:0, dawnF:0, lampF:0, elev:0, sunVis:1, sunDir:sunDir, sunDirBase:sunDirBase, camera:camera, cameraDir:null };
function updateWorld(t){
  const hours = (9 + t/2) % 24;
  const sunH = Math.sin(((hours-6)/24)*Math.PI*2);
  const dayF = ss(-0.12, 0.22, sunH);
  const goldenF = Math.exp(-Math.pow((sunH-0.08)/0.18, 2));
  const nightF = 1 - ss(-0.08, 0.15, sunH);
  const dawnF = Math.exp(-Math.pow((sunH-0.02)/0.12, 2)) * ((hours>=4&&hours<=8)?1:0);
  const lampF = 1 - ss(-0.04, 0.16, sunH);
  const elev = Math.max(sunH, -0.25);
  sunDir.set(sunDirBase.x*Math.cos(elev*1.4), Math.sin(elev*1.4), sunDirBase.z*Math.cos(elev*1.4)).normalize();
  const sunVis = ss(-0.18, 0.03, sunH);
  F.t=t; F.hours=hours; F.sunH=sunH; F.dayF=dayF; F.goldenF=goldenF; F.nightF=nightF; F.dawnF=dawnF; F.lampF=lampF; F.elev=elev; F.sunVis=sunVis;
  stageMod.update(t, F); islandMod.update(t, F); villageMod.update(t, F);
  headlamp.intensity = 26 * lampF;
  const hh=Math.floor(hours+1e-6), mm=Math.floor((hours-hh)*60+1e-6);
  clockEl.textContent = String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
  phaseEl.textContent = (hours>=5&&hours<7)?'DAWN':(hours>=7&&hours<12)?'MORNING':(hours>=12&&hours<17)?'AFTERNOON':(hours>=17&&hours<20)?'GOLDEN HOUR':'NIGHT';
}
function updateRider(t){
  const u=((t/48)%1+1)%1, th=u*Math.PI*2, p=roadPoint(th), tan=tangentAt(th), yaw=Math.atan2(tan.x,tan.z), right=V(tan.z,0,-tan.x);
  const tA=tangentAt(th-0.06), tB=tangentAt(th+0.06); let dY=Math.atan2(tB.x,tB.z)-Math.atan2(tA.x,tA.z); while(dY>Math.PI)dY-=2*Math.PI; while(dY<-Math.PI)dY+=2*Math.PI;
  const lean=Math.max(-0.2,Math.min(0.2,-dY*2.0));
  rider.position.set(p.x, ROAD.y, p.z); rider.rotation.y=yaw;
  bike.rotation.z=lean; bike.position.y=0; // tyres stay on the road (no whole-bike hop); bird bobs instead
  pel.position.y=RIG.PEL.y+0.012*Math.sin(55*W0*t); pel.rotation.x=0.006*Math.sin(47*W0*t+0.5);
  const wheelA=u*Math.PI*2*36, crankA=u*Math.PI*2*24;
  bikeMod.pose(t, wheelA, crankA); driveMod.pose(t, crankA); bodyMod.pose(t); headMod.pose(t);
  islandMod.pose(t); villageMod.pose(t, u);
  return {p:p, tan:tan, right:right, yaw:yaw};
}
function relCam(st, f, s, h, ly, la, fov){ const pos=V(st.p.x+st.tan.x*f+st.right.x*s, st.p.y+h, st.p.z+st.tan.z*f+st.right.z*s); const look=V(st.p.x+st.tan.x*(la||0), st.p.y+ly, st.p.z+st.tan.z*(la||0)); return {pos:pos, look:look, fov:fov||46}; }
function cameraAt(t, st){
  if(t<5.2) return relCam(st, 11.2, 3.6, 4.7, 3.1, 0, 47);
  if(t<11.2){ const a = t<6.5 ? ss(5.2,6.5,t) : 1; return relCam(st, lerp(6.0,0.4,a), lerp(7.2,12.8,a), lerp(4.6,3.8,a), lerp(3.2,2.6,a), 0, 44); }
  if(t<16.2){ const k=ss(11.2,16.2,t); return {pos:V(lerp(0,6,k), lerp(106,100,k), lerp(86,80,k)), look:V(0,2.5,0), fov:42}; }
  if(t<25.0){ const k=ss(16.2,18.0,t); return relCam(st, lerp(-10.2,-10.6,k), lerp(-1.9,-2.9,k), lerp(4.7,4.5,k), lerp(2.85,2.6,k), lerp(2.0,3.2,k), 46); }
  if(t<39.0){
    if(t<33.0){ const k=ss(25.0,27.0,t); return {pos:V(lerp(-4,2,k), lerp(46,52,k), lerp(58,64,k)), look:V(6,4,8), fov:48}; }
    const k=ss(33.0,36.5,t); return {pos:V(lerp(2,20,k), lerp(52,30,k), lerp(64,50,k)), look:V(lerp(6,28,k), lerp(4,12,k), lerp(8,24,k)), fov:48};
  }
  const k=ss(39.0,46.0,t); return relCam(st, lerp(11.6,11.2,k), lerp(-2.8,3.6,k), lerp(4.8,4.7,k), 3.1, 0, 47);
}
const clock = new THREE.Clock(); let elapsed = 0, manual = false, fpsEma = 60, lastMs = 16.7;
function update(t){ t=((t%48)+48)%48; const st=updateRider(t); updateWorld(t); const cam=cameraAt(t, st); camera.position.copy(cam.pos); camera.lookAt(cam.look); if(camera.fov!==cam.fov){ camera.fov=cam.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); }
function frame(){ requestAnimationFrame(frame); const dt=Math.min(clock.getDelta(), 0.1); lastMs = dt*1000; fpsEma = fpsEma*0.9 + (dt>0?1/dt:60)*0.1; window.__fps = Math.round(fpsEma*10)/10;
  if(!manual){ elapsed=(elapsed+dt)%48; update(elapsed); renderer.render(scene, camera); } }
update(0); renderer.render(scene, camera); frame();
window.__seek = (t)=>{ manual=true; elapsed=((t%48)+48)%48; update(elapsed); renderer.render(scene, camera); return elapsed; };
window.__resume = ()=>{ manual=false; clock.getDelta(); };
window.__stats = ()=>({calls:renderer.info.render.calls, tris:renderer.info.render.triangles, geos:renderer.info.memory.geometries, tex:renderer.info.memory.textures, fps:window.__fps||null});
window.__ready = true;
