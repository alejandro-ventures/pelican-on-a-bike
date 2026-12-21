// ===== voxlib.js — fine voxel sculpt grid + face-culled mesher + smooth hull helpers (coordinator-owned) =====
function vhash3(x,y,z){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(z|0,1274126177))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
function Vox(cell){ this.cell=cell; this.m=new Map(); }
Vox.prototype.has=function(i,j,k){ return this.m.has(i+','+j+','+k); };
Vox.prototype.get=function(i,j,k){ return this.m.get(i+','+j+','+k); };
Vox.prototype.set=function(i,j,k,c){ this.m.set(i+','+j+','+k,c); return this; };
Vox.prototype.del=function(i,j,k){ this.m.delete(i+','+j+','+k); return this; };
Vox.prototype.box=function(x0,x1,y0,y1,z0,z1,c,o){ o=o||{}; const s=this.cell, i0=Math.round(x0/s), i1=Math.round(x1/s), j0=Math.round(y0/s), j1=Math.round(y1/s), k0=Math.round(z0/s), k1=Math.round(z1/s);
  for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++) for(let k=k0;k<=k1;k++){ const x=i*s,y=j*s,z=k*s; if(o.f&&!o.f(x,y,z)) continue; let cc=(typeof c==='function')?c(x,y,z):c; if(cc==null) continue; this.m.set(i+','+j+','+k,cc); if(o.sym&&i!==0){ let c2=(typeof c==='function')?c(-x,y,z):c; if(c2!=null) this.m.set((-i)+','+j+','+k,c2); } } return this; };
Vox.prototype.ell=function(cx,cy,cz,rx,ry,rz,c,o){ o=o||{}; const s=this.cell; const i0=Math.round((cx-rx)/s), i1=Math.round((cx+rx)/s), j0=Math.round((cy-ry)/s), j1=Math.round((cy+ry)/s), k0=Math.round((cz-rz)/s), k1=Math.round((cz+rz)/s);
  for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++) for(let k=k0;k<=k1;k++){ const x=i*s,y=j*s,z=k*s; const dx=(x-cx)/rx, dy=(y-cy)/ry, dz=(z-cz)/rz; const d=dx*dx+dy*dy+dz*dz; if(d>1) continue; if(o.f&&!o.f(x,y,z,d)) continue; let cc=(typeof c==='function')?c(x,y,z,d):c; if(cc==null) continue; this.m.set(i+','+j+','+k,cc); if(o.sym&&i!==0){ let c2=(typeof c==='function')?c(-x,y,z,d):c; if(c2!=null) this.m.set((-i)+','+j+','+k,c2); } } return this; };
Vox.prototype.cap=function(ax,ay,az,bx,by,bz,r0,r1,c,o){ o=o||{}; const s=this.cell; const dx=bx-ax, dy=by-ay, dz=bz-az; const L2=dx*dx+dy*dy+dz*dz||1e-9; const R=Math.max(r0,r1); const i0=Math.round((Math.min(ax,bx)-R)/s), i1=Math.round((Math.max(ax,bx)+R)/s), j0=Math.round((Math.min(ay,by)-R)/s), j1=Math.round((Math.max(ay,by)+R)/s), k0=Math.round((Math.min(az,bz)-R)/s), k1=Math.round((Math.max(az,bz)+R)/s);
  for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++) for(let k=k0;k<=k1;k++){ const x=i*s,y=j*s,z=k*s; let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/L2; t=t<0?0:t>1?1:t; const qx=ax+dx*t-x, qy=ay+dy*t-y, qz=az+dz*t-z; const r=r0+(r1-r0)*t; if(qx*qx+qy*qy+qz*qz>r*r) continue; if(o.f&&!o.f(x,y,z)) continue; let cc=(typeof c==='function')?c(x,y,z):c; if(cc==null) continue; this.m.set(i+','+j+','+k,cc); if(o.sym&&i!==0){ let c2=(typeof c==='function')?c(-x,y,z):c; if(c2!=null) this.m.set((-i)+','+j+','+k,c2); } } return this; };
