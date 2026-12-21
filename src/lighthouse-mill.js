function villMill(scene){
  const mt=groundY(0,0)||11.4;
  const g=new THREE.Group(); g.position.set(0,mt,0); scene.add(g);
  const stone=villRamp(0x656973,0xa4a39e,-.6,1.25), parts=new THREE.Group();
  hullLathe(parts,0,0,0,[[3.18,-1.5],[3.18,.06],[3.14,.1],[2.97,.1],
    [2.97,.24],[2.93,.28],[2.74,.28],[2.74,.42],[2.7,.46],[2.48,.46],
    [2.39,1.12],[2.38,1.18],[2.33,1.22],[2.23,1.22]],stone,{segs:64});
  const plaster=villRamp(0xe8d5b5,0xfff0cd,1.2,9.6);
  hullLathe(parts,0,0,0,[[2.55,0],[2.36,1.2],[2.02,3.4],[1.61,6],[1.05,9.6]],
    (x,y,z)=>villShade(plaster(x,y),1+.023*Math.cos(9*Math.atan2(x,z))),{segs:64});
  function arch(r,z,d,col){
    const s=new THREE.Shape();
    s.moveTo(-r,.43); s.lineTo(-r,2.03); s.absarc(0,2.03,r,Math.PI,0,true);
    s.lineTo(r,.43); s.closePath();
    hullGeo(parts,new THREE.ExtrudeGeometry(s,{depth:d,bevelThickness:.025,
      bevelSize:.024,bevelSegments:3,curveSegments:16}),col,{pos:[0,0,z]});
  }
  arch(.81,1.78,.75,villRamp(0x777981,0xbdb29d,.4,2.85));
  arch(.60,2.48,.11,villRamp(0x30231b,0x63402b,.4,2.63));
  for(const x of [-.36,-.12,.12,.36])
    hullCap(parts,x,.49,2.61,x,2.01+Math.sqrt(.36-x*x),2.61,.012,.012,0x32251d,{segs:6});
  hullEll(parts,.39,1.39,2.63,.064,.064,.055,VP.gold);
  hullGeo(parts,new THREE.CylinderGeometry(.63,.63,.54,48),0x877866,
    {rot:[Math.PI/2,0,0],pos:[0,6,1.54]});
  hullGeo(parts,new THREE.TorusGeometry(.54,.092,12,48),0xf3dfba,{pos:[0,6,1.83]});
  const pane=villPane(g,1,1,1,0,6,1.83);
  pane.geometry=new THREE.CircleGeometry(.49,48);
  hullCap(parts,0,5.52,1.86,0,6.48,1.86,.035,.035,0x493426);
  hullCap(parts,-.48,6,1.86,.48,6,1.86,.035,.035,0x493426);
  villGlow(g,0,6.0,2.34,2.6,0xffc46b,0.5);
  villJoin(g,parts,{r:.87});
  hullLathe(g,0,0,0,[[0,9.47],[1.72,9.47],[1.83,9.53],[1.85,9.63],[1.79,9.71],
    [1.6,9.81],[1.49,10.05],[1.27,10.41],[.99,10.73],[.62,11.05],
    [.28,11.28],[.18,11.43],[0,11.43]],villRamp(0x8e3a2c,0xb34a3a,9.48,11),{segs:64,r:.76});
  hullCap(g,0,11.34,0,0,11.95,0,.16,.068,0x583726);
  const sl=new THREE.Group(); sl.position.set(0,9.8,2.75); g.add(sl); vill.sails=sl;
  hullLathe(sl,0,0,-.55,[[0,-1.39],[.31,-1.39],[.34,.34],[.5,.42],[.51,.83],
    [.45,.94],[.29,1.01],[0,1.01]],(x,y,z)=>z>.35?0x473329:0x5a402e,
    {rot:[Math.PI/2,0,0],segs:40});
  hullEll(sl,0,0,.46,.18,.18,.085,VP.gold);
  const wood=villRamp(0x6b4a32,0x4e3524,0,7.4), linen=villRamp(0xe6d6bb,0xfff1d6,2,7);
  for(let k=0;k<4;k++){
    const a=new THREE.Group(); a.rotation.z=k*Math.PI/2; sl.add(a);
    const frame=new THREE.Group(), slim={segs:10,capS:2,mid:1};
    hullCap(frame,0,.16,.03,0,7.34,.03,.145,.077,wood);
    for(const x of [.73,1.46]) hullCap(frame,x,1.56,.08,x,7.33,.08,.046,.04,wood,slim);
    for(const y of [1.56,4.44,7.32]) hullCap(frame,-.18,y,.12,1.56,y,.12,.066,.051,wood,slim);
    for(let j=1;j<8;j++) if(j!==4)
      hullCap(frame,0,1.56+j*.72,.119,1.46,1.56+j*.72,.119,.036,.031,wood,slim);
    hullGeo(frame,new THREE.BoxGeometry(1.45,4.32,.035),linen,{pos:[.73,4.44,.044]});
    villJoin(a,frame,{r:.81});
  }
  return g;
}
function villLh(scene){
  const lh=new THREE.Group(); lh.position.set(LH_POS.x,0,LH_POS.z); scene.add(lh);
  const rocks=new THREE.Group(), chips=new Vox(.0625);
  const wet=villRamp(0x5a5e68,0x7c7f86,0,.8), dry=villRamp(0x7c7f86,0xa7a9a6,.8,2.2);
  const granite=(x,y)=>y<.8?wet(x,y):dry(x,y);
  hullLathe(rocks,0,0,0,[[3.57,-1.1],[3.44,.28],[2.57,1.04],[2.09,1.24],
    [1.93,1.35],[0,1.35]],granite,{segs:48});
  for(let i=0;i<18;i++){
    // Preserve the original fourteen six-draw sequences in the scene seed.
    const sample=j=>i<14?rnd():vhash3(i,j,938);
    const a=(i+.35*sample(0))*Math.PI/9, rr=i%3===0?1.9+.59*sample(1):3+.99*sample(1);
    const x=Math.cos(a)*rr,z=Math.sin(a)*rr,y=.2+.53*sample(2);
    const rx=1.05+.88*sample(3),ry=.77+.69*sample(4),rz=1.1+.8*sample(5);
    const tone=.89+.19*vhash3(i,2,603);
    hullEll(rocks,x,y,z,rx,ry,rz,(px,py)=>villShade(granite(px,py),tone),{ws:24,hs:16});
    for(let j=0;j<16;j++){
      const b=a+2.5*(vhash3(i,j,4)-.5), h=.08+.83*vhash3(i,j,5), f=Math.sqrt(1-h*h);
      const px=x+rx*f*Math.cos(b),py=y+ry*h,pz=z+rz*f*Math.sin(b);
      chips.set(Math.round(px*16),Math.round(py*16),Math.round(pz*16),villShade(granite(px,py),tone*1.03));
    }
  }
  villJoin(lh,rocks,{r:.9,m:0});
  lh.add(chips.mesh({r:.9,m:0,shade:.35,ao:.40,smooth:true,vary:1,varyAmt:.04,varyCell:4,cs:false}));
  // Split triangle vertices after computing smooth normals. Each face keeps
  // its own paint colour right up to the shared latitude of the two bands.
  const bands=11, profile=[];
  for(let j=0;j<=bands;j++) profile.push([1.86-.78*j/bands,1.2+11.7*j/bands]);
  const shaft=hullLathe(lh,0,0,0,profile,0xfff1d6,{segs:64,r:.72});
  const painted=shaft.geometry.toNonIndexed(), {position,normal,color}=painted.attributes;
  const red=new THREE.Color(0xd24a38), cream=new THREE.Color(0xfff1d6);
  for(let i=0;i<position.count;i+=3){
    const y=(position.getY(i)+position.getY(i+1)+position.getY(i+2))/3;
    const c=Math.floor((y-1.2)*bands/11.7)%2?cream:red;
    for(let j=i;j<i+3;j++){
      const x=position.getX(j),z=position.getZ(j),r=Math.hypot(x,z);
      const n=1/Math.hypot(1,.78/11.7), f=.97+.03*(position.getY(j)-1.2)/11.7;
      normal.setXYZ(j,n*x/r,n*.78/11.7,n*z/r);
      color.setXYZ(j,c.r*f,c.g*f,c.b*f);
    }
  }
  shaft.geometry.dispose(); shaft.geometry=painted;
  const iron=new THREE.Group(), dk=0x2e3440, slim={segs:10,capS:2,mid:1};
  hullLathe(iron,0,0,0,[[0,12.8],[1.13,12.8],[1.39,12.91],[1.86,12.96],
    [1.91,13.01],[1.91,13.14],[1.85,13.2],[.96,13.2],[.96,13.34],
    [.91,13.38],[0,13.38]],villRamp(0x202631,0x424854,12.8,13.4),{segs:64});
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=1.74*Math.cos(a),z=1.74*Math.sin(a);
    hullCap(iron,x,13.2,z,x,14.04,z,.039,.033,dk,slim);
  }
  for(const y of [13.59,14.04]) hullGeo(iron,new THREE.TorusGeometry(1.74,y>14?.052:.029,10,64),
    dk,{rot:[Math.PI/2,0,0],pos:[0,y,0]});
  const bcn=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,1.7,48),vill.beaconMat);
  bcn.position.set(0,14.2,0); lh.add(bcn);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,x=.764*Math.cos(a),z=.764*Math.sin(a);
    hullCap(iron,x,13.36,z,x,15.08,z,.053,.046,dk,slim);
  }
  hullLathe(iron,0,0,0,[[0,15.02],[.94,15.02],[.98,15.12],[0,15.14]],dk,{segs:48});
  villJoin(lh,iron,{r:.61,m:.24});
  const dome=[[0,15.1],[1.12,15.1],[1.2,15.14],[1.21,15.2],[1.15,15.25]];
  for(let i=0;i<=16;i++){
    const a=i*Math.PI/32;
    dome.push([1.08*Math.cos(a),15.26+1.03*Math.sin(a)]);
  }
  hullLathe(lh,0,0,0,dome,villRamp(0x8e3a2c,0xd24a38,15.1,16.17),{segs:64,r:.6});
  hullEll(lh,0,16.35,0,.158,.165,.158,VP.gold,{r:.36,m:.48});
  hullCap(lh,0,16.41,0,0,16.94,0,.077,.009,VP.gold,{r:.36,m:.48,cs:false});
  villGlow(lh,0,14.2,0,4.0,0xffd28a,0.62);
  const bm=new THREE.Group(); bm.position.set(0,14.2,0); lh.add(bm); vill.beam=bm;
  for(const sx of [1,-1]){ for(const spec of [[32,2.5,vill.beamMat],[32,4.0,vill.beamOut]]){
    const m=new THREE.Mesh(villBeamGeo(spec[0],spec[1],20), spec[2]); if(sx<0) m.scale.x=-1; m.castShadow=false; m.receiveShadow=false; m.frustumCulled=false; bm.add(m); } }
  const lhLamp=new THREE.PointLight(0xffc070,0,24); lhLamp.position.set(0,12.6,0); lh.add(lhLamp); vill.lhLamp=lhLamp;
  return lh;
}
function villBeamGeo(len, rad, seg){
  const pos=[], tt=[], idx=[];
  for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2, cy=Math.cos(a), cz=Math.sin(a); pos.push(0,0,0); tt.push(0); pos.push(len, cy*rad, cz*rad); tt.push(1); }
  for(let i=0;i<seg;i++){ const k=i*2; idx.push(k,k+2,k+1, k+1,k+2,k+3); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(tt,1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function villBeamMat(col){
  return new THREE.ShaderMaterial({ uniforms:{uOp:{value:0}, uCol:{value:new THREE.Color(col)}},
    vertexShader:'attribute float aT; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ vT=aT; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader:'uniform float uOp; uniform vec3 uCol; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float a=uOp*pow(f,1.25)*smoothstep(0.0,0.05,vT)*(1.0-smoothstep(0.45,1.0,vT)); gl_FragColor=vec4(uCol,a); }',
    transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:true, side:THREE.DoubleSide });
}
