// Sand sweeps out below the last hillside samples, making small bays in the surf.
function islandApron(a){
  const t=(a/(2*Math.PI)+1)*96, i=Math.floor(t);
  const jitter=lerp(vhash3(i%96,17,8),vhash3((i+1)%96,17,8),ss(0,1,t-i))-.5;
  return 2.5 + .74*Math.sin(9*a+.7) + .47*Math.sin(16*a-1) + .26*Math.sin(31*a)+jitter;
}
// Intersect the wet slope (0.25 to -0.90) with the ocean at y=0.
function islandWaterline(a){ return 44.4+islandApron(a)+1.2+1.4*.25/1.15; }
// Deterministic smooth value noise (no rnd() stream use) for world-space turf pools and shoulder feathering.
function islandNoise2(x,z,seed){
  const ix=Math.floor(x), iz=Math.floor(z), fx=x-ix, fz=z-iz;
  const u=fx*fx*(3-2*fx), v=fz*fz*(3-2*fz);
  return lerp(lerp(vhash3(ix,seed,iz),vhash3(ix+1,seed,iz),u),lerp(vhash3(ix,seed,iz+1),vhash3(ix+1,seed,iz+1),u),v);
}
// Signed [-1,1] multi-octave turf field: broad ~5.2 m pools, ~2.7 m lobes, ~1.15 m soft edges.
function islandTurfNoise(x,z){
  const a=islandNoise2(x/5.2,z/5.2,211)-.5, b=islandNoise2(x/2.7+7.3,z/2.7-3.1,223)-.5, c=islandNoise2(x/1.15-2.2,z/1.15+5.7,239)-.5;
  return Math.max(-1,Math.min(1,(a*.96+b*.64+c*.44)/.78));
}
// Point offset from the road centreline (same normal convention as core ribbon()).
function islandRoadEdge(th,off){
  const r=roadR(th), px=Math.cos(th)*r, pz=Math.sin(th)*r, r2=roadR(th+.001);
  let tx=Math.cos(th+.001)*r2-px, tz=Math.sin(th+.001)*r2-pz; const l=Math.hypot(tx,tz)||1;
  return [px-tz/l*off, pz+tx/l*off];
}
function islandTerrain(scene){
  const n=297, ids=new Int32Array(n*n).fill(-1), cells=new Uint8Array(n*n);
  const p=[], idx=[], foot=new Map();
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const x=(i-148)*.30, z=(j-148)*.30, y=groundY(x,z);
    if(y==null) continue;
    const k=j*n+i;
    ids[k]=p.length/3;
    p.push(x,y,z);
    if(i && j && ids[k-1]>=0 && ids[k-n]>=0 && ids[k-n-1]>=0) cells[k-n-1]=1;
  }
  const topCount=p.length/3;
  function bottom(id){
    if(foot.has(id)) return foot.get(id);
    const x=p[id*3], z=p[id*3+2], r=Math.hypot(x,z);
    const outer=44.4+islandApron(Math.atan2(z,x)), v=p.length/3;
    foot.set(id,v);
    // A circular shoulder confines grid-edge irregularities to the flat upper beach.
    for(const [radius,y] of [[44.85,1.29],[outer+1.2,.25],[outer+2.6,-.9]]){
      p.push(x*radius/r,y,z*radius/r);
    }
    return v;
  }
  function edge(u,v){
    const a=bottom(u), b=bottom(v);
    idx.push(v,u,a, v,a,b, b,a,a+1, b,a+1,b+1, b+1,a+1,a+2, b+1,a+2,b+2);
  }
  for(let k=0;k<cells.length;k++) if(cells[k]){
    const a=ids[k], b=ids[k+1], c=ids[k+n], d=ids[k+n+1];
    idx.push(a,c,b, b,c,d);
    if(!cells[k-1]) edge(a,c);
    if(!cells[k+n]) edge(c,d);
    if(!cells[k+1]) edge(d,b);
    if(!cells[k-n]) edge(b,a);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nor=geo.attributes.normal, colors=new Float32Array(p.length);
  // Avoid staircase shading where the Cartesian grid meets the radial strips.
  for(const [id,v] of foot){
    const x=p[v*3]/44.85, z=p[v*3+2]/44.85;
    const slope=1.04/(islandApron(Math.atan2(z,x))+.75);
    for(const [i,s] of [[id,.12],[v,(.18+slope)*.5]]){
      const inv=1/Math.hypot(1,s);
      nor.setXYZ(i,x*s*inv,inv,z*s*inv);
    }
  }
  const [olive,sun,warm,hollow,sand,pale,stone,grey,shoulder,tan,wet]=
    [0x5E8A3A,0xBCC456,0xB5BE4E,0x3F7440,0xE4B872,0xF0CC84,0x948C82,0x8E8A86,0xDDBB82,0xD2B074,0xB58F5E].map(c=>new THREE.Color(c));
  const col=new THREE.Color(), temp=new THREE.Color();
  const damp=new THREE.Color(0xC9AE86), tide=new THREE.Color(0xB89A72), submerged=new THREE.Color(0x8E7A5E);
  const dryTurf=new THREE.Color(0x9A944C), deepTurf=new THREE.Color(0x346B3B), gritTone=new THREE.Color(0x9C8B5E);
  for(let k=0;k<p.length;k+=3){
    const id=k/3, x=p[k], y=p[k+1], z=p[k+2], r=Math.hypot(x,z), rd=roadDist(x,z);
    const grain=vhash3(Math.floor(x/.5),11,Math.floor(z/.5))-.5;
    const patch=.5*Math.sin(.91*x+.52*z)+.5*Math.sin(.37*x-.86*z);
    const high=ss(2.1,11,y), aspect=(nor.getZ(id)-nor.getX(id))*.707;
    const light=.12+.53*high+.17*patch+.12*grain+.28*aspect;
    col.copy(olive).lerp(sun,Math.min(1,Math.max(0,light)));
    col.lerp(hollow,.68*(1-ss(-.14,.31,light))).lerp(warm,.42*ss(.02,.45,aspect));
    // Second-scale turf breakup: soft overlapping pools of drier olive and deeper green, slope-aware, faded on beach/rock.
    const turfM=(1-ss(37.5,39.0,r))*ss(.12,.5,rd);
    if(turfM>0){
      const pool=islandTurfNoise(x,z), steep=1-ss(.88,.985,nor.getY(id)), low=1-ss(-.08,.30,light);
      const dry=Math.max(0,pool), lush=Math.max(0,-pool);
      col.lerp(dryTurf,Math.min(.24,(dry+.30*steep)*.28)*turfM);
      col.lerp(deepTurf,Math.min(.28,(lush+.34*low)*.32)*turfM);
      col.multiplyScalar(1+(.055*dry-.055*lush-.03*steep+.012*low)*turfM);
    }
    const rock=ss(10.2,10.55,y)*ss(.24,.56,patch+.45*grain);
    col.lerp(temp.copy(stone).lerp(grey,.5+.25*patch+.4*grain),rock);
    // Vary the beach width only seaward of the grass boundary.
    if(r>38.2){
      const beach=ss(38.2,39.05+.45*patch+.18*grain,r);
      temp.copy(sand).lerp(pale,.47+.27*patch+.36*grain).lerp(wet,1-ss(-1,1.35,y));
      if(id>=topCount && y<=.25) temp.copy(damp).lerp(tide,.5+.32*patch+.3*grain).lerp(submerged,1-ss(-.9,.25,y));
      col.lerp(temp,beach);
    }
    // Outer shoulder edge: intermittent turf incursions + low-contrast grit; inner ribbon stays clean.
    if(rd<5.2){
      const incN=islandNoise2(x/2.1+11.3,z/2.1-4.7,251), incB=islandNoise2(x/.72-3.4,z/.72+8.2,263);
      const creep=ss(.40,.76,incN*.72+incB*.28), e0=3.44-.36*creep, grass=ss(e0,e0+.50,rd);
      const outer=ss(3.32,3.82,rd), speck=vhash3(Math.round(x/.3),29,Math.round(z/.3))-.5;
      temp.copy(shoulder).lerp(tan,.5+.29*patch+.36*grain);
      temp.lerp(gritTone,outer*(.10+.12*(1-creep)));
      temp.multiplyScalar(1+outer*(.085*speck+.035*grain)+.035*outer*(1-creep));
      col.lerp(temp,1-grass);
    }
    col.multiplyScalar(1+.055*grain).toArray(colors,k);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const land=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0}));
  land.castShadow=false;
  land.receiveShadow=true;
  scene.add(land);
}
function islandShore(scene){
  const chips=new Vox(.125), pos=[], norm=[], rgb=[], indices=[];
  const deep=new THREE.Color(0x605C58), dark=new THREE.Color(0x827E79), light=new THREE.Color(0xACA7A0), shade=new THREE.Color();
  function boulder(x,z,w,h,d,tone,y=groundY(x,z),ws=11,hs=7,sink=0){
    if(y==null || roadDist(x,z)<4.8+w) return false;
    const rock=hullEll(null,x,y-(sink+.17)*h,z,w,h,d,(px,py,pz,nx,ny,nz)=>{
      const mix=Math.max(0,Math.min(1,.42+.40*ny+.10*nx+tone));
      shade.copy(dark).lerp(light,mix);
      const under=(1-ss(-.62,-.06,ny))*(.50+.85*Math.max(0,-tone));
      return shade.lerp(deep,Math.min(.85,under)).getHex();
    },{r:.9,m:0,ws,hs});
    const geo=rock.geometry, offset=pos.length/3;
    pos.push(...geo.attributes.position.array);
    norm.push(...geo.attributes.normal.array);
    rgb.push(...geo.attributes.color.array);
    for(const index of geo.index.array) indices.push(offset+index);
    geo.dispose();
    return true;
  }
  function scatterChips(cx,cz,span,count){
    for(let j=0;j<count;j++){
      const ca=R()*Math.PI*2, cd=span*(.8+1.7*R()), ix=Math.round((cx+Math.cos(ca)*cd)*8), iz=Math.round((cz+Math.sin(ca)*cd)*8);
      const gy=groundY(ix/8,iz/8);
      if(gy==null || roadDist(ix/8,iz/8)<4.8) continue;
      chips.set(ix,Math.round(gy*8),iz,R()>.4?0x99958E:0x888680);
    }
  }
  // Shore rocks: a few tight clusters plus isolated singles at irregular angles (no continuous ring).
  let seed=0x51A7E;
  const R=()=>{ seed=(seed+0x6D2B79F5)|0; let t=Math.imul(seed^(seed>>>15),1|seed); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
  const gaps=[]; let gapSum=0;
  for(let c=0;c<12;c++){ const g=.5+R()*1.0; gaps.push(g); gapSum+=g; }
  let ang=.3+R()*.4;
  const cc=[];
  for(let c=0;c<12;c++){
    const a=ang+.2*Math.PI*2; ang+=gaps[c]/gapSum*Math.PI*2;
    const rad=39.8+R()*3.2, cx=Math.cos(a)*rad, cz=Math.sin(a)*rad;
    if(groundY(cx,cz)==null || roadDist(cx,cz)<6.8) continue;
    cc.push([cx,cz]);
    const n=3+(R()>.45?1:0), ct=(R()-.5)*.20, aw=.70+R()*.38, base=R()*Math.PI*2;
    boulder(cx,cz,aw,aw*(.52+.20*R()),aw*(.78+.32*R()),ct);
    for(let k=1;k<n;k++){
      const ma=base+k*2.05+(R()-.5)*.9, md=aw*(.52+.42*R()), mw=aw*(.44+.34*R());
      const buried=R()<.55?.34+.22*R():0;
      boulder(cx+Math.cos(ma)*md,cz+Math.sin(ma)*md,mw,mw*(.56+.26*R()),mw*(.78+.34*R()),ct+(R()-.5)*.22+(k===n-1?-.10:.05),undefined,11,7,buried);
    }
    const pn=4+(R()>.5?1:0);
    for(let j=0;j<pn;j++){
      const pa=R()*Math.PI*2, pd=aw*(1.02+.95*R()), s=.20+.15*R();
      boulder(cx+Math.cos(pa)*pd,cz+Math.sin(pa)*pd,s,s*(.5+.22*R()),s*(.76+.3*R()),ct+(R()-.5)*.3-.04,undefined,8,5);
    }
    scatterChips(cx,cz,aw*1.6,18);
  }
  for(let i=0,n=0;i<90 && n<28;i++){
    const a=R()*Math.PI*2, r=39.2+R()*4.7, x=Math.cos(a)*r, z=Math.sin(a)*r;
    if(groundY(x,z)==null || roadDist(x,z)<5.6) continue;
    if(cc.some(p=>Math.hypot(p[0]-x,p[1]-z)<3.1)) continue;
    n++;
    const w=.5+R()*.95, d=Math.min(1.6,w*(.72+.42*R()));
    const tone=(R()-.5)*.34+(R()>.62?-.10:.06), buried=R()<.3?.25+.2*R():0;
    boulder(x,z,w,w*(.5+.3*R()),d,tone,undefined,11,7,buried);
    scatterChips(x,z,w*1.5,6);
  }
  // Shoulder dressing: small low-poly turf cushions and pebbles just outside the pale ribbon (rd >= 4.8),
  // merged into the rocks mesh (no new draw call, no rnd() use). Breaks the straight shoulder line.
  const tDeep=new THREE.Color(0x3C6E36), tMid=new THREE.Color(0x5C8A3E), tDry=new THREE.Color(0x8C9048);
  function clump(x,z,rx,ry,rz,dryK,pebble){
    const y=groundY(x,z);
    if(y==null || roadDist(x,z)<4.8) return;
    const m=hullEll(null,x,y-ry*(pebble?.12:.34),z,rx,ry,rz,(px,py,pz,nx,ny,nz)=>{
      if(pebble){ shade.copy(dark).lerp(light,Math.max(0,Math.min(1,.38+.42*ny+.18*dryK))); return shade.lerp(deep,.35*Math.max(0,-ny)).getHex(); }
      const k=Math.max(0,Math.min(1,.5+.5*ny));
      shade.copy(tMid).lerp(dryK>0?tDry:tDeep,Math.min(1,Math.abs(dryK)*.7+.25*(1-k)));
      return shade.multiplyScalar(.70+.32*k).getHex();
    },{r:.92,m:0,ws:pebble?6:7,hs:pebble?3:4});
    const g=m.geometry, offset=pos.length/3;
    pos.push(...g.attributes.position.array);
    norm.push(...g.attributes.normal.array);
    rgb.push(...g.attributes.color.array);
    for(const index of g.index.array) indices.push(offset+index);
    g.dispose();
  }
  for(let k=0;k<34;k++){
    const h1=vhash3(k,301,5), h2=vhash3(k,307,9), h3=vhash3(k,311,13), h4=vhash3(k,313,17);
    if(h3<.22) continue;
    const th=(k+.35+.3*(h1-.5))*Math.PI*2/34, p=islandRoadEdge(th,(h4<.5?-1:1)*(4.92+.55*h2));
    const x=p[0], z=p[1];
    if(groundY(x,z)==null || roadDist(x,z)<4.8 || Math.hypot(x,z)>37.4) continue;
    if(HPADS.some(pd=>Math.hypot(x-pd.x,z-pd.z)<pd.r*1.2)) continue;
    if(h4<.62) clump(x,z,.34+.22*h1,.10+.06*h2,.26+.16*h3,h1>.5?1:-1,false);
    else clump(x,z,.15+.10*h1,.09+.05*h2,.13+.08*h3,(h2-.5)*2,true);
  }
  // Old shore loop drew 297 rnd() values; keep the downstream arcs/glints/flora stream identical.
  for(let i=0;i<297;i++) rnd();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  const rocks=new THREE.Mesh(geo,hullMat({r:.9,m:0}));
  rocks.castShadow=rocks.receiveShadow=true;
  scene.add(rocks);
  scene.add(chips.mesh({r:.9,m:0,shade:.35,ao:.40,smooth:true,vary:1,varyAmt:.04,varyCell:4,cs:false}));
}
function islandBoat(g){
  hullLathe(g,0,0,0,[[0,-.55],[.44,-.34],[.84,.44],[.93,.78],[0,.78]],
    (x,y,z)=>y>.7?0xD49955:y>.2?0x8C4C2A:0x502E21,{segs:10,scale:[1,1,2.6],r:.76});
  hullGeo(g,new THREE.CylinderGeometry(.048,.088,5.38,8),0x674129,{pos:[0,3.42,0]});
  const sail=new THREE.BufferGeometry();
  sail.setAttribute('position',new THREE.Float32BufferAttribute([
    0,5.95,.07, 0,1.56,.07, .27,1.55,1.15, 0,1.65,2.34,
    0,5.4,-.11, 0,1.5,-.11, .19,1.55,-.98, 0,1.64,-2.05,
    0,6.11,0, 0,6.11,.95, 0,5.83,0],3));
  sail.setIndex([0,1,2,0,2,3, 4,6,5,4,7,6, 8,9,10]);
  hullGeo(g,sail,(x,y,z)=>y>6 || (y>5.8 && z===0)?0xE86B42:y>4?0xFFF7E5:0xFFE8BE,
    {side:THREE.DoubleSide,r:.89,m:0,cs:false});
}
PV.island = { build: function(ctx){
  const scene=ctx.scene;
  islandTerrain(scene);
  islandShore(scene);
  var oceanMat = new THREE.MeshStandardMaterial({color:0x1C98A6, roughness:0.58, metalness:0.05});
  var ocean = new THREE.Mesh(new THREE.CircleGeometry(900, 96), oceanMat); ocean.rotation.x = -Math.PI/2; ocean.position.y = 0; ocean.receiveShadow = false; scene.add(ocean);
  var shallowMat = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{uT:{value:0}, uK:{value:1}},
    vertexShader:'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:'uniform float uT; uniform float uK; varying vec3 vW; void main(){ float r=length(vW.xz); float k=1.0-smoothstep(40.5,63.0,r); float rip=0.84+0.16*sin(vW.x*0.42+vW.z*0.31+uT*0.8)*sin(vW.x*0.19-vW.z*0.47-uT*0.55); float a=0.26*k*rip*uK; gl_FragColor=vec4(0.360,0.800,0.790,a); }' });
  var shallow = new THREE.Mesh(new THREE.PlaneGeometry(140,140,1,1), shallowMat); shallow.rotation.x=-Math.PI/2; shallow.position.y=0.03; shallow.receiveShadow=false; scene.add(shallow);
  // Two concentric rings give each crest a bright core and a zero-alpha rim.
  function lens(p,colors,indices,color,alpha,point){
    const k=p.length/3, n=12;
    function vertex(u,v,w){
      point(u,v,w);
      colors.push(color.r,color.g,color.b,alpha*w);
    }
    vertex(0,0,1);
    for(const scale of [.43,1]){
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n;
        vertex(scale*Math.cos(a),scale*Math.sin(a),scale===1?0:.66);
      }
    }
    for(let j=0;j<n;j++){
      const a=k+1+j, b=k+1+(j+1)%n;
      indices.push(k,a,b, a,a+n,b, b,a+n,b+n);
    }
  }
  const foamG=new THREE.BufferGeometry(), fp=[], fc=[], fi=[];
  const froth=new THREE.Color(0xF4FBF6), aqua=new THREE.Color(0xBFEDE6), tint=new THREE.Color();
  for(let row=0;row<2;row++){
    const count=row?68:204;
    for(let i=0;i<count;i++){
      const noise=j=>vhash3(i,row+67,j);
      if(noise(1)<.25) continue;
      const a=(i+.5*row+noise(2))*Math.PI*2/count;
      const gap=row?.55+.77*noise(3):.04+.31*noise(3), r=islandWaterline(a)+gap;
      if(roadDist(Math.cos(a)*r,Math.sin(a)*r)<4.8) continue;
      const length=row?.78+.72*noise(4):.25+1.05*noise(4);
      const width=(row?.23:.13)+length*(.12+.24*noise(5)), skew=noise(6)-.5;
      tint.copy(aqua).lerp(froth,row?.12*noise(7):.72+.28*noise(7));
      lens(fp,fc,fi,tint,(row?.39:.98)*(.61+.39*noise(8)),(u,v,w)=>{
        const angle=a+u*length/r;
        const radius=islandWaterline(angle)+gap+width*(v*(1+skew*u)+.28*(1-u*u));
        fp.push(Math.cos(angle)*radius,.044+.045*w,Math.sin(angle)*radius);
      });
    }
  }
  // Keep the original seeded sequence for arcs, glints and flora.
  for(let i=0;i<204*5;i++) rnd();
  for(let i=0;i<14;i++){
    const start=(i+rnd())*Math.PI*2/14, span=.06+.09*rnd();
    for(let j=0;j<=12;j++){
      const t=j/12, a=start+span*t, crest=Math.sin(t*Math.PI);
      const r=islandWaterline(a)+.87+.43*crest, k=fp.length/3;
      for(const radius of [r,r+.17*crest]){
        fp.push(Math.cos(a)*radius,.045,Math.sin(a)*radius);
        aqua.toArray(fc,fc.length);
        fc.push(.68*crest);
      }
      if(j) fi.push(k-2,k,k-1,k-1,k,k+1);
    }
  }
  // Subdued horizontal glint streaks on the open sea, merged into the foam mesh (no new draw call, no rnd()).
  const glintCol=new THREE.Color(0xD8F4EE);
  for(let i=0;i<22;i++){
    const a=vhash3(i,331,7)*Math.PI*2, r=47.6+12.4*vhash3(i,337,3), len=2.2+3.2*vhash3(i,347,5), wid=.22+.24*vhash3(i,349,11);
    const al=.20+.15*vhash3(i,353,13), skew=vhash3(i,359,17)-.5;
    lens(fp,fc,fi,tint.copy(aqua).lerp(glintCol,.55+.35*vhash3(i,367,19)),al,(u,v,w)=>{
      const ang=a+u*len/r;
      fp.push(Math.cos(ang)*r,.044+.04*w,Math.sin(ang)*(r+wid*(v*(1+skew*u)+.22*(1-u*u))));
    });
  }
  // Preserve the seeded stream used by glints and flora after the old surf loops.
  for(let i=204*5+14*2;i<340*5+120*4;i++) rnd();
  foamG.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));
  foamG.setAttribute('color',new THREE.Float32BufferAttribute(fc,4));
  foamG.setIndex(fi);
  var foamMesh = new THREE.Mesh(foamG,new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.55, depthWrite:false})); foamMesh.receiveShadow=false; scene.add(foamMesh);
  var sdb = V(-0.55,0,-0.83).normalize(), baseA = Math.atan2(sdb.x, sdb.z);
  const glintG=new THREE.BufferGeometry(), gp=[], gc=[], gi=[], gold=new THREE.Color(0xFFE2B0);
  for(let i=0;i<130;i++){
    const t=rnd(), rr=62+98*t, da=(2*rnd()-1)*(.12-.09*t), a=baseA+da;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, rx=.4+1.4*rnd(), rz=.08+.14*rnd();
    const turn=a+.32*(vhash3(i,73,1)-.5), c=Math.cos(turn), s=Math.sin(turn);
    lens(gp,gc,gi,gold,.63+.37*vhash3(i,73,2),(u,v,w)=>{
      gp.push(x-s*rx*u+c*rz*v,.09+.02*w,z+c*rx*u+s*rz*v);
    });
  }
  glintG.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));
  glintG.setAttribute('color',new THREE.Float32BufferAttribute(gc,4));
  glintG.setIndex(gi);
  var glintMesh = new THREE.Mesh(glintG,new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false})); glintMesh.receiveShadow=false; scene.add(glintMesh);
  var glintPlane = new THREE.Mesh(new THREE.PlaneGeometry(16,120), new THREE.MeshBasicMaterial({map:glowTex,color:0xffcf8a, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false}));
  glintPlane.rotation.x = -Math.PI/2; glintPlane.position.set(sdb.x*130, 0.08, sdb.z*130); glintPlane.rotation.z = Math.atan2(sdb.x, sdb.z); glintPlane.receiveShadow=false; scene.add(glintPlane);
  var boats = [];
  for(var i=0;i<3;i++){ var a=[0.95,2.4,4.15][i], r=[64,74,68][i]; var g=new THREE.Group(); g.position.set(Math.cos(a)*r, 0.2, Math.sin(a)*r); g.rotation.y = -a+0.6;
    islandBoat(g); scene.add(g); boats.push({g:g, ph:i*2.1}); }
  PV.flora.build({scene});
  var cDeep=new THREE.Color(0x0C2442), cDay=new THREE.Color(0x1C98A6), cGold=new THREE.Color(0x2F9A96), cDawn=new THREE.Color(0x3A9A94);
  return {
    pose: function(t){ for(var i=0;i<boats.length;i++){ var b=boats[i]; b.g.position.y=0.2+0.22*Math.sin(9*W0*t+b.ph); b.g.rotation.z=0.05*Math.sin(7*W0*t+b.ph); } },
    update: function(t,F){
      oceanMat.color.copy(cDeep).lerp(cDay, F.dayF).lerp(cGold, F.goldenF*.90).lerp(cDawn, F.dawnF*.25);
      shallowMat.uniforms.uT.value = t; shallowMat.uniforms.uK.value = 0.55 + 0.55*F.dayF + 0.15*F.goldenF;
      foamMesh.material.opacity = 0.22 + 0.42*F.dayF + 0.14*F.goldenF;
      glintMesh.material.opacity = F.sunVis*(0.015*F.dayF + 0.55*F.goldenF);
      glintPlane.material.opacity = F.sunVis*(0.015*F.dayF + 0.20*F.goldenF);
    }
  };
} };