// oriented box beam from a to b, width w (local x-ish), height h (local y-ish)
Vox.prototype.beam=function(a,b,w,h,c,o){ o=o||{}; const s=this.cell; const d=b.clone().sub(a); const len=d.length()||1e-6; const f=d.clone().divideScalar(len); const up=Math.abs(f.y)>0.95?V(0,0,1):V(0,1,0); const u=V(0,1,0).crossVectors(up,f).normalize(); const v=V(0,0,1).crossVectors(f,u).normalize(); if(Math.abs(f.y)>0.95){ u.set(1,0,0); v.crossVectors(f,u).normalize(); }
  const R=Math.hypot(w,h)*0.5; const i0=Math.round((Math.min(a.x,b.x)-R)/s), i1=Math.round((Math.max(a.x,b.x)+R)/s), j0=Math.round((Math.min(a.y,b.y)-R)/s), j1=Math.round((Math.max(a.y,b.y)+R)/s), k0=Math.round((Math.min(a.z,b.z)-R)/s), k1=Math.round((Math.max(a.z,b.z)+R)/s);
  for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++) for(let k=k0;k<=k1;k++){ const p=V(i*s-a.x,j*s-a.y,k*s-a.z); const t=p.dot(f); if(t<-s*0.5||t>len+s*0.5) continue; const pu=p.dot(u), pv=p.dot(v); if(Math.abs(pu)>w*0.5+s*0.25||Math.abs(pv)>h*0.5+s*0.25) continue; const x=i*s,y=j*s,z=k*s; if(o.f&&!o.f(x,y,z)) continue; let cc=(typeof c==='function')?c(x,y,z):c; if(cc==null) continue; this.m.set(i+','+j+','+k,cc); if(o.sym&&i!==0){ let c2=(typeof c==='function')?c(-x,y,z):c; if(c2!=null) this.m.set((-i)+','+j+','+k,c2); } } return this; };
// recolor existing cells: fn(x,y,z,oldColor) -> newColor | null (null keeps old)
Vox.prototype.recolor=function(fn){ const s=this.cell; const out=[]; this.m.forEach((c,key)=>{ const p=key.split(','); const x=(+p[0])*s, y=(+p[1])*s, z=(+p[2])*s; const nc=fn(x,y,z,c); if(nc!=null&&nc!==c) out.push([key,nc]); }); for(const e of out) this.m.set(e[0],e[1]); return this; };
Vox.prototype.mirrorX=function(){ const s=this.cell; const out=[]; this.m.forEach((c,key)=>{ const p=key.split(','); const i=+p[0]; if(i>0) out.push([(-i)+','+p[1]+','+p[2],c]); }); for(const e of out) this.m.set(e[0],e[1]); return this; };
Vox.prototype.count=function(){ return this.m.size; };
// face-culled mesh with baked face shade + corner AO + cluster tone variation
// o.shade: 0..1 face-shade contrast (1 = classic 0.70..1.00, 0 = flat); o.ao: 0..1 AO strength; o.smooth: averaged vertex normals
const voxMats = new Map();
function voxMat(o){ o=o||{}; const key=(o.r??0.82)+'|'+(o.m??0.02)+'|'+(o.e??0)+'|'+(o.ei??0)+'|'+(o.op??1);
  let m=voxMats.get(key); if(m) return m;
  m=new THREE.MeshStandardMaterial({vertexColors:true, roughness:o.r??0.82, metalness:o.m??0.02, emissive:o.e??0, emissiveIntensity:o.ei??0, transparent:(o.op??1)<1, opacity:o.op??1});
  voxMats.set(key,m); return m; }
const VOX_FACES = [
  { n:[1,0,0],  u:[0,1,0], v:[0,0,1], sh:0.90 },
  { n:[-1,0,0], u:[0,0,1], v:[0,1,0], sh:0.85 },
  { n:[0,1,0],  u:[0,0,1], v:[1,0,0], sh:1.00 },
  { n:[0,-1,0], u:[1,0,0], v:[0,0,1], sh:0.70 },
  { n:[0,0,1],  u:[1,0,0], v:[0,1,0], sh:0.94 },
  { n:[0,0,-1], u:[0,1,0], v:[1,0,0], sh:0.84 }
];
const VOX_AO = [0.64, 0.78, 0.90, 1.0];
function voxSmoothNormals(geo){ const pos=geo.getAttribute('position'), nor=geo.getAttribute('normal'); const map=new Map(); const keys=new Array(pos.count);
  for(let i=0;i<pos.count;i++){ const k=Math.round(pos.getX(i)*8192)+','+Math.round(pos.getY(i)*8192)+','+Math.round(pos.getZ(i)*8192); keys[i]=k; let e=map.get(k); if(!e){ e=[0,0,0]; map.set(k,e); } e[0]+=nor.getX(i); e[1]+=nor.getY(i); e[2]+=nor.getZ(i); }
  for(let i=0;i<pos.count;i++){ const e=map.get(keys[i]); const l=Math.hypot(e[0],e[1],e[2])||1; nor.setXYZ(i,e[0]/l,e[1]/l,e[2]/l); }
  nor.needsUpdate=true; return geo; }
Vox.prototype.mesh=function(o){ o=o||{}; const s=this.cell, h=s*0.5; const pos=[], nor=[], col=[]; const tmp=new THREE.Color(); const vary=o.vary??1; const varyAmt=o.varyAmt??0.07; const shadeK=o.shade??1, aoK=o.ao??1, vc=o.varyCell??3;
  const m=this.m; const has=(i,j,k)=>m.has(i+','+j+','+k);
  m.forEach((hex,key)=>{ const p=key.split(','); const i=+p[0], j=+p[1], k=+p[2]; const cx=i*s, cy=j*s, cz=k*s;
    const cl=((Math.floor(i/vc)*73856093)^(Math.floor(j/vc)*19349663)^(Math.floor(k/vc)*83492791))|0; const tv=1+vary*varyAmt*(vhash3(cl,7,13)-0.5)*2;
    tmp.setHex(hex);
    for(let f=0;f<6;f++){ const F=VOX_FACES[f]; const ni=i+F.n[0], nj=j+F.n[1], nk=k+F.n[2]; if(has(ni,nj,nk)) continue;
      const ox=cx+F.n[0]*h, oy=cy+F.n[1]*h, oz=cz+F.n[2]*h;
      const ux=F.u[0], uy=F.u[1], uz=F.u[2], vx=F.v[0], vy=F.v[1], vz=F.v[2];
      const sx=[-1,1,1,-1], sy=[-1,-1,1,1]; const vs=[];
      const fsh=1+(F.sh-1)*shadeK;
      for(let c=0;c<4;c++){ const su=sx[c], sv=sy[c];
        const s1=has(ni+su*ux, nj+su*uy, nk+su*uz)?1:0, s2=has(ni+sv*vx, nj+sv*vy, nk+sv*vz)?1:0, cn=has(ni+su*ux+sv*vx, nj+su*uy+sv*vy, nk+su*uz+sv*vz)?1:0;
        const ao=1-(1-VOX_AO[(s1&&s2)?0:3-(s1+s2+cn)])*aoK; const sh=fsh*ao*tv;
        vs.push([ox+su*h*ux+sv*h*vx, oy+su*h*uy+sv*h*vy, oz+su*h*uz+sv*h*vz, tmp.r*sh, tmp.g*sh, tmp.b*sh]); }
      for(const q of [0,1,2,0,2,3]){ const vv=vs[q]; pos.push(vv[0],vv[1],vv[2]); nor.push(F.n[0],F.n[1],F.n[2]); col.push(vv[3],vv[4],vv[5]); }
    } });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  if(o.smooth) voxSmoothNormals(g);
  const mesh=new THREE.Mesh(g, voxMat(o.mat||{})); mesh.castShadow=o.cs!==false; mesh.receiveShadow=o.rs!==false; mesh.frustumCulled=o.fc!==false; return mesh; };
// convenience: build a voxel mesh, position it, add to parent
function voxAdd(parent, vox, x,y,z, o){ const m=vox.mesh(o); if(x||y||z) m.position.set(x||0,y||0,z||0); if(parent) parent.add(m); return m; }
// ---------- smooth hull helpers (lead-owned): geometry is baked into PARENT-LOCAL coords; colFn(x,y,z,nx,ny,nz) -> hex ----------
const hullMats = new Map();
function hullMat(o){ o=o||{}; const key=(o.r??0.72)+'|'+(o.m??0.02)+'|'+(o.e??0)+'|'+(o.ei??0)+'|'+(o.op??1)+'|'+(o.side??0);
  let m=hullMats.get(key); if(m) return m;
  m=new THREE.MeshStandardMaterial({vertexColors:true, roughness:o.r??0.72, metalness:o.m??0.02, emissive:o.e??0, emissiveIntensity:o.ei??0, transparent:(o.op??1)<1, opacity:o.op??1, side:o.side??THREE.FrontSide});
  hullMats.set(key,m); return m; }
function hullTint(geo, colFn){ const pos=geo.getAttribute('position'), nor=geo.getAttribute('normal'); const n=pos.count; const col=new Float32Array(n*3); const c=new THREE.Color();
  for(let i=0;i<n;i++){ const hex=(typeof colFn==='function')?colFn(pos.getX(i),pos.getY(i),pos.getZ(i), nor?nor.getX(i):0,nor?nor.getY(i):0,nor?nor.getZ(i):0):colFn; c.setHex(hex==null?0xffffff:hex); col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col,3)); return geo; }
function hullFinish(parent, g, colFn, o){ o=o||{}; g.computeVertexNormals(); hullTint(g, colFn); const m=new THREE.Mesh(g, hullMat(o)); m.castShadow=o.cs!==false; m.receiveShadow=o.rs!==false; if(parent) parent.add(m); return m; }
function hullEll(parent,cx,cy,cz,rx,ry,rz,colFn,o){ o=o||{}; const g=new THREE.SphereGeometry(1, o.ws??24, o.hs??16); g.scale(rx,ry,rz); g.translate(cx,cy,cz); return hullFinish(parent,g,colFn,o); }
function hullCap(parent,ax,ay,az,bx,by,bz,r0,r1,colFn,o){ o=o||{}; const dx=bx-ax, dy=by-ay, dz=bz-az; const L=Math.hypot(dx,dy,dz)||1e-6; const segs=o.segs??14, capS=o.capS??5, mid=o.mid??3; const pts=[];
  for(let i=0;i<=capS;i++){ const a=-Math.PI/2+(Math.PI/2)*(i/capS); pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r0), Math.sin(a)*r0)); }
  for(let i=1;i<=mid;i++){ const t=i/(mid+1); pts.push(new THREE.Vector2(Math.max(1e-4, r0+(r1-r0)*t), t*L)); }
  for(let i=0;i<=capS;i++){ const a=(Math.PI/2)*(i/capS); pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r1), L+Math.sin(a)*r1)); }
  const g=new THREE.LatheGeometry(pts, segs); const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0), V(dx/L,dy/L,dz/L)); g.applyQuaternion(q); g.translate(ax,ay,az); return hullFinish(parent,g,colFn,o); }
function hullLathe(parent,cx,cy,cz,profile,colFn,o){ o=o||{}; const pts=profile.map(p=>new THREE.Vector2(Math.max(1e-4,p[0]),p[1])); const g=new THREE.LatheGeometry(pts, o.segs??24);
  if(o.scale) g.scale(o.scale[0],o.scale[1],o.scale[2]); if(o.rot){ g.rotateX(o.rot[0]||0); g.rotateY(o.rot[1]||0); g.rotateZ(o.rot[2]||0); } g.translate(cx,cy,cz); return hullFinish(parent,g,colFn,o); }
function hullTube(parent,pts,rFn,colFn,o){ o=o||{}; const curve=new THREE.CatmullRomCurve3(pts.map(p=>Array.isArray(p)?V(p[0],p[1],p[2]):p), false, o.curveType||'centripetal'); const segs=o.segs??24, rs=o.radSeg??10;
  const g=new THREE.TubeGeometry(curve,segs,1,rs,false); const pos=g.getAttribute('position'); const centers=[]; for(let i=0;i<=segs;i++) centers.push(curve.getPointAt(i/segs)); const per=rs+1;
  for(let i=0;i<pos.count;i++){ const ring=Math.min(segs,Math.floor(i/per)); const c=centers[ring]; const t=ring/segs; const r=typeof rFn==='function'?rFn(t):rFn; pos.setXYZ(i, c.x+(pos.getX(i)-c.x)*r, c.y+(pos.getY(i)-c.y)*r, c.z+(pos.getZ(i)-c.z)*r); }
  return hullFinish(parent,g,colFn,o); }
function hullGeo(parent,geo,colFn,o){ o=o||{}; if(o.scale) geo.scale(o.scale[0],o.scale[1],o.scale[2]); if(o.rot){ geo.rotateX(o.rot[0]||0); geo.rotateY(o.rot[1]||0); geo.rotateZ(o.rot[2]||0); } if(o.pos) geo.translate(o.pos[0],o.pos[1],o.pos[2]); return hullFinish(parent,geo,colFn,o); }
